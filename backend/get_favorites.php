<?php
require_once "config.php";

$userId = (int)($_POST['user_id'] ?? $_GET['user_id'] ?? 0);
if ($userId <= 0) {
    sendResponse(["result" => "error", "message" => "user_id tidak valid."]);
}

$sql = "SELECT f.id AS favorite_id, f.created_at AS favorited_at,
               p.id, p.trip_id, p.product_name, p.description, p.price, p.stock, p.image, p.is_active,
               t.trip_name, t.destination, t.STATUS AS trip_status, u.NAME AS jastiper_name
        FROM favorites f
        INNER JOIN products p ON p.id = f.product_id
        INNER JOIN trips t ON t.id = p.trip_id
        INNER JOIN users u ON u.id = t.jastiper_id
        WHERE f.user_id = ?
        ORDER BY f.created_at DESC";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $userId);
$stmt->execute();
$result = $stmt->get_result();

$data = [];
while ($r = $result->fetch_assoc()) {
    $r['favorite_id'] = (int)$r['favorite_id'];
    $r['id']          = (int)$r['id'];
    $r['trip_id']     = (int)$r['trip_id'];
    $r['price']       = (float)$r['price'];
    $r['stock']       = (int)$r['stock'];
    $r['is_active']   = (int)$r['is_active'];
    $r['is_favorite'] = true;
    $data[] = $r;
}

sendResponse(["result" => "success", "data" => $data]);
$stmt->close();
$conn->close();
?>
