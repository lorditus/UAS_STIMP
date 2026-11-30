<?php
require_once "config.php";

$orderId   = (int)($_POST['order_id'] ?? $_POST['id'] ?? 0);
$newStatus = trim($_POST['status'] ?? "");

if ($orderId <= 0 || !in_array($newStatus, ['processing', 'completed', 'cancelled'])) {
    sendResponse(["result" => "error", "message" => "order_id atau status tidak valid."]);
}

$conn->begin_transaction();
try {
    $stmtOrd = $conn->prepare("SELECT * FROM orders WHERE id = ? FOR UPDATE");
    $stmtOrd->bind_param("i", $orderId);
    $stmtOrd->execute();
    $resOrd = $stmtOrd->get_result();

    if ($resOrd->num_rows === 0) {
        $stmtOrd->close();
        throw new Exception("Order tidak ditemukan.");
    }
    $order = $resOrd->fetch_assoc();
    $stmtOrd->close();

    if ($order['STATUS'] === 'completed' || $order['STATUS'] === 'cancelled') {
        throw new Exception("Order sudah berstatus " . $order['STATUS'] . " dan tidak bisa diubah lagi.");
    }

    if ($newStatus === 'processing') {
        $stmtUpd = $conn->prepare("UPDATE orders SET STATUS = 'processing' WHERE id = ?");
        $stmtUpd->bind_param("i", $orderId);
        $stmtUpd->execute();
        $stmtUpd->close();
    } elseif ($newStatus === 'completed') {
        // Pindahkan saldo yang ditahan (held) ke saldo Jastiper
        if ($order['payment_status'] === 'held') {
            $stmtWal = $conn->prepare("SELECT id, balance FROM wallets WHERE user_id = ? FOR UPDATE");
            $stmtWal->bind_param("i", $order['jastiper_id']);
            $stmtWal->execute();
            $resWal = $stmtWal->get_result();
            if ($resWal->num_rows === 0) {
                $stmtWal->close();
                throw new Exception("Wallet jastiper tidak ditemukan.");
            }
            $jastiperWallet = $resWal->fetch_assoc();
            $stmtWal->close();

            $newBalance = (float)$jastiperWallet['balance'] + (float)$order['total_amount'];
            $stmtAdd = $conn->prepare("UPDATE wallets SET balance = ? WHERE id = ?");
            $stmtAdd->bind_param("di", $newBalance, $jastiperWallet['id']);
            $stmtAdd->execute();
            $stmtAdd->close();

            $desc = "Pendapatan dari order " . $order['order_code'];
            $stmtWt = $conn->prepare("INSERT INTO wallet_transactions (wallet_id, order_id, transaction_type, direction, amount, STATUS, description)
                                      VALUES (?, ?, 'trip_income', 'in', ?, 'completed', ?)");
            $stmtWt->bind_param("iids", $jastiperWallet['id'], $orderId, $order['total_amount'], $desc);
            $stmtWt->execute();
            $stmtWt->close();
        }

        $stmtUpd = $conn->prepare("UPDATE orders SET STATUS = 'completed', payment_status = 'released', completed_at = NOW() WHERE id = ?");
        $stmtUpd->bind_param("i", $orderId);
        $stmtUpd->execute();
        $stmtUpd->close();
    } elseif ($newStatus === 'cancelled') {
        // Kembalikan stok barang & refund saldo ke buyer
        $stmtItems = $conn->prepare("SELECT product_id, quantity FROM order_items WHERE order_id = ?");
        $stmtItems->bind_param("i", $orderId);
        $stmtItems->execute();
        $resItems = $stmtItems->get_result();

        $stmtRestore = $conn->prepare("UPDATE products SET stock = stock + ? WHERE id = ?");
        while ($it = $resItems->fetch_assoc()) {
            $stmtRestore->bind_param("ii", $it['quantity'], $it['product_id']);
            $stmtRestore->execute();
        }
        $stmtRestore->close();
        $stmtItems->close();

        if ($order['payment_status'] === 'held') {
            $stmtWal = $conn->prepare("SELECT id, balance FROM wallets WHERE user_id = ? FOR UPDATE");
            $stmtWal->bind_param("i", $order['buyer_id']);
            $stmtWal->execute();
            $buyerWallet = $stmtWal->get_result()->fetch_assoc();
            $stmtWal->close();

            $newBalance = (float)$buyerWallet['balance'] + (float)$order['total_amount'];
            $stmtRef = $conn->prepare("UPDATE wallets SET balance = ? WHERE id = ?");
            $stmtRef->bind_param("di", $newBalance, $buyerWallet['id']);
            $stmtRef->execute();
            $stmtRef->close();

            $desc = "Refund pembatalan order " . $order['order_code'];
            $stmtWt = $conn->prepare("INSERT INTO wallet_transactions (wallet_id, order_id, transaction_type, direction, amount, STATUS, description)
                                      VALUES (?, ?, 'refund', 'in', ?, 'completed', ?)");
            $stmtWt->bind_param("iids", $buyerWallet['id'], $orderId, $order['total_amount'], $desc);
            $stmtWt->execute();
            $stmtWt->close();
        }

        $stmtUpd = $conn->prepare("UPDATE orders SET STATUS = 'cancelled', payment_status = 'refunded' WHERE id = ?");
        $stmtUpd->bind_param("i", $orderId);
        $stmtUpd->execute();
        $stmtUpd->close();
    }

    $conn->commit();
    sendResponse(["result" => "success", "message" => "Status order berhasil diubah menjadi " . $newStatus]);
} catch (Exception $e) {
    $conn->rollback();
    sendResponse(["result" => "error", "message" => $e->getMessage()]);
}

$conn->close();
?>
