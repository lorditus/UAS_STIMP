<?php
require_once "config.php";

$tripId       = (int)($_POST['trip_id'] ?? 0);
$latitude     = $_POST['latitude'] ?? null;
$longitude    = $_POST['longitude'] ?? null;
$locationName = trim($_POST['location_name'] ?? "");
$selfiePhoto  = trim($_POST['selfie_photo'] ?? "");
$notes        = trim($_POST['notes'] ?? "");

if ($tripId <= 0 || $latitude === null || $longitude === null || $selfiePhoto === "") {
    sendResponse([
        "result" => "error",
        "message" => "trip_id, latitude, longitude, dan selfie_photo wajib diisi."
    ]);
}

// Validasi status trip harus departed (atau active pada rentang tanggalnya)
$stmtTrip = $conn->prepare("SELECT STATUS, departure_date, return_date FROM trips WHERE id = ?");
$stmtTrip->bind_param("i", $tripId);
$stmtTrip->execute();
$resTrip = $stmtTrip->get_result();

if ($resTrip->num_rows === 0) {
    $stmtTrip->close();
    sendResponse(["result" => "error", "message" => "Trip tidak ditemukan."]);
}
$trip = $resTrip->fetch_assoc();
$stmtTrip->close();

$today = date("Y-m-d");
$isLiveDate = ($today >= $trip['departure_date'] && $today <= $trip['return_date']);

if ($trip['STATUS'] !== 'departed' && !($trip['STATUS'] === 'active' && $isLiveDate)) {
    sendResponse([
        "result" => "error",
        "message" => "Check-in GPS hanya dapat dilakukan saat trip berstatus Berangkat (departed) atau Live Trip pada tanggalnya."
    ]);
}

$lat = (float)$latitude;
$lng = (float)$longitude;

$sql = "INSERT INTO trip_checkins (trip_id, latitude, longitude, location_name, selfie_photo, notes)
        VALUES (?, ?, ?, ?, ?, ?)";
$stmt = $conn->prepare($sql);
$stmt->bind_param("iddsss", $tripId, $lat, $lng, $locationName, $selfiePhoto, $notes);

if ($stmt->execute()) {
    sendResponse([
        "result" => "success",
        "id" => $conn->insert_id,
        "message" => "Check-in lokasi berhasil disimpan."
    ]);
} else {
    sendResponse(["result" => "fail", "Error" => $conn->error]);
}

$stmt->close();
$conn->close();
?>
