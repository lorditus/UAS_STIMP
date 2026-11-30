<?php
require_once "config.php";

$userId    = (int)($_POST['user_id'] ?? 0);
$productId = (int)($_POST['product_id'] ?? 0);
$quantity  = (int)($_POST['quantity'] ?? 1);

if ($userId <= 0 || $productId <= 0 || $quantity <= 0) {
    sendResponse(["result" => "error", "message" => "user_id, product_id, dan quantity (> 0) wajib diisi."]);
}

// Cek produk & stok
$stmtProd = $conn->prepare("SELECT p.stock, p.is_active, t.STATUS AS trip_status, t.jastiper_id
                            FROM products p
                            INNER JOIN trips t ON t.id = p.trip_id
                            WHERE p.id = ?");
$stmtProd->bind_param("i", $productId);
$stmtProd->execute();
$resProd = $stmtProd->get_result();

if ($resProd->num_rows === 0) {
    $stmtProd->close();
    sendResponse(["result" => "error", "message" => "Produk tidak ditemukan."]);
}
$prod = $resProd->fetch_assoc();
$stmtProd->close();

if ((int)$prod['is_active'] !== 1 || !in_array($prod['trip_status'], ['active', 'departed'])) {
    sendResponse(["result" => "error", "message" => "Produk atau trip sedang tidak aktif."]);
}
if ((int)$prod['jastiper_id'] === $userId) {
    sendResponse(["result" => "error", "message" => "Tidak dapat membeli barang dari trip sendiri."]);
}

// Pastikan cart user ada
$stmtCart = $conn->prepare("SELECT id FROM carts WHERE user_id = ?");
$stmtCart->bind_param("i", $userId);
$stmtCart->execute();
$resCart = $stmtCart->get_result();

if ($resCart->num_rows > 0) {
    $cartId = (int)$resCart->fetch_assoc()['id'];
    $stmtCart->close();
} else {
    $stmtCart->close();
    $stmtNewCart = $conn->prepare("INSERT INTO carts (user_id) VALUES (?)");
    $stmtNewCart->bind_param("i", $userId);
    $stmtNewCart->execute();
    $cartId = $conn->insert_id;
    $stmtNewCart->close();
}

// Cek apakah produk sudah ada di cart_items
$stmtItem = $conn->prepare("SELECT id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ?");
$stmtItem->bind_param("ii", $cartId, $productId);
$stmtItem->execute();
$resItem = $stmtItem->get_result();

if ($resItem->num_rows > 0) {
    $existing = $resItem->fetch_assoc();
    $stmtItem->close();
    $newQty = (int)$existing['quantity'] + $quantity;
    if ($newQty > (int)$prod['stock']) {
        sendResponse(["result" => "error", "message" => "Stok tidak mencukupi. Sisa stok: " . $prod['stock']]);
    }
    $stmtUpd = $conn->prepare("UPDATE cart_items SET quantity = ? WHERE id = ?");
    $stmtUpd->bind_param("ii", $newQty, $existing['id']);
    $stmtUpd->execute();
    $stmtUpd->close();
    sendResponse(["result" => "success", "message" => "Jumlah barang di keranjang diperbarui.", "quantity" => $newQty]);
} else {
    $stmtItem->close();
    if ($quantity > (int)$prod['stock']) {
        sendResponse(["result" => "error", "message" => "Stok tidak mencukupi. Sisa stok: " . $prod['stock']]);
    }
    $stmtIns = $conn->prepare("INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)");
    $stmtIns->bind_param("iii", $cartId, $productId, $quantity);
    $stmtIns->execute();
    $stmtIns->close();
    sendResponse(["result" => "success", "message" => "Barang ditambahkan ke keranjang."]);
}

$conn->close();
?>
