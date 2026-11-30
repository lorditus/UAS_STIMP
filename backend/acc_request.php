<?php
require_once "config.php";

$requestId     = (int)($_POST['request_id'] ?? $_POST['id'] ?? 0);
$action        = trim($_POST['action'] ?? "approved"); // 'approved' atau 'rejected'
$approvedQty   = (int)($_POST['approved_qty'] ?? $_POST['stock'] ?? 0);
$approvedPrice = (float)($_POST['approved_price'] ?? $_POST['price'] ?? 0);
$responseNote  = trim($_POST['response'] ?? "");
$categoryIds   = $_POST['category_ids'] ?? "";

if ($requestId <= 0) {
    sendResponse(["result" => "error", "message" => "request_id tidak valid."]);
}

if (!in_array($action, ['approved', 'rejected'])) {
    sendResponse(["result" => "error", "message" => "action harus 'approved' atau 'rejected'."]);
}

// Ambil detail request
$stmtReq = $conn->prepare("SELECT * FROM product_requests WHERE id = ?");
$stmtReq->bind_param("i", $requestId);
$stmtReq->execute();
$resReq = $stmtReq->get_result();

if ($resReq->num_rows === 0) {
    $stmtReq->close();
    sendResponse(["result" => "error", "message" => "Request tidak ditemukan."]);
}

$req = $resReq->fetch_assoc();
$stmtReq->close();

if ($req['STATUS'] !== 'pending') {
    sendResponse(["result" => "error", "message" => "Request ini sudah diproses sebelumnya."]);
}

if ($action === 'rejected') {
    $stmtUpd = $conn->prepare("UPDATE product_requests SET STATUS = 'rejected', response = ? WHERE id = ?");
    $stmtUpd->bind_param("si", $responseNote, $requestId);
    if ($stmtUpd->execute()) {
        sendResponse(["result" => "success", "message" => "Request ditolak."]);
    } else {
        sendResponse(["result" => "fail", "Error" => $conn->error]);
    }
    $stmtUpd->close();
    $conn->close();
    exit();
}

// Jika approved: wajib ada kuantitas stok & harga agar bisa otomatis tayang di katalog
if ($approvedQty <= 0 || $approvedPrice <= 0) {
    sendResponse(["result" => "error", "message" => "Untuk menyetujui request, approved_qty (stok) dan approved_price harus lebih dari 0."]);
}

$conn->begin_transaction();
try {
    // 1. Insert ke tabel products agar otomatis tayang di katalog
    $stmtProd = $conn->prepare("INSERT INTO products (trip_id, product_name, description, price, stock, image, is_active)
                                VALUES (?, ?, ?, ?, ?, ?, 1)");
    $stmtProd->bind_param(
        "issdis",
        $req['trip_id'],
        $req['product_name'],
        $req['description'],
        $approvedPrice,
        $approvedQty,
        $req['image']
    );
    $stmtProd->execute();
    $productId = $conn->insert_id;
    $stmtProd->close();

    // 2. Kaitkan kategori jika dikirim
    $catList = [];
    if (is_array($categoryIds)) {
        $catList = $categoryIds;
    } elseif (is_string($categoryIds) && trim($categoryIds) !== "") {
        $decoded = json_decode($categoryIds, true);
        $catList = is_array($decoded) ? $decoded : explode(",", $categoryIds);
    }
    if (!empty($catList)) {
        $stmtCat = $conn->prepare("INSERT IGNORE INTO product_categories (product_id, category_id) VALUES (?, ?)");
        foreach ($catList as $cid) {
            $cidInt = (int)trim((string)$cid);
            if ($cidInt > 0) {
                $stmtCat->bind_param("ii", $productId, $cidInt);
                $stmtCat->execute();
            }
        }
        $stmtCat->close();
    }

    // 3. Update status request menjadi approved & simpan product_id
    $stmtUpd = $conn->prepare("UPDATE product_requests
                               SET STATUS = 'approved', approved_qty = ?, approved_price = ?, product_id = ?, response = ?
                               WHERE id = ?");
    $stmtUpd->bind_param("idisi", $approvedQty, $approvedPrice, $productId, $responseNote, $requestId);
    $stmtUpd->execute();
    $stmtUpd->close();

    $conn->commit();
    sendResponse([
        "result" => "success",
        "message" => "Request disetujui dan barang otomatis tayang di katalog.",
        "product_id" => $productId
    ]);
} catch (Exception $e) {
    $conn->rollback();
    sendResponse(["result" => "fail", "Error" => $e->getMessage()]);
}

$conn->close();
?>
