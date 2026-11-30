<?php
require_once "config.php";

$productId = (int)($_POST['product_id'] ?? $_POST['id'] ?? 0);
if ($productId <= 0) {
    sendResponse(["result" => "error", "message" => "product_id tidak valid."]);
}

// Hapus relasi kategori dulu, lalu coba hapus produk (jika sudah ada di order_items, nonaktifkan saja)
$stmtDelCat = $conn->prepare("DELETE FROM product_categories WHERE product_id = ?");
$stmtDelCat->bind_param("i", $productId);
$stmtDelCat->execute();
$stmtDelCat->close();

$stmt = $conn->prepare("DELETE FROM products WHERE id = ?");
$stmt->bind_param("i", $productId);

if ($stmt->execute()) {
    sendResponse(["result" => "success", "message" => "Barang berhasil dihapus."]);
} else {
    // Fallback soft-delete jika produk sudah pernah masuk order_items
    $stmtSoft = $conn->prepare("UPDATE products SET is_active = 0 WHERE id = ?");
    $stmtSoft->bind_param("i", $productId);
    if ($stmtSoft->execute()) {
        sendResponse(["result" => "success", "message" => "Barang dinonaktifkan karena sudah memiliki riwayat pesanan."]);
    } else {
        sendResponse(["result" => "fail", "Error" => $conn->error]);
    }
    $stmtSoft->close();
}

$stmt->close();
$conn->close();
?>
