<?php
require_once "config.php";

$userId       = (int)($_POST['user_id'] ?? 0);
$name         = trim($_POST['name'] ?? "");
$phone        = trim($_POST['phone'] ?? "");
$profilePhoto = trim($_POST['profile_photo'] ?? "");

if ($userId <= 0 || $name === "") {
    sendResponse(["result" => "error", "message" => "user_id dan name wajib diisi."]);
}

if ($profilePhoto !== "") {
    $sql = "UPDATE users SET NAME = ?, phone = ?, profile_photo = ? WHERE id = ?";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("sssi", $name, $phone, $profilePhoto, $userId);
} else {
    $sql = "UPDATE users SET NAME = ?, phone = ? WHERE id = ?";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("ssi", $name, $phone, $userId);
}

if ($stmt->execute()) {
    sendResponse(["result" => "success", "message" => "Profil berhasil diperbarui."]);
} else {
    sendResponse(["result" => "fail", "Error" => $conn->error]);
}

$stmt->close();
$conn->close();
?>
