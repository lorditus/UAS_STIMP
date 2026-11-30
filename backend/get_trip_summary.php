<?php
require_once "config.php";

$tripId     = (int)($_POST['trip_id'] ?? $_GET['trip_id'] ?? 0);
$jastiperId = (int)($_POST['jastiper_id'] ?? $_GET['jastiper_id'] ?? 0);

if ($tripId <= 0 && $jastiperId <= 0) {
    sendResponse(["result" => "error", "message" => "trip_id atau jastiper_id wajib diisi."]);
}

$where  = ["o.STATUS != 'cancelled'"];
$params = [];
$types  = "";

if ($tripId > 0) {
    $where[]  = "o.trip_id = ?";
    $params[] = $tripId;
    $types   .= "i";
}
if ($jastiperId > 0) {
    $where[]  = "o.jastiper_id = ?";
    $params[] = $jastiperId;
    $types   .= "i";
}

$sql = "SELECT oi.product_id, oi.product_name, oi.price,
               SUM(oi.quantity) AS total_qty_ordered,
               SUM(oi.subtotal) AS total_revenue,
               COUNT(DISTINCT o.buyer_id) AS total_buyers,
               t.trip_name, t.id AS trip_id
        FROM order_items oi
        INNER JOIN orders o ON o.id = oi.order_id
        INNER JOIN trips t ON t.id = o.trip_id
        WHERE " . implode(" AND ", $where) . "
        GROUP BY oi.product_id, oi.product_name, oi.price, t.trip_name, t.id
        ORDER BY total_qty_ordered DESC";

$stmt = $conn->prepare($sql);
$stmt->bind_param($types, ...$params);
$stmt->execute();
$result = $stmt->get_result();

// Nested detail pembeli per produk
$stmtBuyers = $conn->prepare("SELECT o.order_code, u.id AS buyer_id, u.NAME AS buyer_name,
                                     oi.quantity, oi.subtotal, o.STATUS AS order_status
                              FROM order_items oi
                              INNER JOIN orders o ON o.id = oi.order_id
                              INNER JOIN users u ON u.id = o.buyer_id
                              WHERE oi.product_id = ? AND o.trip_id = ? AND o.STATUS != 'cancelled'
                              ORDER BY o.checked_out_at DESC");

$data = [];
while ($r = $result->fetch_assoc()) {
    $r['product_id']        = (int)$r['product_id'];
    $r['trip_id']           = (int)$r['trip_id'];
    $r['price']             = (float)$r['price'];
    $r['total_qty_ordered'] = (int)$r['total_qty_ordered'];
    $r['total_revenue']     = (float)$r['total_revenue'];
    $r['total_buyers']      = (int)$r['total_buyers'];

    $stmtBuyers->bind_param("ii", $r['product_id'], $r['trip_id']);
    $stmtBuyers->execute();
    $resB = $stmtBuyers->get_result();
    $buyers = [];
    while ($b = $resB->fetch_assoc()) {
        $b['buyer_id'] = (int)$b['buyer_id'];
        $b['quantity'] = (int)$b['quantity'];
        $b['subtotal'] = (float)$b['subtotal'];
        $buyers[] = $b;
    }
    $r['buyers'] = $buyers;
    $data[] = $r;
}

$stmtBuyers->close();
$stmt->close();

sendResponse(["result" => "success", "data" => $data]);
$conn->close();
?>
