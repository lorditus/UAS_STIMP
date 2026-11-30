<?php
require_once "config.php";

$cartItemId = (int)($_POST['cart_item_id'] ?? $_POST['id'] ?? 0);
$quantity   = isset($_POST['quantity']) ? (int)$_POST['quantity'] : -1;

if ($cartItemId <= 0) {
    sendResponse(["result" => "error", "message" => "cart_item_id tidak valid."]);
}

// Jika quantity <= 0, hapus item dari cart
if ($quantity <= 0) {
    $stmt = $conn->prepare("DELETE FROM cart_items WHERE id = ?");
    $stmt->bind_param("i", $cartItemId);
    $stmt->execute();
    $stmt->close();
    sendResponse(["result" => "success", "message" => "Barang dihapus dari keranjang."]);
}

// Validasi stok sebelum update quantity
$stmtCheck = $conn->prepare("SELECT p.stock
                             FROM cart_items ci
                             INNER JOIN products p ON p.id = ci.product_id
                             WHERE ci.id = ?");
$stmtCheck->bind_param("i", $cartItemId);
$stmtCheck->execute();
$resCheck = $stmtCheck->get_result();

if ($resCheck->num_rows === 0) {
    $stmtCheck->close();
    sendResponse(["result" => "error", "message" => "Item keranjang tidak ditemukan."]);
}
$stock = (int)$resCheck->fetch_assoc()['stock'];
$stmtCheck->close();

if ($quantity > $stock) {
    sendResponse(["result" => "error", "message" => "Stok tidak mencukupi. Sisa stok: " . $stock]);
}

$stmtUpd = $conn->prepare("UPDATE cart_items SET quantity = ? WHERE id = ?");
$stmtUpd->bind_param("ii", $quantity, $cartItemId);
$stmtUpd->execute();
$stmtUpd->close();

sendResponse(["result" => "success", "message" => "Quantity diperbarui."]);
$conn->close();
?>
