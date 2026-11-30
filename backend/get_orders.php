<?php
require_once "config.php";

$buyerId    = (int)($_POST['buyer_id'] ?? $_GET['buyer_id'] ?? 0);
$jastiperId = (int)($_POST['jastiper_id'] ?? $_GET['jastiper_id'] ?? 0);
$orderId    = (int)($_POST['order_id'] ?? $_GET['order_id'] ?? 0);

$where  = ["1=1"];
$params = [];
$types  = "";

if ($buyerId > 0) {
    $where[]  = "o.buyer_id = ?";
    $params[] = $buyerId;
    $types   .= "i";
}
if ($jastiperId > 0) {
    $where[]  = "o.jastiper_id = ?";
    $params[] = $jastiperId;
    $types   .= "i";
}
if ($orderId > 0) {
    $where[]  = "o.id = ?";
    $params[] = $orderId;
    $types   .= "i";
}

$sql = "SELECT o.id, o.order_code, o.buyer_id, ub.NAME AS buyer_name,
               o.jastiper_id, uj.NAME AS jastiper_name,
               o.trip_id, t.trip_name, t.destination,
               o.total_amount, o.STATUS AS status, o.payment_status,
               o.checked_out_at, o.completed_at,
               EXISTS(SELECT 1 FROM reviews rev WHERE rev.order_id = o.id) AS has_reviewed
        FROM orders o
        INNER JOIN users ub ON ub.id = o.buyer_id
        INNER JOIN users uj ON uj.id = o.jastiper_id
        INNER JOIN trips t ON t.id = o.trip_id
        WHERE " . implode(" AND ", $where) . "
        ORDER BY o.checked_out_at DESC";

$stmt = $conn->prepare($sql);
if (!empty($params)) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$result = $stmt->get_result();

$stmtItems = $conn->prepare("SELECT oi.id, oi.order_id, oi.product_id, oi.product_name, oi.price, oi.quantity, oi.subtotal,
                                    p.image
                             FROM order_items oi
                             LEFT JOIN products p ON p.id = oi.product_id
                             WHERE oi.order_id = ?");

$data = [];
while ($r = $result->fetch_assoc()) {
    $oid = (int)$r['id'];
    $r['id']           = $oid;
    $r['buyer_id']     = (int)$r['buyer_id'];
    $r['jastiper_id']  = (int)$r['jastiper_id'];
    $r['trip_id']      = (int)$r['trip_id'];
    $r['total_amount'] = (float)$r['total_amount'];
    $r['has_reviewed'] = (bool)$r['has_reviewed'];

    $stmtItems->bind_param("i", $oid);
    $stmtItems->execute();
    $resItems = $stmtItems->get_result();
    $items = [];
    while ($it = $resItems->fetch_assoc()) {
        $it['id']         = (int)$it['id'];
        $it['order_id']   = (int)$it['order_id'];
        $it['product_id'] = (int)$it['product_id'];
        $it['price']      = (float)$it['price'];
        $it['quantity']   = (int)$it['quantity'];
        $it['subtotal']   = (float)$it['subtotal'];
        $items[] = $it;
    }
    $r['items'] = $items;
    $data[] = $r;
}

$stmtItems->close();
$stmt->close();

sendResponse(["result" => "success", "data" => $data]);
$conn->close();
?>
