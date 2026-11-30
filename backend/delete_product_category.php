<?php
require_once "config.php";

$productId  = (int)($_POST['product_id'] ?? 0);
$categoryId = (int)($_POST['category_id'] ?? 0);

if ($productId <= 0 || $categoryId <= 0) {
    sendResponse(["result" => "error", "message" => "product_id dan category_id wajib diisi."]);
}

$sql = "DELETE FROM product_categories WHERE product_id = ? AND category_id = ?";
$stmt = $conn->prepare($sql);
$stmt->bind_param("ii", $productId, $categoryId);
$stmt->execute();

if ($stmt->affected_rows > 0) {
    sendResponse(["result" => "success", "message" => "Kategori berhasil dihapus dari produk."]);
} else {
    sendResponse(["result" => "fail", "Error" => $conn->error ?: "Relasi tidak ditemukan."]);
}

$stmt->close();
$conn->close();
?>
