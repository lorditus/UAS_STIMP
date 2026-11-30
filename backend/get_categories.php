<?php
require_once "config.php";

$sql = "SELECT id, category_name, category_name AS label, id AS value FROM categories ORDER BY category_name ASC";
$stmt = $conn->prepare($sql);
$stmt->execute();
$result = $stmt->get_result();

$data = [];
while ($r = $result->fetch_assoc()) {
    $r['id']    = (int)$r['id'];
    $r['value'] = (int)$r['value'];
    $data[] = $r;
}

sendResponse(["result" => "success", "data" => $data]);

$stmt->close();
$conn->close();
?>
