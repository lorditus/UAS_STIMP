<?php
require_once "config.php";

$tripId = (int)($_POST['trip_id'] ?? $_POST['id'] ?? $_GET['trip_id'] ?? 0);
if ($tripId <= 0) {
    sendResponse(["result" => "error", "message" => "trip_id tidak valid."]);
}

$sql = "SELECT t.id, t.jastiper_id, u.NAME AS jastiper_name, u.profile_photo AS jastiper_photo,
               t.trip_name, t.destination, t.departure_date, t.return_date, t.description,
               t.STATUS AS status, t.created_at, t.updated_at
        FROM trips t
        INNER JOIN users u ON u.id = t.jastiper_id
        WHERE t.id = ?";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $tripId);
$stmt->execute();
$result = $stmt->get_result();

if ($result->num_rows === 0) {
    $stmt->close();
    sendResponse(["result" => "error", "message" => "Trip tidak ditemukan."]);
}

$trip = $result->fetch_assoc();
$stmt->close();
$trip['id']          = (int)$trip['id'];
$trip['jastiper_id'] = (int)$trip['jastiper_id'];

// Ambil daftar produk di trip ini beserta kategorinya
$stmtProd = $conn->prepare("SELECT id, trip_id, product_name, description, price, stock, image, is_active
                            FROM products WHERE trip_id = ? ORDER BY id DESC");
$stmtProd->bind_param("i", $tripId);
$stmtProd->execute();
$resProd = $stmtProd->get_result();

$stmtCat = $conn->prepare("SELECT c.id, c.category_name
                           FROM categories c
                           INNER JOIN product_categories pc ON pc.category_id = c.id
                           WHERE pc.product_id = ?");

$products = [];
while ($p = $resProd->fetch_assoc()) {
    $pid = (int)$p['id'];
    $p['id']        = $pid;
    $p['trip_id']   = (int)$p['trip_id'];
    $p['price']     = (float)$p['price'];
    $p['stock']     = (int)$p['stock'];
    $p['is_active'] = (int)$p['is_active'];

    $stmtCat->bind_param("i", $pid);
    $stmtCat->execute();
    $resCat = $stmtCat->get_result();
    $cats = [];
    while ($c = $resCat->fetch_assoc()) {
        $c['id'] = (int)$c['id'];
        $cats[] = $c;
    }
    $p['categories'] = $cats;
    $products[] = $p;
}
$stmtCat->close();
$stmtProd->close();
$trip['products'] = $products;

// Ambil riwayat check-in GPS
$stmtCheck = $conn->prepare("SELECT id, trip_id, latitude, longitude, location_name, selfie_photo, notes, checked_in_at
                             FROM trip_checkins WHERE trip_id = ? ORDER BY checked_in_at DESC");
$stmtCheck->bind_param("i", $tripId);
$stmtCheck->execute();
$resCheck = $stmtCheck->get_result();
$checkins = [];
while ($ck = $resCheck->fetch_assoc()) {
    $ck['id']        = (int)$ck['id'];
    $ck['trip_id']   = (int)$ck['trip_id'];
    $ck['latitude']  = (float)$ck['latitude'];
    $ck['longitude'] = (float)$ck['longitude'];
    $checkins[] = $ck;
}
$stmtCheck->close();
$trip['checkins'] = $checkins;

sendResponse(["result" => "success", "data" => $trip]);
$conn->close();
?>
