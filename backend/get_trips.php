<?php
require_once "config.php";

$jastiperId = (int)($_POST['jastiper_id'] ?? $_GET['jastiper_id'] ?? 0);
$status     = trim($_POST['status'] ?? $_GET['status'] ?? "");
$activeOnly = (int)($_POST['active_only'] ?? $_GET['active_only'] ?? 0);

$where  = ["1=1"];
$params = [];
$types  = "";

if ($jastiperId > 0) {
    $where[]  = "t.jastiper_id = ?";
    $params[] = $jastiperId;
    $types   .= "i";
}

if ($status !== "") {
    $where[]  = "t.STATUS = ?";
    $params[] = $status;
    $types   .= "s";
}

if ($activeOnly === 1) {
    $where[] = "t.STATUS IN ('active', 'departed')";
}

$sql = "SELECT t.id, t.jastiper_id, u.NAME AS jastiper_name, t.trip_name, t.destination,
               t.departure_date, t.return_date, t.description, t.STATUS AS status,
               t.created_at, t.updated_at,
               (SELECT COUNT(*) FROM products p WHERE p.trip_id = t.id AND p.is_active = 1) AS total_products
        FROM trips t
        INNER JOIN users u ON u.id = t.jastiper_id
        WHERE " . implode(" AND ", $where) . "
        ORDER BY t.created_at DESC";

$stmt = $conn->prepare($sql);
if (!empty($params)) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$result = $stmt->get_result();

$data = [];
while ($r = $result->fetch_assoc()) {
    $r['id']             = (int)$r['id'];
    $r['jastiper_id']    = (int)$r['jastiper_id'];
    $r['total_products'] = (int)$r['total_products'];
    $data[] = $r;
}

sendResponse(["result" => "success", "data" => $data]);
$stmt->close();
$conn->close();
?>
