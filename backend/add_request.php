<?php
require_once "config.php";

$userId       = (int)($_POST['user_id'] ?? 0);
$tripId       = (int)($_POST['trip_id'] ?? 0);
$productName  = trim($_POST['product_name'] ?? "");
$description  = trim($_POST['description'] ?? "");
$image        = trim($_POST['image'] ?? "");
$requestedQty = (int)($_POST['requested_qty'] ?? 1);

if ($userId <= 0 || $tripId <= 0 || $productName === "") {
    sendResponse(["result" => "error", "message" => "user_id, trip_id, dan product_name wajib diisi."]);
}
if ($requestedQty < 1) {
    $requestedQty = 1;
}

$sql = "INSERT INTO product_requests (user_id, trip_id, product_name, description, image, requested_qty, STATUS)
        VALUES (?, ?, ?, ?, ?, ?, 'pending')";
$stmt = $conn->prepare($sql);
$stmt->bind_param("iisssi", $userId, $tripId, $productName, $description, $image, $requestedQty);

if ($stmt->execute()) {
    sendResponse([
        "result" => "success",
        "id" => $conn->insert_id,
        "message" => "Request barang berhasil dikirim."
    ]);
} else {
    sendResponse(["result" => "fail", "Error" => $conn->error]);
}

$stmt->close();
$conn->close();
?>
