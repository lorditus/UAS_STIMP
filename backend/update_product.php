<?php
require_once "config.php";

$productId   = (int)($_POST['product_id'] ?? $_POST['id'] ?? 0);
$productName = trim($_POST['product_name'] ?? "");
$description = trim($_POST['description'] ?? "");
$price       = (float)($_POST['price'] ?? 0);
$stock       = (int)($_POST['stock'] ?? 0);
$image       = trim($_POST['image'] ?? "");
$isActive    = isset($_POST['is_active']) ? (int)$_POST['is_active'] : 1;

if ($productId <= 0 || $productName === "" || $price <= 0) {
    sendResponse(["result" => "error", "message" => "product_id, product_name, dan price wajib diisi."]);
}

if ($image !== "") {
    $sql = "UPDATE products SET product_name = ?, description = ?, price = ?, stock = ?, image = ?, is_active = ? WHERE id = ?";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("ssdisii", $productName, $description, $price, $stock, $image, $isActive, $productId);
} else {
    $sql = "UPDATE products SET product_name = ?, description = ?, price = ?, stock = ?, is_active = ? WHERE id = ?";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("ssdiii", $productName, $description, $price, $stock, $isActive, $productId);
}

if ($stmt->execute()) {
    sendResponse(["result" => "success", "message" => "Data barang berhasil diperbarui."]);
} else {
    sendResponse(["result" => "fail", "Error" => $conn->error]);
}

$stmt->close();
$conn->close();
?>
