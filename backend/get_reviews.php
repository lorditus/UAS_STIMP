<?php
require_once "config.php";

$jastiperId = (int)($_POST['jastiper_id'] ?? $_POST['user_id'] ?? $_GET['jastiper_id'] ?? 0);
if ($jastiperId <= 0) {
    sendResponse(["result" => "error", "message" => "jastiper_id tidak valid."]);
}

$sql = "SELECT r.id, r.order_id, r.reviewer_id, u.NAME AS reviewer_name, u.profile_photo AS reviewer_photo,
               r.reviewed_user_id, r.rating, r.COMMENT AS comment, r.created_at,
               o.order_code
        FROM reviews r
        INNER JOIN users u ON u.id = r.reviewer_id
        INNER JOIN orders o ON o.id = r.order_id
        WHERE r.reviewed_user_id = ?
        ORDER BY r.created_at DESC";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $jastiperId);
$stmt->execute();
$result = $stmt->get_result();

$reviews = [];
$sumRating = 0;
while ($r = $result->fetch_assoc()) {
    $r['id']               = (int)$r['id'];
    $r['order_id']         = (int)$r['order_id'];
    $r['reviewer_id']      = (int)$r['reviewer_id'];
    $r['reviewed_user_id'] = (int)$r['reviewed_user_id'];
    $r['rating']           = (int)$r['rating'];
    $sumRating += $r['rating'];
    $reviews[] = $r;
}
$stmt->close();

$total = count($reviews);
$avg   = $total > 0 ? round($sumRating / $total, 2) : 0;

sendResponse([
    "result" => "success",
    "avg_rating" => $avg,
    "total_reviews" => $total,
    "data" => $reviews
]);
$conn->close();
?>
