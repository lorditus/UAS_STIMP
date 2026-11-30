<?php
require_once "config.php";

$name     = trim($_POST['name'] ?? $_POST['NAME'] ?? "");
$email    = trim($_POST['email'] ?? "");
$password = $_POST['password'] ?? $_POST['PASSWORD'] ?? "";
$phone    = trim($_POST['phone'] ?? "");
$role     = trim($_POST['role'] ?? "penitip");

if ($name === "" || $email === "" || $password === "") {
    sendResponse(["result" => "error", "message" => "Nama, email, dan password wajib diisi."]);
}

$stmtCheck = $conn->prepare("SELECT id FROM users WHERE email = ?");
$stmtCheck->bind_param("s", $email);
$stmtCheck->execute();
$resCheck = $stmtCheck->get_result();
if ($resCheck->num_rows > 0) {
    $stmtCheck->close();
    sendResponse(["result" => "error", "message" => "Email sudah terdaftar."]);
}
$stmtCheck->close();

$hashedPassword = password_hash($password, PASSWORD_DEFAULT);

$conn->begin_transaction();
try {
    $stmtUser = $conn->prepare("INSERT INTO users (NAME, email, PASSWORD, phone) VALUES (?, ?, ?, ?)");
    $stmtUser->bind_param("ssss", $name, $email, $hashedPassword, $phone);
    $stmtUser->execute();
    $userId = $conn->insert_id;
    $stmtUser->close();

    $roles = ['penitip', 'jastiper'];
    $stmtRole = $conn->prepare("INSERT INTO user_roles (user_id, role) VALUES (?, ?)");
    foreach ($roles as $r) {
        $stmtRole->bind_param("is", $userId, $r);
        $stmtRole->execute();
    }
    $stmtRole->close();

    $stmtWallet = $conn->prepare("INSERT INTO wallets (user_id, balance) VALUES (?, 0.00)");
    $stmtWallet->bind_param("i", $userId);
    $stmtWallet->execute();
    $stmtWallet->close();

    $stmtCart = $conn->prepare("INSERT INTO carts (user_id) VALUES (?)");
    $stmtCart->bind_param("i", $userId);
    $stmtCart->execute();
    $stmtCart->close();

    $conn->commit();
    sendResponse([
        "result" => "success",
        "message" => "Registrasi berhasil.",
        "user_id" => $userId,
        "name" => $name,
        "email" => $email,
        "active_role" => in_array($role, $roles) ? $role : "penitip",
        "roles" => $roles
    ]);
} catch (Exception $e) {
    $conn->rollback();
    sendResponse(["result" => "error", "message" => "Registrasi gagal: " . $e->getMessage()]);
}

$conn->close();
?>
