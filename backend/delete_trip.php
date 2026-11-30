<?php
require_once "config.php";

$tripId = (int)($_POST['trip_id'] ?? $_POST['id'] ?? 0);
if ($tripId <= 0) {
    sendResponse(["result" => "error", "message" => "trip_id tidak valid."]);
}

$stmt = $conn->prepare("DELETE FROM trips WHERE id = ?");
$stmt->bind_param("i", $tripId);

if ($stmt->execute() && $stmt->affected_rows > 0) {
    sendResponse(["result" => "success", "message" => "Trip berhasil dihapus."]);
} else {
    sendResponse(["result" => "fail", "Error" => $conn->error ?: "Trip tidak ditemukan atau sudah memiliki transaksi."]);
}

$stmt->close();
$conn->close();
?>
