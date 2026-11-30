<?php
require_once "config.php";

$userId = (int)($_POST['user_id'] ?? $_GET['user_id'] ?? 0);
if ($userId <= 0) {
    sendResponse(["result" => "error", "message" => "user_id tidak valid."]);
}

$sql = "SELECT ci.id AS cart_item_id, ci.cart_id, ci.product_id, ci.quantity,
               p.product_name, p.price, p.stock, p.image, p.trip_id,
               t.trip_name, t.destination, t.jastiper_id, u.NAME AS jastiper_name,
               (ci.quantity * p.price) AS subtotal
        FROM cart_items ci
        INNER JOIN carts c ON c.id = ci.cart_id
        INNER JOIN products p ON p.id = ci.product_id
        INNER JOIN trips t ON t.id = p.trip_id
        INNER JOIN users u ON u.id = t.jastiper_id
        WHERE c.user_id = ?
        ORDER BY ci.created_at DESC";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $userId);
$stmt->execute();
$result = $stmt->get_result();

$items = [];
$grandTotal = 0;
while ($r = $result->fetch_assoc()) {
    $r['cart_item_id'] = (int)$r['cart_item_id'];
    $r['cart_id']      = (int)$r['cart_id'];
    $r['product_id']   = (int)$r['product_id'];
    $r['quantity']     = (int)$r['quantity'];
    $r['price']        = (float)$r['price'];
    $r['stock']        = (int)$r['stock'];
    $r['trip_id']      = (int)$r['trip_id'];
    $r['jastiper_id']  = (int)$r['jastiper_id'];
    $r['subtotal']     = (float)$r['subtotal'];
    $grandTotal += $r['subtotal'];
    $items[] = $r;
}

$stmt->close();

sendResponse([
    "result" => "success",
    "data" => $items,
    "grand_total" => $grandTotal
]);
$conn->close();
?>
