<?php
require_once "config.php";

$userId = (int)($_POST['user_id'] ?? 0);
if ($userId <= 0) {
    sendResponse(["result" => "error", "message" => "user_id tidak valid."]);
}

$conn->begin_transaction();
try {
    // 1. Ambil semua item keranjang user
    $sqlCart = "SELECT ci.id AS cart_item_id, ci.cart_id, ci.product_id, ci.quantity,
                       p.product_name, p.price, p.stock, p.trip_id, t.jastiper_id
                FROM cart_items ci
                INNER JOIN carts c ON c.id = ci.cart_id
                INNER JOIN products p ON p.id = ci.product_id
                INNER JOIN trips t ON t.id = p.trip_id
                WHERE c.user_id = ?
                FOR UPDATE";
    $stmtCart = $conn->prepare($sqlCart);
    $stmtCart->bind_param("i", $userId);
    $stmtCart->execute();
    $resCart = $stmtCart->get_result();

    $items = [];
    $grandTotal = 0;
    while ($row = $resCart->fetch_assoc()) {
        if ((int)$row['quantity'] > (int)$row['stock']) {
            throw new Exception("Stok '" . $row['product_name'] . "' tidak mencukupi (tersisa " . $row['stock'] . ").");
        }
        $row['subtotal'] = (float)$row['price'] * (int)$row['quantity'];
        $grandTotal += $row['subtotal'];
        $items[] = $row;
    }
    $stmtCart->close();

    if (empty($items)) {
        throw new Exception("Keranjang belanja kosong.");
    }

    // 2. Cek & kunci wallet buyer
    $stmtWal = $conn->prepare("SELECT id, balance FROM wallets WHERE user_id = ? FOR UPDATE");
    $stmtWal->bind_param("i", $userId);
    $stmtWal->execute();
    $resWal = $stmtWal->get_result();
    if ($resWal->num_rows === 0) {
        $stmtWal->close();
        throw new Exception("Wallet pengguna tidak ditemukan.");
    }
    $wallet = $resWal->fetch_assoc();
    $stmtWal->close();

    if ((float)$wallet['balance'] < $grandTotal) {
        throw new Exception("Saldo tidak mencukupi. Total: Rp " . number_format($grandTotal, 0, ',', '.') . ", Saldo: Rp " . number_format((float)$wallet['balance'], 0, ',', '.'));
    }

    // 3. Kelompokkan item per trip_id (Header-Detail per Trip)
    $groupedByTrip = [];
    foreach ($items as $it) {
        $tid = (int)$it['trip_id'];
        if (!isset($groupedByTrip[$tid])) {
            $groupedByTrip[$tid] = [
                'trip_id' => $tid,
                'jastiper_id' => (int)$it['jastiper_id'],
                'total_amount' => 0,
                'items' => []
            ];
        }
        $groupedByTrip[$tid]['total_amount'] += $it['subtotal'];
        $groupedByTrip[$tid]['items'][] = $it;
    }

    // 4. Potong saldo buyer
    $newBalance = (float)$wallet['balance'] - $grandTotal;
    $stmtDeduct = $conn->prepare("UPDATE wallets SET balance = ? WHERE id = ?");
    $stmtDeduct->bind_param("di", $newBalance, $wallet['id']);
    $stmtDeduct->execute();
    $stmtDeduct->close();

    $createdOrders = [];
    $stmtOrder = $conn->prepare("INSERT INTO orders (order_code, buyer_id, jastiper_id, trip_id, total_amount, STATUS, payment_status)
                                 VALUES (?, ?, ?, ?, ?, 'pending', 'held')");
    $stmtOrderItem = $conn->prepare("INSERT INTO order_items (order_id, product_id, product_name, price, quantity, subtotal)
                                     VALUES (?, ?, ?, ?, ?, ?)");
    $stmtStock = $conn->prepare("UPDATE products SET stock = stock - ? WHERE id = ?");
    $stmtWt = $conn->prepare("INSERT INTO wallet_transactions (wallet_id, order_id, transaction_type, direction, amount, STATUS, description)
                              VALUES (?, ?, 'purchase', 'out', ?, 'completed', ?)");

    foreach ($groupedByTrip as $tripGroup) {
        $orderCode = "ORD-" . date("YmdHis") . "-" . $userId . "-" . mt_rand(100, 999);
        $stmtOrder->bind_param(
            "siiid",
            $orderCode,
            $userId,
            $tripGroup['jastiper_id'],
            $tripGroup['trip_id'],
            $tripGroup['total_amount']
        );
        $stmtOrder->execute();
        $orderId = $conn->insert_id;

        foreach ($tripGroup['items'] as $item) {
            $stmtOrderItem->bind_param(
                "iisdid",
                $orderId,
                $item['product_id'],
                $item['product_name'],
                $item['price'],
                $item['quantity'],
                $item['subtotal']
            );
            $stmtOrderItem->execute();

            $stmtStock->bind_param("ii", $item['quantity'], $item['product_id']);
            $stmtStock->execute();
        }

        $desc = "Pembayaran order " . $orderCode;
        $stmtWt->bind_param("iids", $wallet['id'], $orderId, $tripGroup['total_amount'], $desc);
        $stmtWt->execute();

        $createdOrders[] = [
            "order_id" => $orderId,
            "order_code" => $orderCode,
            "total_amount" => $tripGroup['total_amount']
        ];
    }

    $stmtOrder->close();
    $stmtOrderItem->close();
    $stmtStock->close();
    $stmtWt->close();

    // 5. Hapus seluruh item dari cart user setelah checkout
    $cartId = (int)$items[0]['cart_id'];
    $stmtClear = $conn->prepare("DELETE FROM cart_items WHERE cart_id = ?");
    $stmtClear->bind_param("i", $cartId);
    $stmtClear->execute();
    $stmtClear->close();

    $conn->commit();
    sendResponse([
        "result" => "success",
        "message" => "Checkout berhasil.",
        "new_balance" => $newBalance,
        "orders" => $createdOrders
    ]);
} catch (Exception $e) {
    $conn->rollback();
    sendResponse(["result" => "error", "message" => $e->getMessage()]);
}

$conn->close();
?>
