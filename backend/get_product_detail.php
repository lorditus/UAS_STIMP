<?php
require_once "config.php";

$productId = (int)($_POST['id'] ?? $_POST['product_id'] ?? $_GET['id'] ?? 0);
$userId    = (int)($_POST['user_id'] ?? $_GET['user_id'] ?? 0);

if ($productId <= 0) {
    sendResponse(["result" => "error", "message" => "product_id tidak valid."]);
}

$sql = "SELECT p.id, p.trip_id, p.product_name, p.description, p.price, p.stock, p.image, p.is_active,
               t.trip_name, t.destination, t.departure_date, t.return_date, t.STATUS AS trip_status,
               t.jastiper_id, u.NAME AS jastiper_name, u.profile_photo AS jastiper_photo,
               COALESCE((SELECT AVG(rating) FROM reviews WHERE reviewed_user_id = t.jastiper_id), 0) AS jastiper_rating
        FROM products p
        INNER JOIN trips t ON t.id = p.trip_id
        INNER JOIN users u ON u.id = t.jastiper_id
        WHERE p.id = ?";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $productId);
$stmt->execute();
$result = $stmt->get_result();

if ($result->num_rows > 0) {
    $r = $result->fetch_assoc();
    $stmt->close();

    $r['id']              = (int)$r['id'];
    $r['trip_id']         = (int)$r['trip_id'];
    $r['jastiper_id']     = (int)$r['jastiper_id'];
    $r['price']           = (float)$r['price'];
    $r['stock']           = (int)$r['stock'];
    $r['is_active']       = (int)$r['is_active'];
    $r['jastiper_rating'] = round((float)$r['jastiper_rating'], 2);

    // Nested categories
    $stmtCat = $conn->prepare("SELECT c.id, c.category_name
                               FROM categories c
                               INNER JOIN product_categories pc ON pc.category_id = c.id
                               WHERE pc.product_id = ?");
    $stmtCat->bind_param("i", $productId);
    $stmtCat->execute();
    $resCat = $stmtCat->get_result();
    $cats = [];
    while ($c = $resCat->fetch_assoc()) {
        $c['id'] = (int)$c['id'];
        $cats[] = $c;
    }
    $stmtCat->close();
    $r['categories'] = $cats;

    // Favorite check
    $isFav = false;
    if ($userId > 0) {
        $stmtFav = $conn->prepare("SELECT id FROM favorites WHERE user_id = ? AND product_id = ?");
        $stmtFav->bind_param("ii", $userId, $productId);
        $stmtFav->execute();
        $isFav = $stmtFav->get_result()->num_rows > 0;
        $stmtFav->close();
    }
    $r['is_favorite'] = $isFav;

    sendResponse(["result" => "success", "data" => $r]);
} else {
    $stmt->close();
    sendResponse(["result" => "error", "message" => "Produk tidak ditemukan."]);
}

$conn->close();
?>
