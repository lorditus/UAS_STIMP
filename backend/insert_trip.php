<?php
require_once "config.php";

$jastiperId    = (int)($_POST['jastiper_id'] ?? 0);
$tripName      = trim($_POST['trip_name'] ?? "");
$destination   = trim($_POST['destination'] ?? "");
$departureDate = trim($_POST['departure_date'] ?? "");
$returnDate    = trim($_POST['return_date'] ?? "");
$description   = trim($_POST['description'] ?? "");
$status        = trim($_POST['status'] ?? "active");

if ($jastiperId <= 0 || $tripName === "" || $destination === "" || $departureDate === "" || $returnDate === "") {
    sendResponse(["result" => "error", "message" => "Data trip wajib dilengkapi."]);
}

$allowedStatus = ['draft', 'active', 'departed', 'completed', 'cancelled'];
if (!in_array($status, $allowedStatus)) {
    $status = 'active';
}

$sql = "INSERT INTO trips (jastiper_id, trip_name, destination, departure_date, return_date, description, STATUS)
        VALUES (?, ?, ?, ?, ?, ?, ?)";
$stmt = $conn->prepare($sql);
$stmt->bind_param("issssss", $jastiperId, $tripName, $destination, $departureDate, $returnDate, $description, $status);

if ($stmt->execute()) {
    sendResponse([
        "result" => "success",
        "id" => $conn->insert_id,
        "message" => "Open Trip berhasil dibuat."
    ]);
} else {
    sendResponse(["result" => "fail", "Error" => $conn->error]);
}

$stmt->close();
$conn->close();
?>
