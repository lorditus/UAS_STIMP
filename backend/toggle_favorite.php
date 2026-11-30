<?php
require_once "config.php";

$userId    = (int)($_POST['user_id'] ?? 0);
$productId = (int)($_POST['product_id'] ?? 0);

if ($userId <= 0 || $productId <= 0) {
    sendResponse(["result" => "error", "message" => "user_id dan product_id wajib diisi."]);
}

$stmtCheck = $conn->prepare("SELECT id FROM favorites WHERE user_id = ? AND product_id = ?");
$stmtCheck->bind_param("ii", $userId, $productId);
$stmtCheck->execute();
$resCheck = $stmtCheck->get_result();

if ($resCheck->num_rows > 0) {
    $stmtCheck->close();
    $stmtDel = $conn->prepare("DELETE FROM favorites WHERE user_id = ? AND product_id = ?");
    $stmtDel->bind_param("ii", $userId, $productId);
    $stmtDel->execute();
    $stmtDel->close();
    sendResponse(["result" => "success", "is_favorite" => false, "message" => "Dihapus dari favorit."]);
} else {
    $stmtCheck->close();
    $stmtIns = $conn->prepare("INSERT INTO favorites (user_id, product_id) VALUES (?, ?)");
    $stmtIns->bind_param("ii", $userId, $productId);
    $stmtIns->execute();
    $stmtIns->close();
    sendResponse(["result" => "success", "is_favorite" => true, "message" => "Ditambahkan ke favorit."]);
}

$conn->close();
?>
