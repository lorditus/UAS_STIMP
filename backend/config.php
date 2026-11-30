<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$host = "localhost";
$user = "react_160423098";
$pass = "ubaya";
$db   = "react_160423098";

$conn = new mysqli($host, $user, $pass, $db);
if ($conn->connect_error) {
    echo json_encode([
        "result" => "error",
        "message" => "Unable to connect to database: " . $conn->connect_error
    ]);
    exit();
}

$conn->set_charset("utf8mb4");

function sendResponse($arr) {
    echo json_encode($arr);
    exit();
}
?>
