<?php
// Company accounts in MySQL or MariaDB. No secrets are hardcoded.
// portal_lib.php is the only caller. A missing database fails closed.

declare(strict_types=1);

function portal_config_error(?string $message = null): string
{
    static $stored = 'The client portal is not available right now.';
    if ($message !== null) {
        $stored = $message;
    }
    return $stored;
}

function portal_db_settings(array $secrets): ?array
{
    $host = $secrets['PORTAL_DB_HOST'] ?? '';
    $name = $secrets['PORTAL_DB_NAME'] ?? '';
    $user = $secrets['PORTAL_DB_USER'] ?? '';
    $password = $secrets['PORTAL_DB_PASSWORD'] ?? '';
    $portRaw = $secrets['PORTAL_DB_PORT'] ?? '';
    if (!is_string($host) || !is_string($name) || !is_string($user) || !is_string($password)) {
        return null;
    }
    $host = trim($host);
    $name = trim($name);
    $user = trim($user);
    if ($host === '' || $name === '' || $user === '' || strlen($host) > 253 || strlen($name) > 64 || strlen($user) > 80) {
        return null;
    }
    if (!preg_match('/^[A-Za-z0-9._:-]+$/', $host) || !preg_match('/^[A-Za-z0-9_]+$/', $name)) {
        return null;
    }
    $port = 3306;
    if ($portRaw !== '' && $portRaw !== null) {
        if (is_int($portRaw)) {
            $port = $portRaw;
        } elseif (is_string($portRaw) && preg_match('/^[0-9]{1,5}$/', $portRaw) === 1) {
            $port = (int) $portRaw;
        } else {
            return null;
        }
        if ($port < 1 || $port > 65535) {
            return null;
        }
    }
    return [
        'host' => $host,
        'name' => $name,
        'user' => $user,
        'password' => $password,
        'port' => $port,
    ];
}

function portal_db_connect(array $settings): ?PDO
{
    if (!extension_loaded('pdo_mysql')) {
        error_log('portal.php: the pdo_mysql extension is not loaded');
        portal_config_error('The client portal database is not available right now.');
        return null;
    }
    $dsn = 'mysql:host=' . $settings['host'] . ';port=' . $settings['port'] . ';dbname=' . $settings['name'] . ';charset=utf8mb4';
    try {
        $pdo = new PDO($dsn, $settings['user'], $settings['password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        $pdo->query('SELECT 1 FROM portal_accounts LIMIT 1');
        $pdo->query('SELECT accepted_name, accepted_at, accepted_account_id FROM portal_contracts LIMIT 1');
        return $pdo;
    } catch (PDOException) {
        error_log('portal.php: account database is unavailable');
        portal_config_error('The client portal database is not available right now.');
        return null;
    }
}

function portal_db(array $config): PDO
{
    $db = $config['db'] ?? null;
    if (!$db instanceof PDO) {
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
    return $db;
}

function portal_account_id(mixed $value): ?int
{
    if (is_int($value) && $value > 0 && $value <= 4294967295) {
        return $value;
    }
    if (is_string($value) && preg_match('/^[1-9][0-9]{0,9}$/', $value) === 1) {
        $id = (int) $value;
        return $id > 0 ? $id : null;
    }
    return null;
}

function portal_account_view(array $row): ?array
{
    $id = portal_account_id($row['id'] ?? null);
    $company = portal_line($row['company_name'] ?? null, 120);
    $contact = portal_line($row['contact_name'] ?? null, 120);
    $contactEmail = portal_email($row['contact_email'] ?? null);
    $invoiceEmail = portal_email($row['invoice_email'] ?? null);
    $status = $row['status'] ?? '';
    if ($id === null || $company === null || $contact === null || $contactEmail === null || $invoiceEmail === null) {
        return null;
    }
    if ($status !== 'active' && $status !== 'inactive') {
        return null;
    }
    return [
        'id' => $id,
        'company_name' => $company,
        'contact_name' => $contact,
        'contact_email' => $contactEmail,
        'invoice_email' => $invoiceEmail,
        'status' => $status,
    ];
}

function portal_account_row(array $row): ?array
{
    $view = portal_account_view($row);
    $customer = portal_customer_id($row['stripe_customer_id'] ?? null);
    if ($view === null || $customer === null) {
        return null;
    }
    $view['stripe_customer_id'] = $customer;
    return $view;
}

function portal_account_input(array $body, string $adminEmail): array
{
    $company = portal_line($body['company_name'] ?? null, 120);
    if ($company === null) {
        return ['error' => 'Enter the company name.'];
    }
    $contact = portal_line($body['contact_name'] ?? null, 120);
    if ($contact === null) {
        return ['error' => 'Enter the main contact name.'];
    }
    $contactEmail = portal_email($body['contact_email'] ?? null);
    if ($contactEmail === null) {
        return ['error' => 'Enter a valid main contact email.'];
    }
    if ($contactEmail === $adminEmail) {
        return ['error' => 'The admin address cannot be a client sign-in email.'];
    }
    $invoiceRaw = $body['invoice_email'] ?? '';
    if ($invoiceRaw === null || $invoiceRaw === '') {
        $invoiceEmail = $contactEmail;
    } else {
        $invoiceEmail = portal_email($invoiceRaw);
        if ($invoiceEmail === null) {
            return ['error' => 'Enter a valid invoice email.'];
        }
    }
    return ['value' => [
        'company_name' => $company,
        'contact_name' => $contact,
        'contact_email' => $contactEmail,
        'invoice_email' => $invoiceEmail,
    ]];
}

function portal_account_fetch(PDO $db, string $sql, array $params): ?array
{
    $statement = $db->prepare($sql);
    $statement->execute($params);
    $row = $statement->fetch();
    return is_array($row) ? portal_account_row($row) : null;
}

function portal_account_by_id(array $config, int $id): ?array
{
    try {
        return portal_account_fetch(
            portal_db($config),
            'SELECT id, company_name, contact_name, contact_email, invoice_email, stripe_customer_id, status FROM portal_accounts WHERE id = ? LIMIT 1',
            [$id],
        );
    } catch (PDOException) {
        error_log('portal.php: account lookup failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
}

function portal_account_by_contact(array $config, string $email): ?array
{
    try {
        return portal_account_fetch(
            portal_db($config),
            'SELECT id, company_name, contact_name, contact_email, invoice_email, stripe_customer_id, status FROM portal_accounts WHERE contact_email = ? LIMIT 1',
            [$email],
        );
    } catch (PDOException) {
        error_log('portal.php: account lookup failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
}

function portal_account_using_email(array $config, string $email, ?int $exceptId = null): ?array
{
    try {
        if ($exceptId === null) {
            return portal_account_fetch(
                portal_db($config),
                'SELECT id, company_name, contact_name, contact_email, invoice_email, stripe_customer_id, status FROM portal_accounts WHERE contact_email = ? OR invoice_email = ? LIMIT 1',
                [$email, $email],
            );
        }
        return portal_account_fetch(
            portal_db($config),
            'SELECT id, company_name, contact_name, contact_email, invoice_email, stripe_customer_id, status FROM portal_accounts WHERE (contact_email = ? OR invoice_email = ?) AND id <> ? LIMIT 1',
            [$email, $email, $exceptId],
        );
    } catch (PDOException) {
        error_log('portal.php: account lookup failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
}

function portal_account_emails_taken(array $config, string $contactEmail, string $invoiceEmail, ?int $exceptId = null): bool
{
    if (portal_account_using_email($config, $contactEmail, $exceptId) !== null) {
        return true;
    }
    if ($invoiceEmail !== $contactEmail && portal_account_using_email($config, $invoiceEmail, $exceptId) !== null) {
        return true;
    }
    return false;
}

function portal_account_by_customer(array $config, string $customerId): ?array
{
    try {
        return portal_account_fetch(
            portal_db($config),
            'SELECT id, company_name, contact_name, contact_email, invoice_email, stripe_customer_id, status FROM portal_accounts WHERE stripe_customer_id = ? LIMIT 1',
            [$customerId],
        );
    } catch (PDOException) {
        error_log('portal.php: account lookup failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
}

function portal_accounts_rows(array $config, ?string $status): array
{
    try {
        $db = portal_db($config);
        if ($status === null) {
            $statement = $db->query('SELECT id, company_name, contact_name, contact_email, invoice_email, stripe_customer_id, status FROM portal_accounts ORDER BY company_name ASC, id ASC');
        } else {
            $statement = $db->prepare('SELECT id, company_name, contact_name, contact_email, invoice_email, stripe_customer_id, status FROM portal_accounts WHERE status = ? ORDER BY company_name ASC, id ASC');
            $statement->execute([$status]);
        }
        $rows = [];
        foreach ($statement->fetchAll() as $row) {
            if (!is_array($row)) {
                continue;
            }
            $account = portal_account_row($row);
            if ($account !== null) {
                $rows[] = $account;
            }
        }
        return $rows;
    } catch (PDOException) {
        error_log('portal.php: account list failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
}

function portal_unpaid_customers(array $config): ?array
{
    $unpaid = [];
    $startingAfter = null;
    $seen = [];
    while (true) {
        $path = '/v1/invoices?status=open&limit=100';
        if (is_string($startingAfter)) {
            $path .= '&starting_after=' . rawurlencode($startingAfter);
        }
        $data = portal_stripe($config, 'GET', $path);
        if ($data === null) {
            return null;
        }
        $lastId = null;
        foreach ($data['data'] ?? [] as $invoice) {
            if (!is_array($invoice)) {
                continue;
            }
            $id = $invoice['id'] ?? '';
            if (is_string($id) && preg_match('/^in_[A-Za-z0-9]+$/', $id) === 1) {
                $lastId = $id;
            }
            $customerId = portal_customer_id($invoice['customer'] ?? null);
            $due = $invoice['amount_due'] ?? 0;
            $amountDue = is_int($due) ? $due : (int) $due;
            if ($customerId !== null && $amountDue > 0) {
                $unpaid[$customerId] = true;
            }
        }
        if (empty($data['has_more'])) {
            return $unpaid;
        }
        if ($lastId === null || isset($seen[$lastId])) {
            return null;
        }
        $seen[$lastId] = true;
        $startingAfter = $lastId;
    }
}

function portal_accounts_public(array $rows, array $unpaidCustomers): array
{
    $views = [];
    foreach ($rows as $row) {
        $view = portal_account_view($row);
        if ($view === null) {
            continue;
        }
        $customer = portal_customer_id($row['stripe_customer_id'] ?? null);
        $view['balance'] = ($customer !== null && isset($unpaidCustomers[$customer])) ? 'unpaid' : 'paid';
        $views[] = $view;
    }
    return $views;
}

function portal_require_admin(array $config): array
{
    $actor = portal_require_actor($config);
    if ($actor['role'] !== 'admin') {
        portal_json(403, ['error' => 'Forbidden']);
    }
    return $actor;
}

function portal_list_accounts(array $config): never
{
    portal_require_admin($config);
    $status = $_GET['status'] ?? 'active';
    if (!is_string($status) || !in_array($status, ['active', 'inactive', 'all'], true)) {
        portal_json(400, ['error' => 'Status must be active, inactive, or all.']);
    }
    $rows = portal_accounts_rows($config, $status === 'all' ? null : $status);
    $unpaidCustomers = portal_unpaid_customers($config);
    if ($unpaidCustomers === null) {
        portal_json(502, ['error' => 'Invoices are unavailable right now.']);
    }
    portal_json(200, [
        'ok' => true,
        'status' => $status,
        'accounts' => portal_accounts_public($rows, $unpaidCustomers),
    ]);
}

function portal_stripe_email_taken(array $config, string $email, ?string $exceptCustomer): ?bool
{
    $customers = portal_customers($config, $email, 10);
    if ($customers === null) {
        return null;
    }
    foreach ($customers as $customer) {
        if ($exceptCustomer !== null && portal_same($exceptCustomer, $customer['id'])) {
            continue;
        }
        return true;
    }
    return false;
}

function portal_create_account(array $config): never
{
    portal_require_admin($config);
    $parsed = portal_account_input(portal_body(), $config['admin']);
    if (isset($parsed['error'])) {
        portal_json(400, ['error' => $parsed['error']]);
    }
    $input = $parsed['value'];
    if (portal_account_emails_taken($config, $input['contact_email'], $input['invoice_email'])) {
        portal_json(409, ['error' => 'That email is already used by another account.']);
    }
    $taken = portal_stripe_email_taken($config, $input['invoice_email'], null);
    if ($taken === null) {
        portal_json(502, ['error' => 'Stripe did not accept the account.']);
    }
    if ($taken) {
        portal_json(409, ['error' => 'That invoice email already exists in Stripe.']);
    }

    $created = portal_stripe($config, 'POST', '/v1/customers', [
        'email' => $input['invoice_email'],
        'name' => $input['company_name'],
        'metadata' => ['source' => 'jafaulkner-portal'],
    ]);
    $customerId = is_array($created) ? portal_customer_id($created['id'] ?? null) : null;
    if ($customerId === null) {
        portal_json(502, ['error' => 'Stripe did not accept the account.']);
    }

    try {
        $statement = portal_db($config)->prepare(
            'INSERT INTO portal_accounts (company_name, contact_name, contact_email, invoice_email, stripe_customer_id, status) VALUES (?, ?, ?, ?, ?, ?)',
        );
        $statement->execute([
            $input['company_name'],
            $input['contact_name'],
            $input['contact_email'],
            $input['invoice_email'],
            $customerId,
            'active',
        ]);
        $id = (int) portal_db($config)->lastInsertId();
    } catch (PDOException) {
        error_log('portal.php: account insert failed after Stripe customer ' . $customerId);
        portal_json(502, ['error' => 'The account was not saved. Check Stripe before trying again.']);
    }

    $account = portal_account_by_id($config, $id);
    if ($account === null) {
        portal_json(502, ['error' => 'The account was not saved. Check Stripe before trying again.']);
    }
    portal_json(200, ['ok' => true, 'account' => portal_account_view($account)]);
}

function portal_update_account(array $config): never
{
    portal_require_admin($config);
    $body = portal_body();
    $id = portal_account_id($body['id'] ?? null);
    if ($id === null) {
        portal_json(400, ['error' => 'Choose an account to edit.']);
    }
    $current = portal_account_by_id($config, $id);
    if ($current === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    $parsed = portal_account_input($body, $config['admin']);
    if (isset($parsed['error'])) {
        portal_json(400, ['error' => $parsed['error']]);
    }
    $input = $parsed['value'];

    if (portal_account_emails_taken($config, $input['contact_email'], $input['invoice_email'], $id)) {
        portal_json(409, ['error' => 'That email is already used by another account.']);
    }
    if ($input['invoice_email'] !== $current['invoice_email']) {
        $taken = portal_stripe_email_taken($config, $input['invoice_email'], $current['stripe_customer_id']);
        if ($taken === null) {
            portal_json(502, ['error' => 'Stripe did not accept the account.']);
        }
        if ($taken) {
            portal_json(409, ['error' => 'That invoice email already exists in Stripe.']);
        }
    }

    $stripe = portal_stripe($config, 'POST', '/v1/customers/' . $current['stripe_customer_id'], [
        'email' => $input['invoice_email'],
        'name' => $input['company_name'],
    ]);
    if ($stripe === null) {
        portal_json(502, ['error' => 'Stripe did not accept the account.']);
    }

    try {
        $statement = portal_db($config)->prepare(
            'UPDATE portal_accounts SET company_name = ?, contact_name = ?, contact_email = ?, invoice_email = ? WHERE id = ?',
        );
        $statement->execute([
            $input['company_name'],
            $input['contact_name'],
            $input['contact_email'],
            $input['invoice_email'],
            $id,
        ]);
    } catch (PDOException) {
        error_log('portal.php: account update failed');
        portal_stripe($config, 'POST', '/v1/customers/' . $current['stripe_customer_id'], [
            'email' => $current['invoice_email'],
            'name' => $current['company_name'],
        ]);
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }

    $account = portal_account_by_id($config, $id);
    if ($account === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    portal_json(200, ['ok' => true, 'account' => portal_account_view($account)]);
}

function portal_set_account_status(array $config, string $status): never
{
    portal_require_admin($config);
    $id = portal_account_id(portal_body()['id'] ?? null);
    if ($id === null) {
        portal_json(400, ['error' => 'Choose an account.']);
    }
    $current = portal_account_by_id($config, $id);
    if ($current === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    try {
        $statement = portal_db($config)->prepare('UPDATE portal_accounts SET status = ? WHERE id = ?');
        $statement->execute([$status, $id]);
    } catch (PDOException) {
        error_log('portal.php: account status update failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
    $account = portal_account_by_id($config, $id);
    if ($account === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    portal_json(200, ['ok' => true, 'account' => portal_account_view($account)]);
}

function portal_active_account_for_email(array $config, string $email): ?array
{
    $account = portal_account_by_contact($config, $email);
    if ($account === null || $account['status'] !== 'active') {
        return null;
    }
    return $account;
}
