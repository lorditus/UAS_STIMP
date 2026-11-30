<?php
require_once "config.php";

$cari       = trim($_POST['cari'] ?? $_GET['cari'] ?? "");
$categoryId = (int)($_POST['category_id'] ?? $_GET['category_id'] ?? 0);
$tripId     = (int)($_POST['trip_id'] ?? $_GET['trip_id'] ?? 0);
$userId     = (int)($_POST['user_id'] ?? $_GET['user_id'] ?? 0);

$where  = ["p.is_active = 1", "t.STATUS IN ('active', 'departed')"];
$params = [];
$types  = "";

if ($cari !== "") {
    $like = "%" . $cari . "%";
    $where[] = "(p.product_name LIKE ? OR t.trip_name LIKE ? OR t.destination LIKE ? OR EXISTS (
        SELECT 1 FROM product_categories pc2
        INNER JOIN categories c2 ON c2.id = pc2.category_id
        WHERE pc2.product_id = p.id AND c2.category_name LIKE ?
    ))";
    $params[] = $like;
    $params[] = $like;
    $params[] = $like;
    $params[] = $like;
    $types   .= "ssss";
}

if ($categoryId > 0) {
    $where[] = "EXISTS (
        SELECT 1 FROM product_categories pc3
        WHERE pc3.product_id = p.id AND pc3.category_id = ?
    )";
    $params[] = $categoryId;
    $types   .= "i";
}

if ($tripId > 0) {
    $where[] = "p.trip_id = ?";
    $params[] = $tripId;
    $types   .= "i";
}

$sql = "SELECT p.id, p.trip_id, p.product_name, p.description, p.price, p.stock, p.image, p.is_active,
               t.trip_name, t.destination, t.departure_date, t.return_date, t.STATUS AS trip_status,
               t.jastiper_id, u.NAME AS jastiper_name
        FROM products p
        INNER JOIN trips t ON t.id = p.trip_id
        INNER JOIN users u ON u.id = t.jastiper_id
        WHERE " . implode(" AND ", $where) . "
        ORDER BY p.created_at DESC";

$stmt = $conn->prepare($sql);
if (!empty($params)) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$result = $stmt->get_result();

// Siapkan query nested categories
$stmtCat = $conn->prepare("SELECT c.id, c.category_name
                           FROM categories c
                           INNER JOIN product_categories pc ON pc.category_id = c.id
                           WHERE pc.product_id = ?");

// Siapkan query favorite jika user_id dikirim
$stmtFav = null;
if ($userId > 0) {
    $stmtFav = $conn->prepare("SELECT id FROM favorites WHERE user_id = ? AND product_id = ?");
}

$data = [];
while ($r = $result->fetch_assoc()) {
    $pid = (int)$r['id'];
    $r['id']          = $pid;
    $r['trip_id']     = (int)$r['trip_id'];
    $r['jastiper_id'] = (int)$r['jastiper_id'];
    $r['price']       = (float)$r['price'];
    $r['stock']       = (int)$r['stock'];
    $r['is_active']   = (int)$r['is_active'];

    // Ambil multi-kategori (Nested JSON)
    $stmtCat->bind_param("i", $pid);
    $stmtCat->execute();
    $resCat = $stmtCat->get_result();
    $cats = [];
    while ($c = $resCat->fetch_assoc()) {
        $c['id'] = (int)$c['id'];
        $cats[] = $c;
    }
    $r['categories'] = $cats;

    // Cek status favorit
    $isFav = false;
    if ($stmtFav !== null) {
        $stmtFav->bind_param("ii", $userId, $pid);
        $stmtFav->execute();
        $isFav = $stmtFav->get_result()->num_rows > 0;
    }
    $r['is_favorite'] = $isFav;

    $data[] = $r;
}

$stmtCat->close();
if ($stmtFav !== null) $stmtFav->close();
$stmt->close();

sendResponse(["result" => "success", "data" => $data]);
$conn->close();
?>
