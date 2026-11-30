<?php
require_once "config.php";

$tripId = (int)($_POST['trip_id'] ?? $_GET['trip_id'] ?? 0);
if ($tripId <= 0) {
    sendResponse(["result" => "error", "message" => "trip_id tidak valid."]);
}

$sql = "SELECT tc.id, tc.trip_id, tc.latitude, tc.longitude, tc.location_name,
               tc.selfie_photo, tc.notes, tc.checked_in_at,
               t.trip_name, t.destination, t.STATUS AS trip_status, u.NAME AS jastiper_name
        FROM trip_checkins tc
        INNER JOIN trips t ON t.id = tc.trip_id
        INNER JOIN users u ON u.id = t.jastiper_id
        WHERE tc.trip_id = ?
        ORDER BY tc.checked_in_at DESC";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $tripId);
$stmt->execute();
$result = $stmt->get_result();

$data = [];
while ($r = $result->fetch_assoc()) {
    $r['id']        = (int)$r['id'];
    $r['trip_id']   = (int)$r['trip_id'];
    $r['latitude']  = (float)$r['latitude'];
    $r['longitude'] = (float)$r['longitude'];
    $data[] = $r;
}

sendResponse(["result" => "success", "data" => $data]);
$stmt->close();
$conn->close();
?>
