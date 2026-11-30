<?php
require_once "config.php";

$tripId        = (int)($_POST['trip_id'] ?? $_POST['id'] ?? 0);
$tripName      = trim($_POST['trip_name'] ?? "");
$destination   = trim($_POST['destination'] ?? "");
$departureDate = trim($_POST['departure_date'] ?? "");
$returnDate    = trim($_POST['return_date'] ?? "");
$description   = trim($_POST['description'] ?? "");
$status        = trim($_POST['status'] ?? "");

if ($tripId <= 0) {
    sendResponse(["result" => "error", "message" => "trip_id tidak valid."]);
}

// Jika hanya update status saja (misal ubah ke departed saat berangkat)
if ($status !== "" && $tripName === "") {
    $allowedStatus = ['draft', 'active', 'departed', 'completed', 'cancelled'];
    if (!in_array($status, $allowedStatus)) {
        sendResponse(["result" => "error", "message" => "Status trip tidak valid."]);
    }
    $stmt = $conn->prepare("UPDATE trips SET STATUS = ? WHERE id = ?");
    $stmt->bind_param("si", $status, $tripId);
    if ($stmt->execute()) {
        sendResponse(["result" => "success", "message" => "Status trip diperbarui."]);
    } else {
        sendResponse(["result" => "fail", "Error" => $conn->error]);
    }
    $stmt->close();
    $conn->close();
    exit();
}

if ($tripName === "" || $destination === "" || $departureDate === "" || $returnDate === "") {
    sendResponse(["result" => "error", "message" => "Data trip wajib dilengkapi."]);
}

if ($status !== "") {
    $sql = "UPDATE trips SET trip_name = ?, destination = ?, departure_date = ?, return_date = ?, description = ?, STATUS = ? WHERE id = ?";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("ssssssi", $tripName, $destination, $departureDate, $returnDate, $description, $status, $tripId);
} else {
    $sql = "UPDATE trips SET trip_name = ?, destination = ?, departure_date = ?, return_date = ?, description = ? WHERE id = ?";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("sssssi", $tripName, $destination, $departureDate, $returnDate, $description, $tripId);
}

if ($stmt->execute()) {
    sendResponse(["result" => "success", "message" => "Trip berhasil diperbarui."]);
} else {
    sendResponse(["result" => "fail", "Error" => $conn->error]);
}

$stmt->close();
$conn->close();
?>
