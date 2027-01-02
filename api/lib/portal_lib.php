<?php
// Portal helpers. No secrets are hardcoded. portal.php is the only entry point.

declare(strict_types=1);

require_once __DIR__ . '/portal_accounts.php';
require_once __DIR__ . '/portal_contracts.php';

const PORTAL_STRIPE_VERSION = '2024-11-20.acacia';
const PORTAL_COOKIE = '__Host-portal';
const PORTAL_LINK_TTL = 600;
const PORTAL_COOKIE_TTL = 28800;
const PORTAL_MAX_CENTS = 25000000;

function portal_main(string $apiDir): never
{
    $config = portal_config($apiDir);
    if ($config === null) {
        portal_json(503, ['error' => portal_config_error()]);
    }

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $action = $_GET['action'] ?? '';
    if (!is_string($action) || !preg_match('/^[a-z-]{1,32}$/', $action)) {
        portal_json(404, ['error' => 'Not found']);
    }

    if ($method === 'POST' && !portal_origin_ok($config['base'])) {
        portal_json(403, ['error' => 'Forbidden']);
    }

    switch ($action) {
        case 'request-link':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_request_link($config);
        case 'redeem':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_redeem($config);
        case 'logout':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_cookie('', time() - 3600);
            portal_json(200, ['ok' => true]);
        case 'session':
            if ($method !== 'GET') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            $actor = portal_actor($config);
            if ($actor === null) {
                portal_json(200, ['authenticated' => false]);
            }
            portal_json(200, [
                'authenticated' => true,
                'email' => $actor['email'],
                'role' => $actor['role'],
            ]);
        case 'invoices':
            if ($method !== 'GET') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            $actor = portal_require_actor($config);
            portal_list_invoices($config, $actor);
        case 'contract':
            $actor = portal_require_actor($config);
            if ($method === 'GET') {
                if (isset($_GET['id'])) {
                    portal_get_contract($config, $actor);
                }
                portal_contract($config, $actor);
            }
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_create_contract($config);
        case 'contracts':
            if ($method !== 'GET') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            $actor = portal_require_actor($config);
            portal_list_contracts($config, $actor);
        case 'templates':
            if ($method !== 'GET') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_list_templates($config);
        case 'contract-update':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_update_contract($config);
        case 'contract-on':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_ready_contract($config);
        case 'contract-accept':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            $actor = portal_require_actor($config);
            portal_accept_contract($config, $actor);
        case 'contract-off':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_terminate_contract($config);
        case 'invoice':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            $actor = portal_require_actor($config);
            if ($actor['role'] !== 'admin') {
                portal_json(403, ['error' => 'Forbidden']);
            }
            portal_create_invoice($config);
        case 'invoice-lines':
            if ($method !== 'GET') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_invoice_lines($config);
        case 'usage':
            if ($method !== 'GET') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            $actor = portal_require_actor($config);
            if ($actor['role'] !== 'admin') {
                portal_json(403, ['error' => 'Forbidden']);
            }
            portal_usage($config);
        case 'accounts':
            if ($method !== 'GET') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_list_accounts($config);
        case 'account':
            if ($method === 'GET') {
                portal_get_account($config);
            }
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_create_account($config);
        case 'account-update':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_update_account($config);
        case 'account-off':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_set_account_status($config, 'inactive');
        case 'account-on':
            if ($method !== 'POST') {
                portal_json(405, ['error' => 'Method not allowed']);
            }
            portal_set_account_status($config, 'active');
        default:
            portal_json(404, ['error' => 'Not found']);
    }
}

function portal_request_link(array $config): never
{
    $body = portal_body();
    $email = portal_email($body['email'] ?? null);
    if ($email === null) {
        portal_json(400, ['error' => 'Invalid email address']);
    }
    $trap = $body['company_url'] ?? '';
    if (!is_string($trap)) {
        portal_json(400, ['error' => 'Invalid request body']);
    }
    if (trim($trap) !== '') {
        portal_json(200, ['ok' => true]);
    }
    if (!portal_allow($config['state'], 'email:' . $email, 3, 600) || !portal_allow($config['state'], 'ip:' . portal_ip(), 20, 600)) {
        portal_json(429, ['error' => 'Please wait a few minutes and try again.']);
    }

    $isAdmin = $email === $config['admin'];
    $known = $isAdmin || portal_active_account_for_email($config, $email) !== null;
    if ($known) {
        $token = portal_login_token($email, $config['hmac']);
        $link = $config['base'] . '/portal#t=' . rawurlencode($token);
        if (!portal_resend($config, $email, $link)) {
            error_log('portal.php: sign-in email was not accepted');
        }
    }
    portal_json(200, ['ok' => true]);
}

function portal_redeem(array $config): never
{
    $body = portal_body();
    $token = $body['token'] ?? '';
    if (!is_string($token) || strlen($token) < 20 || strlen($token) > 4096) {
        portal_json(400, ['error' => 'This sign-in link is no longer valid.']);
    }
    if (!portal_allow($config['state'], 'redeem:' . portal_ip(), 30, 600)) {
        portal_json(429, ['error' => 'Please wait a few minutes and try again.']);
    }
    $claims = portal_login_open($token, $config['hmac']);
    if ($claims === null) {
        portal_json(400, ['error' => 'This sign-in link is no longer valid.']);
    }
    $email = $claims['e'];
    if ($email !== $config['admin'] && portal_active_account_for_email($config, $email) === null) {
        portal_json(400, ['error' => 'This sign-in link is no longer valid.']);
    }
    $spent = portal_spend($config['state'], $claims['jti'], $claims['exp']);
    if ($spent !== 'ok') {
        portal_json($spent === 'error' ? 503 : 400, [
            'error' => $spent === 'error'
                ? 'The client portal is not available right now.'
                : 'This sign-in link is no longer valid.',
        ]);
    }
    portal_prune_spent($config['state']);

    $sealed = portal_seal(['e' => $email, 'exp' => time() + PORTAL_COOKIE_TTL], $config['box']);
    portal_cookie($sealed, time() + PORTAL_COOKIE_TTL);
    portal_json(200, [
        'ok' => true,
        'role' => $email === $config['admin'] ? 'admin' : 'client',
    ]);
}

function portal_list_invoices(array $config, array $actor): never
{
    if ($actor['role'] === 'admin') {
        $activeCustomers = [];
        foreach (portal_accounts_rows($config, 'active') as $account) {
            $activeCustomers[$account['stripe_customer_id']] = $account['company_name'];
        }
        $data = portal_stripe($config, 'GET', '/v1/invoices?limit=100&expand[]=data.lines&expand[]=data.customer');
        if ($data === null) {
            portal_json(502, ['error' => 'Invoices are unavailable right now.']);
        }
        $views = [];
        foreach ($data['data'] ?? [] as $invoice) {
            if (!is_array($invoice)) {
                continue;
            }
            $customerId = portal_customer_id($invoice['customer'] ?? null);
            if ($customerId === null || !isset($activeCustomers[$customerId])) {
                continue;
            }
            $view = portal_invoice_view($invoice, $config['contracts'], $customerId, $activeCustomers[$customerId]);
            if ($view !== null) {
                $views[] = $view;
            }
        }
        $truncated = !empty($data['has_more']);
    } else {
        $account = portal_active_account_for_email($config, $actor['email']);
        if ($account === null) {
            portal_json(401, ['error' => 'Sign in required']);
        }
        $data = portal_stripe(
            $config,
            'GET',
            '/v1/invoices?customer=' . rawurlencode($account['stripe_customer_id']) . '&limit=100&expand[]=data.lines',
        );
        if ($data === null) {
            portal_json(502, ['error' => 'Invoices are unavailable right now.']);
        }
        $views = [];
        $truncated = !empty($data['has_more']);
        foreach ($data['data'] ?? [] as $invoice) {
            if (!is_array($invoice) || ($invoice['status'] ?? '') === 'draft') {
                continue;
            }
            $view = portal_invoice_view($invoice, $config['contracts'], $account['stripe_customer_id'], $account['company_name']);
            if ($view !== null) {
                $views[] = $view;
            }
        }
    }

    usort($views, static fn(array $a, array $b): int => $b['created'] <=> $a['created']);
    $body = ['role' => $actor['role'], 'invoices' => $views];
    if ($truncated) {
        $body['truncated'] = true;
    }
    portal_json(200, $body);
}

function portal_get_account(array $config): never
{
    portal_require_admin($config);
    $id = portal_account_id($_GET['id'] ?? null);
    if ($id === null) {
        portal_json(400, ['error' => 'Choose an account.']);
    }
    $account = portal_account_by_id($config, $id);
    if ($account === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    $data = portal_stripe(
        $config,
        'GET',
        '/v1/invoices?customer=' . rawurlencode($account['stripe_customer_id']) . '&limit=5&expand[]=data.lines',
    );
    if ($data === null) {
        portal_json(502, ['error' => 'Invoices are unavailable right now.']);
    }
    $views = [];
    foreach ($data['data'] ?? [] as $invoice) {
        if (!is_array($invoice)) {
            continue;
        }
        $view = portal_invoice_view($invoice, $config['contracts'], $account['stripe_customer_id'], $account['company_name']);
        if ($view !== null) {
            $views[] = $view;
        }
        if (count($views) >= 5) {
            break;
        }
    }
    usort($views, static fn(array $a, array $b): int => $b['created'] <=> $a['created']);
    portal_json(200, [
        'ok' => true,
        'account' => portal_account_view($account),
        'invoices' => $views,
        'contracts' => portal_contracts_for_account($config, $account['id'], true),
    ]);
}

function portal_contract(array $config, array $actor): never
{
    $invoiceId = $_GET['invoice'] ?? '';
    if (!is_string($invoiceId) || !preg_match('/^in_[A-Za-z0-9]+$/', $invoiceId)) {
        portal_json(400, ['error' => 'Not found']);
    }
    $invoice = portal_stripe($config, 'GET', '/v1/invoices/' . $invoiceId);
    if ($invoice === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    $customerId = portal_customer_id($invoice['customer'] ?? null);
    if ($customerId === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    $account = portal_account_by_customer($config, $customerId);
    if ($account === null || $account['status'] !== 'active') {
        portal_json(404, ['error' => 'Not found']);
    }
    if ($actor['role'] !== 'admin' && $account['contact_email'] !== $actor['email']) {
        portal_json(404, ['error' => 'Not found']);
    }
    $file = portal_contract_file($config['contracts'], $customerId);
    if ($file === null) {
        portal_json(404, ['error' => 'No contract on file']);
    }
    $size = filesize($file);
    if ($size === false || $size < 5 || $size > 15 * 1024 * 1024) {
        portal_json(404, ['error' => 'No contract on file']);
    }
    portal_security_headers();
    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="contract.pdf"');
    header('Content-Length: ' . $size);
    readfile($file);
    exit;
}

function portal_invoice_lines(array $config): never
{
    portal_require_admin($config);
    $id = portal_account_id($_GET['account'] ?? null);
    if ($id === null) {
        portal_json(400, ['error' => 'Choose an active account.']);
    }
    $account = portal_account_by_id($config, $id);
    if ($account === null || $account['status'] !== 'active') {
        portal_json(400, ['error' => 'Choose an active account.']);
    }
    $contract = portal_current_contract(portal_contracts_for_account($config, $account['id'], true));
    portal_json(200, [
        'ok' => true,
        'contract_id' => is_array($contract) ? $contract['id'] : null,
        'lines' => is_array($contract) ? portal_contract_invoice_lines($contract) : [],
    ]);
}

function portal_issue_invoice(array $config, string $customerId, array $lines, int $days, string $idempotency, string $memo = ''): array
{
    $invoiceFields = [
        'customer' => $customerId,
        'collection_method' => 'send_invoice',
        'days_until_due' => $days,
        'auto_advance' => 'false',
        'pending_invoice_items_behavior' => 'exclude',
        'metadata' => ['source' => 'jafaulkner-portal'],
    ];
    if ($memo !== '') {
        $invoiceFields['description'] = $memo;
    }
    $invoice = portal_stripe($config, 'POST', '/v1/invoices', $invoiceFields, $idempotency . '-invoice');
    $invoiceId = is_array($invoice) ? ($invoice['id'] ?? '') : '';
    if (!is_string($invoiceId) || !preg_match('/^in_[A-Za-z0-9]+$/', $invoiceId)) {
        return ['ok' => false, 'error' => 'Stripe did not accept the invoice.'];
    }

    foreach ($lines as $index => $line) {
        $item = portal_stripe($config, 'POST', '/v1/invoiceitems', [
            'customer' => $customerId,
            'invoice' => $invoiceId,
            'currency' => 'usd',
            'description' => $line['description'],
            'quantity' => $line['quantity'],
            'unit_amount' => $line['cents'],
        ], $idempotency . '-item-' . $index);
        if ($item === null) {
            return ['ok' => false, 'error' => 'Stripe did not accept the invoice. Check the draft in the Stripe Dashboard before trying again.'];
        }
    }

    $final = portal_stripe($config, 'POST', '/v1/invoices/' . $invoiceId . '/finalize', [], $idempotency . '-finalize');
    if ($final === null) {
        return ['ok' => false, 'error' => 'Stripe did not accept the invoice. Check the draft in the Stripe Dashboard before trying again.'];
    }
    $sent = portal_stripe($config, 'POST', '/v1/invoices/' . $invoiceId . '/send', [], $idempotency . '-send');
    if ($sent === null) {
        return ['ok' => false, 'error' => 'Stripe created the invoice but did not send it. Send it from the Stripe Dashboard.'];
    }
    $number = $sent['number'] ?? $final['number'] ?? null;
    $result = ['ok' => true];
    if (is_string($number) && preg_match('/^[A-Z0-9-]{1,32}$/', $number)) {
        $result['number'] = $number;
    }
    return $result;
}

function portal_create_invoice(array $config): never
{
    $parsed = portal_invoice_input(portal_body());
    if (isset($parsed['error'])) {
        portal_json(400, ['error' => $parsed['error']]);
    }
    $input = $parsed['value'];
    if (function_exists('set_time_limit')) {
        @set_time_limit(60);
    }

    $account = portal_account_by_id($config, $input['account_id']);
    if ($account === null || $account['status'] !== 'active') {
        portal_json(400, ['error' => 'Choose an active account.']);
    }

    $issued = portal_issue_invoice(
        $config,
        $account['stripe_customer_id'],
        $input['lines'],
        $input['days'],
        $input['idempotency'],
        $input['memo'],
    );
    if (($issued['ok'] ?? false) !== true) {
        portal_json(502, ['error' => is_string($issued['error'] ?? null) ? $issued['error'] : 'Stripe did not accept the invoice.']);
    }
    $body = ['ok' => true];
    if (isset($issued['number'])) {
        $body['number'] = $issued['number'];
    }
    portal_json(200, $body);
}

function portal_invoice_input(array $body): array
{
    $accountId = portal_account_id($body['account_id'] ?? null);
    if ($accountId === null) {
        return ['error' => 'Choose an active account.'];
    }
    $memo = portal_memo($body['memo'] ?? '');
    if ($memo === null) {
        return ['error' => 'The note is too long.'];
    }
    $days = $body['days_until_due'] ?? 14;
    if (!is_int($days) || $days < 1 || $days > 90) {
        return ['error' => 'Due date must be between 1 and 90 days.'];
    }
    $key = $body['idempotency_key'] ?? '';
    if (!is_string($key) || !preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $key)) {
        return ['error' => 'Could not send the invoice. Try again.'];
    }
    $lines = $body['lines'] ?? null;
    if (!is_array($lines) || $lines === [] || count($lines) > 20) {
        return ['error' => 'Add between 1 and 20 line items.'];
    }
    $clean = [];
    foreach ($lines as $line) {
        if (!is_array($line)) {
            return ['error' => 'Check the line items and try again.'];
        }
        $description = portal_line($line['description'] ?? null, 200);
        $quantity = $line['quantity'] ?? null;
        $amount = $line['amount'] ?? null;
        if ($description === null || !is_int($quantity) || $quantity < 1 || $quantity > 99 || !is_string($amount)) {
            return ['error' => 'Check the line items and try again.'];
        }
        $cents = portal_cents($amount);
        if ($cents === null || ($cents * $quantity) > PORTAL_MAX_CENTS) {
            return ['error' => 'Enter a line amount between $1.00 and $250,000.00.'];
        }
        $clean[] = [
            'description' => $description,
            'quantity' => $quantity,
            'cents' => $cents,
        ];
    }
    return ['value' => [
        'account_id' => $accountId,
        'memo' => $memo,
        'days' => $days,
        'idempotency' => $key,
        'lines' => $clean,
    ]];
}

function portal_invoice_view(array $invoice, string $contractsDir, ?string $expectedCustomer, ?string $fallbackName): ?array
{
    $id = $invoice['id'] ?? '';
    if (!is_string($id) || !preg_match('/^in_[A-Za-z0-9]+$/', $id)) {
        return null;
    }
    $customerId = portal_customer_id($invoice['customer'] ?? null);
    if ($customerId === null) {
        return null;
    }
    if ($expectedCustomer !== null && !portal_same($expectedCustomer, $customerId)) {
        return null;
    }
    $statuses = ['draft', 'open', 'paid', 'uncollectible', 'void'];
    $status = $invoice['status'] ?? '';
    if (!is_string($status) || !in_array($status, $statuses, true)) {
        $status = 'unknown';
    }
    $currency = $invoice['currency'] ?? 'usd';
    if (!is_string($currency) || !preg_match('/^[a-z]{3}$/', $currency)) {
        $currency = 'usd';
    }
    $number = $invoice['number'] ?? null;
    if (!is_string($number) || !preg_match('/^[A-Z0-9-]{1,32}$/', $number)) {
        $number = null;
    }
    $name = $fallbackName;
    if (is_array($invoice['customer'] ?? null)) {
        $expanded = portal_line($invoice['customer']['name'] ?? '', 120);
        if ($expanded !== null) {
            $name = $expanded;
        }
    }
    $lines = [];
    foreach ($invoice['lines']['data'] ?? [] as $line) {
        if (!is_array($line)) {
            continue;
        }
        $description = portal_line($line['description'] ?? '', 300) ?? 'Line item';
        $quantity = $line['quantity'] ?? 1;
        $amount = $line['amount'] ?? 0;
        $quantityValue = is_int($quantity) ? $quantity : (int) $quantity;
        $amountValue = is_int($amount) ? $amount : (int) $amount;
        $viewLine = [
            'description' => $description,
            'quantity' => $quantityValue,
            'amount' => $amountValue,
        ];
        $unitAmount = portal_line_unit_amount($line, $quantityValue, $amountValue);
        if ($unitAmount !== null) {
            $viewLine['unit_amount'] = $unitAmount;
        }
        $lines[] = $viewLine;
        if (count($lines) >= 20) {
            break;
        }
    }
    $memo = portal_memo(is_string($invoice['description'] ?? null) ? $invoice['description'] : '');
    return [
        'id' => $id,
        'number' => $number,
        'status' => $status,
        'currency' => $currency,
        'total' => is_int($invoice['total'] ?? null) ? $invoice['total'] : (int) ($invoice['total'] ?? 0),
        'amount_due' => is_int($invoice['amount_due'] ?? null) ? $invoice['amount_due'] : (int) ($invoice['amount_due'] ?? 0),
        'due_date' => is_int($invoice['due_date'] ?? null) ? $invoice['due_date'] : null,
        'created' => is_int($invoice['created'] ?? null) ? $invoice['created'] : 0,
        'days_until_due' => portal_invoice_days($invoice),
        'memo' => is_string($memo) ? $memo : '',
        'hosted_url' => portal_stripe_url($invoice['hosted_invoice_url'] ?? null),
        'pdf_url' => portal_stripe_url($invoice['invoice_pdf'] ?? null),
        'customer_name' => $name,
        'lines' => $lines,
        'contract' => portal_contract_file($contractsDir, $customerId) !== null,
        'lines_truncated' => !empty($invoice['lines']['has_more']),
    ];
}

function portal_invoice_days(array $invoice): int
{
    $days = $invoice['days_until_due'] ?? null;
    if (is_int($days) && $days >= 1 && $days <= 90) {
        return $days;
    }
    $due = $invoice['due_date'] ?? null;
    $created = $invoice['created'] ?? null;
    if (is_int($due) && is_int($created) && $due > $created) {
        $computed = (int) round(($due - $created) / 86400);
        if ($computed < 1) {
            return 1;
        }
        if ($computed > 90) {
            return 90;
        }
        return $computed;
    }
    return 14;
}

function portal_line_unit_amount(array $line, int $quantity, int $amount): ?int
{
    $pricing = $line['pricing'] ?? null;
    if (is_array($pricing) && isset($pricing['unit_amount_decimal']) && is_numeric($pricing['unit_amount_decimal'])) {
        return (int) round((float) $pricing['unit_amount_decimal']);
    }
    $price = $line['price'] ?? null;
    if (is_array($price) && is_int($price['unit_amount'] ?? null)) {
        return $price['unit_amount'];
    }
    if ($quantity === 1) {
        return $amount;
    }
    if ($quantity > 1 && $amount % $quantity === 0) {
        return intdiv($amount, $quantity);
    }
    return null;
}

function portal_config(string $apiDir): ?array
{
    if (!extension_loaded('sodium')) {
        error_log('portal.php: the sodium extension is not loaded');
        return null;
    }
    $secretsFile = getenv('CONTACT_SECRETS_FILE');
    if (!is_string($secretsFile) || $secretsFile === '') {
        $secretsFile = $apiDir . '/contact-secrets.php';
    }
    if (!is_file($secretsFile)) {
        error_log('portal.php: secrets file not found');
        return null;
    }
    clearstatcache(true, $secretsFile);
    if (function_exists('opcache_invalidate')) {
        opcache_invalidate($secretsFile, true);
    }
    $secrets = require $secretsFile;
    if (!is_array($secrets)) {
        error_log('portal.php: secrets file must return an array');
        return null;
    }

    $stripe = $secrets['STRIPE_SECRET_KEY'] ?? '';
    // sk_test_ci is not a Stripe key. Tests set PORTAL_CI=1 so the suite can
    // exercise the portal without calling Stripe. A restricted rk_ key never
    // takes this path.
    $fixture = is_string($stripe) && $stripe === 'sk_test_ci' && getenv('PORTAL_CI') === '1';
    if (!$fixture && (!is_string($stripe) || !preg_match('/^rk_(test|live)_[A-Za-z0-9]{8,}$/', $stripe))) {
        error_log('portal.php: STRIPE_SECRET_KEY must be a restricted rk_ key');
        return null;
    }
    $resend = $secrets['RESEND_API_KEY'] ?? '';
    if (!is_string($resend) || !preg_match('/^re_[A-Za-z0-9_\-]{8,}$/', $resend)) {
        error_log('portal.php: RESEND_API_KEY is missing');
        return null;
    }
    $from = portal_from($secrets['PORTAL_FROM_EMAIL'] ?? '');
    if ($from === null) {
        error_log('portal.php: PORTAL_FROM_EMAIL is missing');
        return null;
    }
    $base = $secrets['PORTAL_BASE_URL'] ?? '';
    if (!is_string($base) || !preg_match('#^https://[a-z0-9.-]+(?::\d+)?(?:/[a-z0-9._~/-]+)?$#i', $base) || str_ends_with($base, '/')) {
        error_log('portal.php: PORTAL_BASE_URL must be an https origin without a trailing slash');
        return null;
    }
    $admin = portal_email($secrets['PORTAL_ADMIN_EMAIL'] ?? null);
    if ($admin === null) {
        error_log('portal.php: PORTAL_ADMIN_EMAIL is missing');
        return null;
    }
    $hmac = portal_key($secrets['PORTAL_HMAC_KEY'] ?? '', 32);
    $box = portal_key($secrets['PORTAL_BOX_KEY'] ?? '', 32);
    if ($hmac === null || $box === null) {
        error_log('portal.php: portal keys must be base64 encodings of 32 bytes');
        return null;
    }
    $state = portal_outside_web($secrets['PORTAL_STATE_DIR'] ?? '', $apiDir, true);
    $contracts = portal_outside_web($secrets['PORTAL_CONTRACTS_DIR'] ?? '', $apiDir, false);
    if ($state === null || $contracts === null) {
        error_log('portal.php: state and contract directories must sit outside the site');
        return null;
    }
    if (!portal_prepare_state($state)) {
        error_log('portal.php: state directory is not writable');
        return null;
    }
    $dbSettings = portal_db_settings($secrets);
    if ($dbSettings === null) {
        error_log('portal.php: account database is not configured');
        portal_config_error('The client portal database is not configured.');
        return null;
    }
    $db = portal_db_connect($dbSettings);
    if ($db === null) {
        return null;
    }

    return [
        'stripe' => $stripe,
        'fixture' => $fixture,
        'resend' => $resend,
        'from' => $from,
        'base' => $base,
        'admin' => $admin,
        'hmac' => $hmac,
        'box' => $box,
        'state' => $state,
        'contracts' => $contracts,
        'db' => $db,
    ];
}

function portal_key(mixed $value, int $bytes): ?string
{
    if (!is_string($value) || $value === '') {
        return null;
    }
    $raw = base64_decode($value, true);
    if ($raw === false || strlen($raw) !== $bytes) {
        return null;
    }
    return $raw;
}

function portal_from(mixed $value): ?string
{
    if (!is_string($value) || $value === '' || strlen($value) > 200 || strpbrk($value, "\r\n") !== false) {
        return null;
    }
    if (preg_match('/^([^<>]{1,80}) <([^<>]+)>$/', $value, $matches) === 1) {
        $email = portal_email($matches[2]);
        $name = trim($matches[1]);
        if ($email === null || $name === '') {
            return null;
        }
        return $name . ' <' . $email . '>';
    }
    return portal_email($value);
}

function portal_email(mixed $value): ?string
{
    if (!is_string($value)) {
        return null;
    }
    $value = strtolower(trim($value));
    if ($value === '' || strlen($value) > 254 || strpbrk($value, "\r\n") !== false) {
        return null;
    }
    if (!filter_var($value, FILTER_VALIDATE_EMAIL) || preg_match('/\.[a-z]/', $value) !== 1) {
        return null;
    }
    return $value;
}

function portal_line(mixed $value, int $max): ?string
{
    if (!is_string($value)) {
        return null;
    }
    $value = trim(preg_replace('/\s+/u', ' ', $value) ?? '');
    $value = strip_tags($value);
    if ($value === '' || mb_strlen($value) > $max) {
        return null;
    }
    return $value;
}

function portal_memo(mixed $value): ?string
{
    if ($value === null || $value === '') {
        return '';
    }
    if (!is_string($value)) {
        return null;
    }
    $value = trim(preg_replace('/\s+/u', ' ', $value) ?? '');
    $value = strip_tags($value);
    if (mb_strlen($value) > 500) {
        return null;
    }
    return $value;
}

function portal_cents(string $amount): ?int
{
    if (preg_match('/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/', $amount) !== 1) {
        return null;
    }
    $parts = explode('.', $amount, 2);
    $cents = ((int) $parts[0]) * 100 + (int) str_pad($parts[1] ?? '', 2, '0');
    if ($cents < 100 || $cents > PORTAL_MAX_CENTS) {
        return null;
    }
    return $cents;
}

function portal_outside_web(mixed $configured, string $apiDir, bool $writable): ?string
{
    if (!is_string($configured) || !portal_absolute($configured)) {
        return null;
    }
    $real = realpath($configured);
    if ($real === false || !is_dir($real)) {
        return null;
    }
    if ($writable && !is_writable($real)) {
        return null;
    }
    if (!$writable && !is_readable($real)) {
        return null;
    }
    $real = rtrim($real, DIRECTORY_SEPARATOR);
    $roots = [];
    $api = realpath($apiDir);
    if (is_string($api) && $api !== '') {
        $roots[] = rtrim($api, DIRECTORY_SEPARATOR);
    }
    $doc = $_SERVER['DOCUMENT_ROOT'] ?? '';
    if (is_string($doc) && $doc !== '') {
        $docReal = realpath($doc);
        if (is_string($docReal) && $docReal !== '') {
            $roots[] = rtrim($docReal, DIRECTORY_SEPARATOR);
        }
    }
    foreach ($roots as $root) {
        if ($root === '') {
            continue;
        }
        if ($real === $root || str_starts_with($real . DIRECTORY_SEPARATOR, $root . DIRECTORY_SEPARATOR)) {
            return null;
        }
    }
    return $real;
}

function portal_absolute(string $path): bool
{
    if (str_starts_with($path, '/')) {
        return true;
    }
    return preg_match('/^[A-Za-z]:[\\\\\\/]/', $path) === 1;
}

function portal_prepare_state(string $dir): bool
{
    foreach (['spent', 'rl'] as $name) {
        $path = $dir . DIRECTORY_SEPARATOR . $name;
        if (is_dir($path)) {
            continue;
        }
        if (!mkdir($path, 0700, true) && !is_dir($path)) {
            return false;
        }
    }
    return true;
}

function portal_contract_file(string $dir, string $customerId): ?string
{
    if (preg_match('/^cus_[A-Za-z0-9]+$/', $customerId) !== 1) {
        return null;
    }
    $root = realpath($dir);
    if ($root === false) {
        return null;
    }
    $path = $root . DIRECTORY_SEPARATOR . $customerId . '.pdf';
    if (!is_file($path)) {
        return null;
    }
    $real = realpath($path);
    $prefix = rtrim($root, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
    if ($real === false || !str_starts_with($real, $prefix)) {
        return null;
    }
    return $real;
}

function portal_customer_id(mixed $customer): ?string
{
    $id = is_array($customer) ? ($customer['id'] ?? '') : $customer;
    if (!is_string($id) || preg_match('/^cus_[A-Za-z0-9]+$/', $id) !== 1) {
        return null;
    }
    return $id;
}

function portal_login_token(string $email, string $hmacKey, int $ttl = PORTAL_LINK_TTL, int $now = 0): string
{
    $issued = $now > 0 ? $now : time();
    $body = portal_b64url(json_encode([
        'v' => 1,
        'e' => $email,
        'exp' => $issued + $ttl,
        'jti' => bin2hex(random_bytes(16)),
    ], JSON_THROW_ON_ERROR));
    return $body . '.' . portal_b64url(hash_hmac('sha256', $body, $hmacKey, true));
}

function portal_login_open(string $token, string $hmacKey, int $now = 0): ?array
{
    $parts = explode('.', $token, 3);
    if (count($parts) !== 2) {
        return null;
    }
    $mac = portal_b64url_decode($parts[1]);
    $expect = hash_hmac('sha256', $parts[0], $hmacKey, true);
    if ($mac === null || strlen($mac) !== strlen($expect) || !hash_equals($expect, $mac)) {
        return null;
    }
    $json = portal_b64url_decode($parts[0]);
    if ($json === null) {
        return null;
    }
    try {
        $data = json_decode($json, true, 6, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        return null;
    }
    if (!is_array($data) || ($data['v'] ?? null) !== 1) {
        return null;
    }
    $email = portal_email($data['e'] ?? null);
    $exp = $data['exp'] ?? null;
    $jti = $data['jti'] ?? null;
    $current = $now > 0 ? $now : time();
    if ($email === null || !is_int($exp) || $exp < $current) {
        return null;
    }
    if (!is_string($jti) || preg_match('/^[a-f0-9]{32}$/', $jti) !== 1) {
        return null;
    }
    return ['e' => $email, 'exp' => $exp, 'jti' => $jti];
}

function portal_seal(array $data, string $key): string
{
    $json = json_encode($data, JSON_THROW_ON_ERROR);
    $nonce = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES);
    $cipher = sodium_crypto_secretbox($json, $nonce, $key);
    return portal_b64url($nonce . $cipher);
}

function portal_open_sealed(string $token, string $key, int $now = 0): ?array
{
    if (strlen($token) > 4096) {
        return null;
    }
    $raw = portal_b64url_decode($token);
    $nonceLen = SODIUM_CRYPTO_SECRETBOX_NONCEBYTES;
    if ($raw === null || strlen($raw) < $nonceLen + SODIUM_CRYPTO_SECRETBOX_MACBYTES) {
        return null;
    }
    $json = sodium_crypto_secretbox_open(substr($raw, $nonceLen), substr($raw, 0, $nonceLen), $key);
    if ($json === false) {
        return null;
    }
    try {
        $data = json_decode($json, true, 6, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        return null;
    }
    $email = is_array($data) ? portal_email($data['e'] ?? null) : null;
    $exp = is_array($data) ? ($data['exp'] ?? null) : null;
    $current = $now > 0 ? $now : time();
    if ($email === null || !is_int($exp) || $exp < $current) {
        return null;
    }
    return ['e' => $email, 'exp' => $exp];
}

function portal_b64url(string $raw): string
{
    return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
}

function portal_b64url_decode(string $value): ?string
{
    if ($value === '' || preg_match('/^[A-Za-z0-9_-]+$/', $value) !== 1) {
        return null;
    }
    $pad = strlen($value) % 4;
    if ($pad === 1) {
        return null;
    }
    $b64 = strtr($value, '-_', '+/');
    if ($pad > 0) {
        $b64 .= str_repeat('=', 4 - $pad);
    }
    $raw = base64_decode($b64, true);
    return $raw === false ? null : $raw;
}

function portal_spend(string $dir, string $jti, int $exp): string
{
    if (preg_match('/^[a-f0-9]{32}$/', $jti) !== 1) {
        return 'spent';
    }
    $folder = $dir . DIRECTORY_SEPARATOR . 'spent';
    $folderReal = realpath($folder);
    $root = realpath($dir);
    if ($folderReal === false || $root === false || !str_starts_with($folderReal, rtrim($root, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR)) {
        return 'error';
    }
    $path = $folderReal . DIRECTORY_SEPARATOR . $jti;
    if (is_file($path)) {
        return 'spent';
    }
    $handle = fopen($path, 'x');
    if ($handle === false) {
        return is_file($path) ? 'spent' : 'error';
    }
    fwrite($handle, (string) $exp);
    fclose($handle);
    return 'ok';
}

function portal_prune_spent(string $dir): void
{
    if (random_int(1, 20) !== 1) {
        return;
    }
    $folder = realpath($dir . DIRECTORY_SEPARATOR . 'spent');
    if ($folder === false) {
        return;
    }
    foreach (glob($folder . DIRECTORY_SEPARATOR . '*') ?: [] as $file) {
        $base = basename($file);
        if (preg_match('/^[a-f0-9]{32}$/', $base) !== 1) {
            continue;
        }
        $exp = (int) file_get_contents($file);
        if ($exp > 0 && $exp < time()) {
            unlink($file);
        }
    }
}

function portal_allow(string $dir, string $bucket, int $limit, int $window): bool
{
    $name = hash('sha256', $bucket);
    $folder = realpath($dir . DIRECTORY_SEPARATOR . 'rl');
    if ($folder === false) {
        return false;
    }
    $path = $folder . DIRECTORY_SEPARATOR . $name;
    $handle = fopen($path, 'c+');
    if ($handle === false) {
        return false;
    }
    if (!flock($handle, LOCK_EX)) {
        fclose($handle);
        return false;
    }
    $raw = stream_get_contents($handle);
    $times = json_decode($raw === false || $raw === '' ? '[]' : $raw, true);
    if (!is_array($times)) {
        $times = [];
    }
    $now = time();
    $kept = [];
    foreach ($times as $stamp) {
        if (is_int($stamp) && $stamp > $now - $window) {
            $kept[] = $stamp;
        }
    }
    if (count($kept) >= $limit) {
        flock($handle, LOCK_UN);
        fclose($handle);
        return false;
    }
    $kept[] = $now;
    rewind($handle);
    ftruncate($handle, 0);
    fwrite($handle, json_encode($kept));
    fflush($handle);
    flock($handle, LOCK_UN);
    fclose($handle);
    return true;
}

function portal_actor(array $config): ?array
{
    $raw = $_COOKIE[PORTAL_COOKIE] ?? '';
    if (!is_string($raw) || $raw === '') {
        return null;
    }
    $data = portal_open_sealed($raw, $config['box']);
    if ($data === null) {
        return null;
    }
    if ($data['e'] === $config['admin']) {
        return [
            'email' => $data['e'],
            'role' => 'admin',
        ];
    }
    if (portal_active_account_for_email($config, $data['e']) === null) {
        return null;
    }
    return [
        'email' => $data['e'],
        'role' => 'client',
    ];
}

function portal_require_actor(array $config): array
{
    $actor = portal_actor($config);
    if ($actor === null) {
        portal_json(401, ['error' => 'Sign in required']);
    }
    return $actor;
}

function portal_cookie(string $value, int $expires): void
{
    setcookie(PORTAL_COOKIE, $value, [
        'expires' => $expires,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function portal_customers(array $config, string $email, int $limit): ?array
{
    $data = portal_stripe($config, 'GET', '/v1/customers?email=' . rawurlencode($email) . '&limit=' . $limit);
    if ($data === null) {
        return null;
    }
    $rows = [];
    foreach ($data['data'] ?? [] as $row) {
        if (!is_array($row)) {
            continue;
        }
        $id = portal_customer_id($row['id'] ?? null);
        $rowEmail = portal_email($row['email'] ?? null);
        if ($id === null || $rowEmail === null || $rowEmail !== $email) {
            continue;
        }
        $rows[] = [
            'id' => $id,
            'email' => $rowEmail,
            'name' => is_string($row['name'] ?? null) ? $row['name'] : '',
        ];
    }
    return $rows;
}

function portal_resend(array $config, string $to, string $link): bool
{
    $payload = json_encode([
        'from' => $config['from'],
        'to' => [$to],
        'subject' => 'Client Portal Sign-In',
        'text' => "Please sign in to the client portal using the single-use link below (expires in 10 minutes)\n\n"
            . $link
            . "\n\nIf you did not request this link, it can be safely ignored. Feel free to report unauthorized access attempts to portal@jafaulkner.com\n",
    ], JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    [$status] = portal_exchange($config, 'POST', 'https://api.resend.com/emails', [
        'Authorization: Bearer ' . $config['resend'],
        'Content-Type: application/json',
        'User-Agent: jafaulkner-portal/1.0',
    ], $payload);
    return $status >= 200 && $status < 300;
}

function portal_usage(array $config): never
{
    [$status, $raw] = portal_exchange($config, 'GET', 'https://api.resend.com/usage', [
        'Authorization: Bearer ' . $config['resend'],
        'Accept: application/json',
        'User-Agent: jafaulkner-portal/1.0',
    ], null);
    if ($status < 200 || $status >= 300 || strlen($raw) > 100000) {
        error_log('portal.php: resend usage ' . $status);
        portal_json(502, ['error' => 'Email quota is unavailable right now.']);
    }
    try {
        $data = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        error_log('portal.php: resend usage was not JSON');
        portal_json(502, ['error' => 'Email quota is unavailable right now.']);
    }
    $view = portal_usage_view($data);
    if ($view === null) {
        error_log('portal.php: resend usage was not a quota');
        portal_json(502, ['error' => 'Email quota is unavailable right now.']);
    }
    portal_json(200, ['ok' => true] + $view);
}

function portal_usage_view(mixed $data): ?array
{
    if (!is_array($data)) {
        return null;
    }
    $emails = $data['emails'] ?? null;
    if (!is_array($emails)) {
        return null;
    }
    $daily = portal_usage_period($emails['daily'] ?? null);
    $monthly = portal_usage_period($emails['monthly'] ?? null);
    if ($daily === null || $monthly === null) {
        return null;
    }
    return [
        'daily' => $daily,
        'monthly' => $monthly,
    ];
}

function portal_usage_period(mixed $period): ?array
{
    if (!is_array($period)) {
        return null;
    }
    $used = portal_usage_count($period['used'] ?? null);
    $sent = portal_usage_count($period['sent'] ?? null);
    $received = portal_usage_count($period['received'] ?? null);
    if ($used === null || $sent === null || $received === null) {
        return null;
    }
    $limitRaw = $period['limit'] ?? null;
    $limit = null;
    if ($limitRaw !== null) {
        $limit = portal_usage_count($limitRaw);
        if ($limit === null) {
            return null;
        }
    }
    $resets = $period['resets_at'] ?? null;
    if (!is_string($resets) || preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/', $resets) !== 1) {
        $resets = null;
    }
    return [
        'used' => $used,
        'sent' => $sent,
        'received' => $received,
        'limit' => $limit,
        'remaining' => $limit === null ? null : max(0, $limit - $used),
        'resets_at' => $resets,
    ];
}

function portal_usage_count(mixed $value): ?int
{
    if (!is_int($value) || $value < 0 || $value > 100000000) {
        return null;
    }
    return $value;
}

function portal_stripe(array $config, string $method, string $path, ?array $form = null, ?string $idempotency = null): ?array
{
    $headers = [
        'Authorization: Bearer ' . $config['stripe'],
        'Stripe-Version: ' . PORTAL_STRIPE_VERSION,
        'User-Agent: jafaulkner-portal/1.0',
    ];
    $body = null;
    if ($form !== null) {
        $headers[] = 'Content-Type: application/x-www-form-urlencoded';
        $body = http_build_query($form, '', '&', PHP_QUERY_RFC3986);
    }
    if ($idempotency !== null && preg_match('/^[A-Za-z0-9-]{8,80}$/', $idempotency) === 1) {
        $headers[] = 'Idempotency-Key: ' . $idempotency;
    }
    [$status, $raw] = portal_exchange($config, $method, 'https://api.stripe.com' . $path, $headers, $body);
    $mark = strpos($path, '?');
    $logged = $mark === false ? $path : substr($path, 0, $mark);
    if ($status < 200 || $status >= 300 || strlen($raw) > 2000000) {
        error_log('portal.php: stripe ' . $status . ' ' . $logged);
        return null;
    }
    try {
        $data = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        error_log('portal.php: stripe response was not JSON ' . $logged);
        return null;
    }
    if (!is_array($data)) {
        error_log('portal.php: stripe response was empty ' . $logged);
        return null;
    }
    return $data;
}

function portal_ci_exchange(string $method, string $url, ?string $body): array
{
    $log = getenv('PORTAL_FIXTURE_LOG');
    if (is_string($log) && $log !== '') {
        file_put_contents($log, $method . ' ' . $url . "\n" . ($body ?? '') . "\n---\n", FILE_APPEND | LOCK_EX);
    }
    $parts = parse_url($url);
    $host = strtolower((string) (is_array($parts) ? ($parts['host'] ?? '') : ''));
    $path = (string) (is_array($parts) ? ($parts['path'] ?? '') : '');
    $query = [];
    parse_str((string) (is_array($parts) ? ($parts['query'] ?? '') : ''), $query);
    $email = is_string($query['email'] ?? null) ? $query['email'] : '';
    $customer = is_string($query['customer'] ?? null) ? $query['customer'] : '';

    if ($host === 'api.resend.com' && $path === '/emails' && $method === 'POST') {
        return [200, '{"id":"email_ci"}'];
    }
    if ($host === 'api.resend.com' && $path === '/usage' && $method === 'GET') {
        return [200, json_encode([
            'object' => 'usage',
            'emails' => [
                'daily' => [
                    'used' => 10,
                    'limit' => 100,
                    'sent' => 8,
                    'received' => 2,
                    'resets_at' => '2026-12-12T00:00:00.000Z',
                ],
                'monthly' => [
                    'used' => 100,
                    'limit' => 3000,
                    'sent' => 80,
                    'received' => 20,
                    'resets_at' => '2027-01-01T00:00:00.000Z',
                ],
            ],
            'contacts' => ['used' => 10, 'limit' => 3000],
            'domains' => ['used' => 1, 'limit' => 1],
        ])];
    }
    if ($path === '/v1/customers' && $method === 'GET') {
        if ($email === 'down@example.com') {
            return [500, '{"error":{"type":"api_error"}}'];
        }
        if ($email === 'client@example.com') {
            return [200, json_encode(['data' => [[
                'id' => 'cus_client',
                'email' => 'client@example.com',
                'name' => 'Client Co',
            ]]])];
        }
        if ($email === 'taken@example.com') {
            return [200, json_encode(['data' => [[
                'id' => 'cus_taken',
                'email' => 'taken@example.com',
                'name' => 'Taken Co',
            ]]])];
        }
        return [200, '{"data":[]}'];
    }
    if ($path === '/v1/customers' && $method === 'POST') {
        $createdEmail = 'newclient@example.com';
        $createdName = 'New Client';
        if (is_string($body) && $body !== '') {
            $posted = [];
            parse_str($body, $posted);
            if (is_string($posted['email'] ?? null) && $posted['email'] !== '') {
                $createdEmail = $posted['email'];
            }
            if (is_string($posted['name'] ?? null) && $posted['name'] !== '') {
                $createdName = $posted['name'];
            }
        }
        $createdId = $createdEmail === 'billing@newco.example' ? 'cus_new' : 'cus_' . substr(hash('sha256', $createdEmail), 0, 12);
        return [200, json_encode(['id' => $createdId, 'email' => $createdEmail, 'name' => $createdName])];
    }
    if (preg_match('#^/v1/customers/(cus_[A-Za-z0-9]+)$#', $path, $matches) === 1 && $method === 'GET') {
        $id = $matches[1];
        $rowEmail = $id === 'cus_client' ? 'client@example.com' : 'other@example.com';
        return [200, json_encode(['id' => $id, 'email' => $rowEmail, 'name' => 'Customer'])];
    }
    if (preg_match('#^/v1/customers/(cus_[A-Za-z0-9]+)$#', $path, $matches) === 1 && $method === 'POST') {
        return [200, json_encode(['id' => $matches[1], 'email' => 'updated@example.com', 'name' => 'Updated'])];
    }
    if ($path === '/v1/invoices' && $method === 'GET' && ($query['status'] ?? '') === 'open') {
        $startingAfter = is_string($query['starting_after'] ?? null) ? $query['starting_after'] : '';
        $page = 0;
        if ($startingAfter !== '') {
            if (preg_match('/^in_p([0-9]{2})i099$/', $startingAfter, $matches) !== 1) {
                return [500, '{"error":{"type":"fixture_miss"}}'];
            }
            $page = ((int) $matches[1]) + 1;
        }
        if ($page < 10) {
            $rows = [];
            for ($i = 0; $i < 100; $i++) {
                $rows[] = [
                    'id' => sprintf('in_p%02di%03d', $page, $i),
                    'status' => 'open',
                    'amount_due' => 1000,
                    'customer' => sprintf('cus_fill%02d%03d', $page, $i),
                ];
            }
            return [200, json_encode(['data' => $rows, 'has_more' => true])];
        }
        return [200, json_encode(['data' => [[
            'id' => 'in_123',
            'status' => 'open',
            'amount_due' => 150000,
            'customer' => 'cus_client',
        ]], 'has_more' => false])];
    }
    if ($path === '/v1/invoices' && $method === 'GET') {
        if ($customer === 'cus_other') {
            return [200, '{"data":[],"has_more":false}'];
        }
        return [200, json_encode(['data' => [[
            'id' => 'in_123',
            'number' => 'INV-0001',
            'status' => 'open',
            'currency' => 'usd',
            'amount_due' => 150000,
            'total' => 150000,
            'due_date' => 1800000000,
            'created' => 1790000000,
            'days_until_due' => 14,
            'description' => 'Homepage',
            'hosted_invoice_url' => 'https://invoice.stripe.com/i/acct_ci/test',
            'invoice_pdf' => 'https://pay.stripe.com/invoice/acct_ci/pdf',
            'customer' => [
                'id' => 'cus_client',
                'email' => 'client@example.com',
                'name' => 'Client',
            ],
            'lines' => ['data' => [
                [
                    'description' => 'Homepage refresh',
                    'quantity' => 1,
                    'amount' => 150000,
                ],
                [
                    'description' => 'Even split',
                    'quantity' => 2,
                    'amount' => 6000,
                ],
                [
                    'description' => 'Odd split',
                    'quantity' => 3,
                    'amount' => 10000,
                ],
                [
                    'description' => 'Priced split',
                    'quantity' => 3,
                    'amount' => 9999,
                    'pricing' => ['unit_amount_decimal' => '3333'],
                ],
            ]],
        ]], 'has_more' => false])];
    }
    if ($path === '/v1/invoices' && $method === 'POST') {
        $state = getenv('PORTAL_TEST_STATE');
        if (is_string($state) && $state !== '' && is_file($state . '/ci-invoice-fail')) {
            return [500, '{"error":{"type":"api_error"}}'];
        }
        return [200, '{"id":"in_new","number":null,"status":"draft"}'];
    }
    if (preg_match('#^/v1/invoices/(in_[A-Za-z0-9]+)/(finalize|send)$#', $path) === 1 && $method === 'POST') {
        return [200, '{"id":"in_new","number":"INV-0002","status":"open","hosted_invoice_url":"https://invoice.stripe.com/i/acct_ci/new"}'];
    }
    if ($path === '/v1/invoiceitems' && $method === 'POST') {
        return [200, '{"id":"ii_new"}'];
    }
    if ($path === '/v1/invoices/in_123' && $method === 'GET') {
        return [200, '{"id":"in_123","customer":"cus_client"}'];
    }
    if ($path === '/v1/invoices/in_other' && $method === 'GET') {
        return [200, '{"id":"in_other","customer":"cus_other"}'];
    }
    return [500, '{"error":{"type":"fixture_miss"}}'];
}

function portal_exchange(array $config, string $method, string $url, array $headers, ?string $body): array
{
    if ($config['fixture']) {
        return portal_ci_exchange($method, $url, $body);
    }
    $options = [
        'method' => $method,
        'header' => implode("\r\n", $headers),
        'timeout' => 12,
        'ignore_errors' => true,
        'follow_location' => 0,
        'max_redirects' => 0,
    ];
    if ($body !== null) {
        $options['content'] = $body;
    }
    $context = stream_context_create(['http' => $options]);
    $result = @file_get_contents($url, false, $context);
    $status = 0;
    if (isset($http_response_header[0]) && preg_match('#HTTP/\S+\s+(\d{3})#', $http_response_header[0], $matches) === 1) {
        $status = (int) $matches[1];
    }
    if ($result === false) {
        return [0, ''];
    }
    return [$status, $result];
}

function portal_stripe_url(mixed $url): ?string
{
    if (!is_string($url) || $url === '') {
        return null;
    }
    $parts = parse_url($url);
    if (!is_array($parts) || ($parts['scheme'] ?? '') !== 'https') {
        return null;
    }
    $host = strtolower((string) ($parts['host'] ?? ''));
    if ($host !== 'stripe.com' && !str_ends_with($host, '.stripe.com')) {
        return null;
    }
    return $url;
}

function portal_origin_ok(string $base): bool
{
    $expected = portal_expected_origin($base);
    if ($expected === null) {
        return false;
    }
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (is_string($origin) && $origin !== '') {
        return portal_same($expected, strtolower($origin));
    }
    $fetch = strtolower((string) ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? ''));
    return $fetch === '' || $fetch === 'same-origin' || $fetch === 'none';
}

function portal_expected_origin(string $base): ?string
{
    $parts = parse_url($base);
    if (!is_array($parts) || !isset($parts['scheme'], $parts['host'])) {
        return null;
    }
    $origin = strtolower((string) $parts['scheme']) . '://' . strtolower((string) $parts['host']);
    if (isset($parts['port'])) {
        $origin .= ':' . $parts['port'];
    }
    return $origin;
}

function portal_same(string $known, string $user): bool
{
    if (strlen($known) !== strlen($user)) {
        return false;
    }
    return hash_equals($known, $user);
}

function portal_ip(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    if (!is_string($ip) || $ip === '' || strlen($ip) > 64) {
        return 'unknown';
    }
    return $ip;
}

function portal_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false) {
        portal_json(400, ['error' => 'Invalid request body']);
    }
    if (strlen($raw) > 20000) {
        portal_json(413, ['error' => 'Payload too large']);
    }
    if (trim($raw) === '') {
        return [];
    }
    $type = strtolower((string) ($_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? ''));
    if (!str_starts_with($type, 'application/json')) {
        portal_json(400, ['error' => 'Invalid request body']);
    }
    try {
        $data = json_decode($raw, true, 8, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        portal_json(400, ['error' => 'Invalid request body']);
    }
    if (!is_array($data)) {
        portal_json(400, ['error' => 'Invalid request body']);
    }
    return $data;
}

function portal_security_headers(): void
{
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex');
    header('Cache-Control: private, no-store');
    header('Referrer-Policy: no-referrer');
    header('X-Frame-Options: DENY');
    header("Content-Security-Policy: frame-ancestors 'none'");
}

function portal_json(int $status, array $payload): never
{
    http_response_code($status);
    portal_security_headers();
    header('Content-Type: application/json; charset=utf-8');
    try {
        echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        http_response_code(500);
        echo '{"error":"The client portal is not available right now."}';
    }
    exit;
}
