<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$id = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($_POST['id'] ?? $_POST['user_id'] ?? $_POST['trip_id'] ?? 'general'));
if ($id === '') {
    $id = 'general';
}

$directory = "images/" . $id;
if (!is_dir($directory)) {
    if (!mkdir($directory, 0777, true)) {
        echo json_encode([
            "result" => "error",
            "message" => "Failed to create directory."
        ]);
        exit();
    }
}

$timestamp = time() . "_" . mt_rand(100, 999);
$filename  = $timestamp . ".png";
$filePath  = $directory . "/" . $filename;

// Mode 1: Base64 String via POST (sesuai spesifikasi JasTipGo)
if (isset($_POST['image']) && trim($_POST['image']) !== '') {
    $base64 = $_POST['image'];
    // Hapus prefix data URI jika ada (misal: data:image/png;base64,...)
    if (strpos($base64, ',') !== false) {
        $parts = explode(',', $base64, 2);
        $base64 = $parts[1];
    }
    $base64 = str_replace(' ', '+', $base64);
    $binaryData = base64_decode($base64, true);

    if ($binaryData === false) {
        echo json_encode([
            "result" => "error",
            "message" => "Invalid base64 image data."
        ]);
        exit();
    }

    if (file_put_contents($filePath, $binaryData) === false) {
        echo json_encode([
            "result" => "error",
            "message" => "Failed to save base64 image."
        ]);
        exit();
    }

    echo json_encode([
        "result" => "success",
        "message" => "File successfully uploaded.",
        "file_path" => $filePath
    ]);
    exit();
}

// Mode 2: Fallback Multipart FormData ($_FILES['image'])
if (isset($_FILES['image']) && $_FILES['image']['error'] === UPLOAD_ERR_OK) {
    if (!move_uploaded_file($_FILES['image']['tmp_name'], $filePath)) {
        echo json_encode([
            "result" => "error",
            "message" => "Failed to move uploaded file."
        ]);
        exit();
    }

    echo json_encode([
        "result" => "success",
        "message" => "File successfully uploaded.",
        "file_path" => $filePath
    ]);
    exit();
}

echo json_encode([
    "result" => "error",
    "message" => "No image data received. Send base64 string in POST 'image' or file in 'image'."
]);
?>
