<?php
require_once "config.php";

$userId = (int)($_POST['user_id'] ?? $_GET['user_id'] ?? 0);
if ($userId <= 0) {
    sendResponse(["result" => "error", "message" => "user_id tidak valid."]);
}

$stmtWal = $conn->prepare("SELECT id, balance FROM wallets WHERE user_id = ?");
$stmtWal->bind_param("i", $userId);
$stmtWal->execute();
$resWal = $stmtWal->get_result();

if ($resWal->num_rows === 0) {
    $stmtWal->close();
    sendResponse(["result" => "success", "balance" => 0, "transactions" => []]);
}

$wallet = $resWal->fetch_assoc();
$stmtWal->close();

$stmtTx = $conn->prepare("SELECT id, wallet_id, order_id, transaction_type, direction, amount, STATUS AS status, description, created_at
                          FROM wallet_transactions
                          WHERE wallet_id = ?
                          ORDER BY created_at DESC");
$stmtTx->bind_param("i", $wallet['id']);
$stmtTx->execute();
$resTx = $stmtTx->get_result();

$transactions = [];
while ($r = $resTx->fetch_assoc()) {
    $r['id']        = (int)$r['id'];
    $r['wallet_id'] = (int)$r['wallet_id'];
    $r['order_id']  = $r['order_id'] !== null ? (int)$r['order_id'] : null;
    $r['amount']    = (float)$r['amount'];
    $transactions[] = $r;
}
$stmtTx->close();

sendResponse([
    "result" => "success",
    "balance" => (float)$wallet['balance'],
    "transactions" => $transactions
]);
$conn->close();
?>
