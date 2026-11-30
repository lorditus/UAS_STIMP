<?php
require_once "config.php";

$userId = (int)($_POST['user_id'] ?? 0);
$amount = (float)($_POST['amount'] ?? 0);

if ($userId <= 0 || $amount <= 0) {
    sendResponse(["result" => "error", "message" => "user_id dan nominal topup (> 0) wajib diisi."]);
}

$conn->begin_transaction();
try {
    $stmtWal = $conn->prepare("SELECT id, balance FROM wallets WHERE user_id = ? FOR UPDATE");
    $stmtWal->bind_param("i", $userId);
    $stmtWal->execute();
    $resWal = $stmtWal->get_result();

    if ($resWal->num_rows > 0) {
        $wallet = $resWal->fetch_assoc();
        $walletId = (int)$wallet['id'];
        $newBalance = (float)$wallet['balance'] + $amount;
        $stmtWal->close();

        $stmtUpd = $conn->prepare("UPDATE wallets SET balance = ? WHERE id = ?");
        $stmtUpd->bind_param("di", $newBalance, $walletId);
        $stmtUpd->execute();
        $stmtUpd->close();
    } else {
        $stmtWal->close();
        $newBalance = $amount;
        $stmtIns = $conn->prepare("INSERT INTO wallets (user_id, balance) VALUES (?, ?)");
        $stmtIns->bind_param("id", $userId, $newBalance);
        $stmtIns->execute();
        $walletId = $conn->insert_id;
        $stmtIns->close();
    }

    $desc = "Topup saldo sebesar Rp " . number_format($amount, 0, ',', '.');
    $stmtWt = $conn->prepare("INSERT INTO wallet_transactions (wallet_id, order_id, transaction_type, direction, amount, STATUS, description)
                              VALUES (?, NULL, 'topup', 'in', ?, 'completed', ?)");
    $stmtWt->bind_param("ids", $walletId, $amount, $desc);
    $stmtWt->execute();
    $stmtWt->close();

    $conn->commit();
    sendResponse([
        "result" => "success",
        "message" => "Topup saldo berhasil.",
        "balance" => $newBalance
    ]);
} catch (Exception $e) {
    $conn->rollback();
    sendResponse(["result" => "error", "message" => $e->getMessage()]);
}

$conn->close();
?>
