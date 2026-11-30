<?php
require_once "config.php";

$orderId    = (int)($_POST['order_id'] ?? 0);
$reviewerId = (int)($_POST['reviewer_id'] ?? $_POST['user_id'] ?? 0);
$rating     = (int)($_POST['rating'] ?? 0);
$comment    = trim($_POST['comment'] ?? "");

if ($orderId <= 0 || $reviewerId <= 0 || $rating < 1 || $rating > 5) {
    sendResponse(["result" => "error", "message" => "order_id, reviewer_id, dan rating (1-5) wajib diisi."]);
}

// Ambil data order & pastikan sudah completed dan milik reviewer
$stmtOrd = $conn->prepare("SELECT buyer_id, jastiper_id, STATUS FROM orders WHERE id = ?");
$stmtOrd->bind_param("i", $orderId);
$stmtOrd->execute();
$resOrd = $stmtOrd->get_result();

if ($resOrd->num_rows === 0) {
    $stmtOrd->close();
    sendResponse(["result" => "error", "message" => "Order tidak ditemukan."]);
}
$ord = $resOrd->fetch_assoc();
$stmtOrd->close();

if ((int)$ord['buyer_id'] !== $reviewerId) {
    sendResponse(["result" => "error", "message" => "Hanya pembeli order ini yang dapat memberikan ulasan."]);
}
if ($ord['STATUS'] !== 'completed') {
    sendResponse(["result" => "error", "message" => "Ulasan hanya dapat diberikan setelah transaksi selesai."]);
}

$sql = "INSERT INTO reviews (order_id, reviewer_id, reviewed_user_id, rating, COMMENT)
        VALUES (?, ?, ?, ?, ?)";
$stmt = $conn->prepare($sql);
$stmt->bind_param("iiiis", $orderId, $reviewerId, $ord['jastiper_id'], $rating, $comment);

if ($stmt->execute()) {
    sendResponse(["result" => "success", "id" => $conn->insert_id, "message" => "Ulasan berhasil dikirim."]);
} else {
    sendResponse(["result" => "fail", "Error" => $conn->error]);
}

$stmt->close();
$conn->close();
?>
