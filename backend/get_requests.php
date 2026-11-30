<?php
require_once "config.php";

$userId     = (int)($_POST['user_id'] ?? $_GET['user_id'] ?? 0);
$jastiperId = (int)($_POST['jastiper_id'] ?? $_GET['jastiper_id'] ?? 0);
$tripId     = (int)($_POST['trip_id'] ?? $_GET['trip_id'] ?? 0);
$status     = trim($_POST['status'] ?? $_GET['status'] ?? "");

$where  = ["1=1"];
$params = [];
$types  = "";

if ($userId > 0) {
    $where[]  = "pr.user_id = ?";
    $params[] = $userId;
    $types   .= "i";
}
if ($jastiperId > 0) {
    $where[]  = "t.jastiper_id = ?";
    $params[] = $jastiperId;
    $types   .= "i";
}
if ($tripId > 0) {
    $where[]  = "pr.trip_id = ?";
    $params[] = $tripId;
    $types   .= "i";
}
if ($status !== "") {
    $where[]  = "pr.STATUS = ?";
    $params[] = $status;
    $types   .= "s";
}

$sql = "SELECT pr.id, pr.user_id, u.NAME AS requester_name, pr.trip_id, t.trip_name, t.destination,
               t.jastiper_id, pr.product_name, pr.description, pr.image, pr.requested_qty,
               pr.approved_qty, pr.approved_price, pr.product_id, pr.STATUS AS status,
               pr.response, pr.created_at, pr.updated_at
        FROM product_requests pr
        INNER JOIN users u ON u.id = pr.user_id
        INNER JOIN trips t ON t.id = pr.trip_id
        WHERE " . implode(" AND ", $where) . "
        ORDER BY pr.created_at DESC";

$stmt = $conn->prepare($sql);
if (!empty($params)) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$result = $stmt->get_result();

$data = [];
while ($r = $result->fetch_assoc()) {
    $r['id']             = (int)$r['id'];
    $r['user_id']        = (int)$r['user_id'];
    $r['trip_id']        = (int)$r['trip_id'];
    $r['jastiper_id']    = (int)$r['jastiper_id'];
    $r['requested_qty']  = (int)$r['requested_qty'];
    $r['approved_qty']   = $r['approved_qty'] !== null ? (int)$r['approved_qty'] : null;
    $r['approved_price'] = $r['approved_price'] !== null ? (float)$r['approved_price'] : null;
    $r['product_id']     = $r['product_id'] !== null ? (int)$r['product_id'] : null;
    $data[] = $r;
}

sendResponse(["result" => "success", "data" => $data]);
$stmt->close();
$conn->close();
?>
