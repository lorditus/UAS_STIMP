<?php
require_once "config.php";

$productId  = (int)($_POST['product_id'] ?? 0);
$categoryId = (int)($_POST['category_id'] ?? 0);

if ($productId <= 0 || $categoryId <= 0) {
    sendResponse(["result" => "error", "message" => "product_id dan category_id wajib diisi."]);
}

$sql = "INSERT IGNORE INTO product_categories (product_id, category_id) VALUES (?, ?)";
$stmt = $conn->prepare($sql);
$stmt->bind_param("ii", $productId, $categoryId);

if ($stmt->execute()) {
    sendResponse(["result" => "success", "id" => $conn->insert_id]);
} else {
    sendResponse(["result" => "fail", "Error" => $conn->error]);
}

$stmt->close();
$conn->close();
?>
