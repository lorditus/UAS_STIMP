<?php
require_once "config.php";

$email    = trim($_POST['email'] ?? "");
$password = $_POST['password'] ?? $_POST['PASSWORD'] ?? "";
$role     = trim($_POST['role'] ?? "penitip");

if ($email === "" || $password === "") {
    sendResponse(["result" => "error", "message" => "Email dan password wajib diisi."]);
}

$sql = "SELECT u.id, u.NAME AS name, u.email, u.PASSWORD AS password_hash, u.phone, u.profile_photo,
               COALESCE(w.balance, 0) AS balance
        FROM users u
        LEFT JOIN wallets w ON w.user_id = u.id
        WHERE u.email = ?";
$stmt = $conn->prepare($sql);
$stmt->bind_param("s", $email);
$stmt->execute();
$result = $stmt->get_result();

if ($result->num_rows === 0) {
    $stmt->close();
    sendResponse(["result" => "error", "message" => "Email tidak ditemukan."]);
}

$user = $result->fetch_assoc();
$stmt->close();

$isPasswordValid = password_verify($password, $user['password_hash']) || ($password === $user['password_hash']);
if (!$isPasswordValid) {
    sendResponse(["result" => "error", "message" => "Password salah."]);
}

$stmtRoles = $conn->prepare("SELECT role FROM user_roles WHERE user_id = ?");
$stmtRoles->bind_param("i", $user['id']);
$stmtRoles->execute();
$resRoles = $stmtRoles->get_result();
$roles = [];
while ($r = $resRoles->fetch_assoc()) {
    $roles[] = $r['role'];
}
$stmtRoles->close();

$activeRole = in_array($role, $roles) ? $role : ($roles[0] ?? 'penitip');

sendResponse([
    "result" => "success",
    "data" => [
        "user_id"       => (int)$user['id'],
        "name"          => $user['name'],
        "email"         => $user['email'],
        "phone"         => $user['phone'],
        "profile_photo" => $user['profile_photo'],
        "balance"       => (float)$user['balance'],
        "active_role"   => $activeRole,
        "roles"         => $roles
    ]
]);

$conn->close();
?>
