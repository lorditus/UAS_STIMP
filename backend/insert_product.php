<?php
require_once "config.php";

$tripId      = (int)($_POST['trip_id'] ?? 0);
$productName = trim($_POST['product_name'] ?? "");
$description = trim($_POST['description'] ?? "");
$price       = (float)($_POST['price'] ?? 0);
$stock       = (int)($_POST['stock'] ?? 0);
$image       = trim($_POST['image'] ?? "");
$categoryIds = $_POST['category_ids'] ?? ""; // Bisa JSON array "[1,2]" atau string "1,2"

if ($tripId <= 0 || $productName === "" || $price <= 0) {
    sendResponse(["result" => "error", "message" => "trip_id, product_name, dan price wajib diisi."]);
}

$conn->begin_transaction();
try {
    $sql = "INSERT INTO products (trip_id, product_name, description, price, stock, image, is_active)
            VALUES (?, ?, ?, ?, ?, ?, 1)";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("issdis", $tripId, $productName, $description, $price, $stock, $image);
    $stmt->execute();
    $productId = $conn->insert_id;
    $stmt->close();

    // Opsional: langsung kaitkan kategori jika dikirim
    $catList = [];
    if (is_array($categoryIds)) {
        $catList = $categoryIds;
    } elseif (is_string($categoryIds) && trim($categoryIds) !== "") {
        $decoded = json_decode($categoryIds, true);
        if (is_array($decoded)) {
            $catList = $decoded;
        } else {
            $catList = explode(",", $categoryIds);
        }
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

    $conn->commit();
    sendResponse([
        "result" => "success",
        "id" => $productId,
        "message" => "Barang berhasil ditambahkan."
    ]);
} catch (Exception $e) {
    $conn->rollback();
    sendResponse(["result" => "fail", "Error" => $e->getMessage()]);
}

$conn->close();
?>
