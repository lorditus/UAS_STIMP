<?php
require_once "config.php";

$userId = (int)($_POST['user_id'] ?? $_GET['user_id'] ?? 0);
if ($userId <= 0) {
    sendResponse(["result" => "error", "message" => "user_id tidak valid."]);
}

$sql = "SELECT u.id AS user_id, u.NAME AS name, u.email, u.phone, u.profile_photo, u.created_at,
               COALESCE(w.balance, 0) AS balance,
               COALESCE(AVG(rev.rating), 0) AS avg_rating,
               COUNT(DISTINCT rev.id) AS total_reviews
        FROM users u
        LEFT JOIN wallets w ON w.user_id = u.id
        LEFT JOIN reviews rev ON rev.reviewed_user_id = u.id
        WHERE u.id = ?
        GROUP BY u.id, w.balance";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $userId);
$stmt->execute();
$result = $stmt->get_result();

if ($result->num_rows > 0) {
    $data = $result->fetch_assoc();
    $stmt->close();

    $stmtR = $conn->prepare("SELECT role FROM user_roles WHERE user_id = ?");
    $stmtR->bind_param("i", $userId);
    $stmtR->execute();
    $resR = $stmtR->get_result();
    $roles = [];
    while ($r = $resR->fetch_assoc()) {
        $roles[] = $r['role'];
    }
    $stmtR->close();

    $data['user_id']       = (int)$data['user_id'];
    $data['balance']       = (float)$data['balance'];
    $data['avg_rating']    = round((float)$data['avg_rating'], 2);
    $data['total_reviews'] = (int)$data['total_reviews'];
    $data['roles']         = $roles;

    sendResponse(["result" => "success", "data" => $data]);
} else {
    $stmt->close();
    sendResponse(["result" => "error", "message" => "User tidak ditemukan."]);
}

$conn->close();
?>
