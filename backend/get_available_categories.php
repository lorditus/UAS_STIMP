<?php
require_once "config.php";

$productId = (int)($_POST['product_id'] ?? $_POST['id'] ?? $_GET['product_id'] ?? 0);
if ($productId <= 0) {
    sendResponse(["result" => "error", "message" => "product_id tidak valid."]);
}

$sql = "SELECT category_name AS label, id AS value
        FROM categories
        WHERE id NOT IN (SELECT category_id FROM product_categories WHERE product_id = ?)
        ORDER BY category_name ASC";
$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $productId);
$stmt->execute();
$result = $stmt->get_result();

$data = [];
while ($r = $result->fetch_assoc()) {
    $r['value'] = (int)$r['value'];
    $data[] = $r;
}

sendResponse(["result" => "success", "data" => $data]);
$stmt->close();
$conn->close();
?>
