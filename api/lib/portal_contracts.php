<?php
// Contracts in MySQL or MariaDB. No secrets are hardcoded.
// portal_lib.php is the only caller. A missing table fails closed.

declare(strict_types=1);

const PORTAL_CONTRACT_TEMPLATE = 'website-redesign';
const PORTAL_GOVERNING_LAW = 'Tennessee';
const PORTAL_PROVIDER_NAME = 'Justin Faulkner';
const PORTAL_CONTRACT_TZ = 'America/New_York';

function portal_contract_templates(): array
{
    return [[
        'id' => PORTAL_CONTRACT_TEMPLATE,
        'name' => 'Website redesign agreement',
        'title' => 'Website Refresh & Ongoing Services',
        'governing_law' => PORTAL_GOVERNING_LAW,
        'refresh_cents' => 50000,
        'hosting_cents' => 2000,
        'domain_cents' => 500,
        'hourly_cents' => 3000,
        'project_payment' => 'upfront',
    ]];
}

function portal_contract_template(string $id): ?array
{
    foreach (portal_contract_templates() as $template) {
        if ($template['id'] === $id) {
            return $template;
        }
    }
    return null;
}

function portal_today(?int $now = null): string
{
    $stamp = $now ?? time();
    return (new DateTimeImmutable('@' . $stamp))
        ->setTimezone(new DateTimeZone(PORTAL_CONTRACT_TZ))
        ->format('Y-m-d');
}

function portal_date(mixed $value): ?string
{
    if (!is_string($value) || preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
        return null;
    }
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    if (!$date instanceof DateTimeImmutable || $date->format('Y-m-d') !== $value) {
        return null;
    }
    return $value;
}

function portal_rate_cents(mixed $amount): ?int
{
    if (is_int($amount)) {
        if ($amount < 0 || $amount > PORTAL_MAX_CENTS) {
            return null;
        }
        return $amount;
    }
    if (!is_string($amount) || preg_match('/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/', $amount) !== 1) {
        return null;
    }
    $parts = explode('.', $amount, 2);
    $cents = ((int) $parts[0]) * 100 + (int) str_pad($parts[1] ?? '', 2, '0');
    if ($cents < 0 || $cents > PORTAL_MAX_CENTS) {
        return null;
    }
    return $cents;
}

function portal_contract_display_status(array $row, ?string $today = null): string
{
    $status = $row['status'] ?? '';
    if ($status === 'draft' || $status === 'ready' || $status === 'terminated') {
        return $status;
    }
    if ($status !== 'active') {
        return 'draft';
    }
    $end = portal_date($row['end_date'] ?? null);
    $day = $today ?? portal_today();
    if ($end === null || $end <= $day) {
        return 'ended';
    }
    return 'active';
}

function portal_contract_id(mixed $value): ?int
{
    return portal_account_id($value);
}

function portal_invoice_amount(int $cents): ?string
{
    if ($cents < 100 || $cents > PORTAL_MAX_CENTS) {
        return null;
    }
    return number_format($cents / 100, 2, '.', '');
}

function portal_current_contract(array $contracts): ?array
{
    $best = null;
    foreach ($contracts as $contract) {
        if (!is_array($contract)) {
            continue;
        }
        $view = isset($contract['display_status']) ? $contract : portal_contract_view($contract);
        if ($view === null || ($view['display_status'] ?? '') !== 'active') {
            continue;
        }
        if ($best === null) {
            $best = $view;
            continue;
        }
        $bestDate = is_string($best['effective_date'] ?? null) ? $best['effective_date'] : '';
        $nextDate = is_string($view['effective_date'] ?? null) ? $view['effective_date'] : '';
        $bestId = is_int($best['id'] ?? null) ? $best['id'] : 0;
        $nextId = is_int($view['id'] ?? null) ? $view['id'] : 0;
        if ($nextDate > $bestDate || ($nextDate === $bestDate && $nextId > $bestId)) {
            $best = $view;
        }
    }
    return $best;
}

function portal_half_cents(int $cents): int
{
    if ($cents < 0) {
        return 0;
    }
    return (int) round($cents / 2, 0, PHP_ROUND_HALF_UP);
}

function portal_acceptance_invoice_lines(array $contract): ?array
{
    $payment = $contract['project_payment'] ?? '';
    if ($payment === 'on_delivery') {
        return null;
    }
    if ($payment !== 'upfront' && $payment !== 'split') {
        return null;
    }
    $refreshCents = is_int($contract['refresh_cents'] ?? null) ? $contract['refresh_cents'] : (int) ($contract['refresh_cents'] ?? 0);
    if ($payment === 'split') {
        $refreshCents = portal_half_cents($refreshCents);
    }
    $lines = [];
    if (portal_invoice_amount($refreshCents) !== null) {
        $lines[] = [
            'description' => 'Website refresh',
            'quantity' => 1,
            'cents' => $refreshCents,
        ];
    }
    if ($payment === 'upfront' && ($contract['hosting'] ?? '') === 'provider') {
        $hostingCents = is_int($contract['hosting_cents'] ?? null) ? $contract['hosting_cents'] : (int) ($contract['hosting_cents'] ?? 0);
        if (portal_invoice_amount($hostingCents) !== null) {
            $lines[] = [
                'description' => 'Hosting',
                'quantity' => 1,
                'cents' => $hostingCents,
            ];
        }
    }
    if ($payment === 'upfront' && ($contract['domain'] ?? '') === 'managed') {
        $domainCents = is_int($contract['domain_cents'] ?? null) ? $contract['domain_cents'] : (int) ($contract['domain_cents'] ?? 0);
        if (portal_invoice_amount($domainCents) !== null) {
            $lines[] = [
                'description' => 'Domain management',
                'quantity' => 1,
                'cents' => $domainCents,
            ];
        }
    }
    return $lines;
}

function portal_contract_invoice_lines(array $contract): array
{
    $lines = [];
    $refresh = portal_invoice_amount(is_int($contract['refresh_cents'] ?? null) ? $contract['refresh_cents'] : (int) ($contract['refresh_cents'] ?? 0));
    if ($refresh !== null) {
        $lines[] = [
            'key' => 'refresh',
            'description' => 'Website refresh',
            'quantity' => 1,
            'amount' => $refresh,
        ];
    }
    if (($contract['hosting'] ?? '') === 'provider') {
        $hosting = portal_invoice_amount(is_int($contract['hosting_cents'] ?? null) ? $contract['hosting_cents'] : (int) ($contract['hosting_cents'] ?? 0));
        if ($hosting !== null) {
            $lines[] = [
                'key' => 'hosting',
                'description' => 'Hosting',
                'quantity' => 1,
                'amount' => $hosting,
            ];
        }
    }
    if (($contract['domain'] ?? '') === 'managed') {
        $domain = portal_invoice_amount(is_int($contract['domain_cents'] ?? null) ? $contract['domain_cents'] : (int) ($contract['domain_cents'] ?? 0));
        if ($domain !== null) {
            $lines[] = [
                'key' => 'domain',
                'description' => 'Domain management',
                'quantity' => 1,
                'amount' => $domain,
            ];
        }
    }
    $hourly = portal_invoice_amount(is_int($contract['hourly_cents'] ?? null) ? $contract['hourly_cents'] : (int) ($contract['hourly_cents'] ?? 0));
    if ($hourly !== null) {
        $lines[] = [
            'key' => 'hourly',
            'description' => 'Additional work',
            'quantity' => 1,
            'amount' => $hourly,
        ];
    }
    return $lines;
}

function portal_contract_select_sql(): string
{
    return 'SELECT id, account_id, template_id, status, company_name, contact_name, contact_email, provider_name, provider_email, effective_date, end_date, governing_law, hosting, domain_choice, project_payment, refresh_cents, hosting_cents, domain_cents, hourly_cents, accepted_name, accepted_at, accepted_account_id FROM portal_contracts';
}

function portal_contract_datetime(mixed $value): ?string
{
    if ($value === null || $value === '') {
        return null;
    }
    if (!is_string($value) || preg_match('/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/', $value) !== 1) {
        return null;
    }
    return str_replace('T', ' ', $value);
}

function portal_contract_row(array $row): ?array
{
    $id = portal_contract_id($row['id'] ?? null);
    $accountId = portal_account_id($row['account_id'] ?? null);
    $templateId = $row['template_id'] ?? '';
    $status = $row['status'] ?? '';
    $company = portal_line($row['company_name'] ?? null, 120);
    $contact = portal_line($row['contact_name'] ?? null, 120);
    $contactEmail = portal_email($row['contact_email'] ?? null);
    $provider = portal_line($row['provider_name'] ?? null, 120);
    $providerEmail = portal_email($row['provider_email'] ?? null);
    $effective = portal_date(is_string($row['effective_date'] ?? null) ? $row['effective_date'] : null);
    $end = portal_date(is_string($row['end_date'] ?? null) ? $row['end_date'] : null);
    $law = portal_line($row['governing_law'] ?? null, 64);
    $hosting = $row['hosting'] ?? '';
    $domain = $row['domain_choice'] ?? '';
    $payment = $row['project_payment'] ?? '';
    $refresh = portal_rate_cents(isset($row['refresh_cents']) ? (int) $row['refresh_cents'] : null);
    $hostingCents = portal_rate_cents(isset($row['hosting_cents']) ? (int) $row['hosting_cents'] : null);
    $domainCents = portal_rate_cents(isset($row['domain_cents']) ? (int) $row['domain_cents'] : null);
    $hourly = portal_rate_cents(isset($row['hourly_cents']) ? (int) $row['hourly_cents'] : null);
    $acceptedName = ($row['accepted_name'] ?? null) === null || ($row['accepted_name'] ?? '') === ''
        ? null
        : portal_line($row['accepted_name'], 120);
    $acceptedAt = portal_contract_datetime($row['accepted_at'] ?? null);
    $acceptedAccount = ($row['accepted_account_id'] ?? null) === null || ($row['accepted_account_id'] ?? '') === ''
        ? null
        : portal_account_id($row['accepted_account_id']);
    if (
        $id === null || $accountId === null || !is_string($templateId) || portal_contract_template($templateId) === null
        || ($status !== 'draft' && $status !== 'ready' && $status !== 'active' && $status !== 'terminated')
        || $company === null || $contact === null || $contactEmail === null
        || $provider === null || $providerEmail === null
        || $effective === null || $end === null || $law === null
        || ($hosting !== 'self' && $hosting !== 'provider')
        || ($domain !== 'self' && $domain !== 'managed')
        || ($payment !== 'upfront' && $payment !== 'on_delivery' && $payment !== 'split')
        || $refresh === null || $hostingCents === null || $domainCents === null || $hourly === null
        || (($row['accepted_name'] ?? null) !== null && ($row['accepted_name'] ?? '') !== '' && $acceptedName === null)
        || (($row['accepted_at'] ?? null) !== null && ($row['accepted_at'] ?? '') !== '' && $acceptedAt === null)
        || (($row['accepted_account_id'] ?? null) !== null && ($row['accepted_account_id'] ?? '') !== '' && $acceptedAccount === null)
    ) {
        return null;
    }
    return [
        'id' => $id,
        'account_id' => $accountId,
        'template_id' => $templateId,
        'status' => $status,
        'company_name' => $company,
        'contact_name' => $contact,
        'contact_email' => $contactEmail,
        'provider_name' => $provider,
        'provider_email' => $providerEmail,
        'effective_date' => $effective,
        'end_date' => $end,
        'governing_law' => PORTAL_GOVERNING_LAW,
        'hosting' => $hosting,
        'domain' => $domain,
        'project_payment' => $payment,
        'refresh_cents' => $refresh,
        'hosting_cents' => $hostingCents,
        'domain_cents' => $domainCents,
        'hourly_cents' => $hourly,
        'accepted_name' => $acceptedName,
        'accepted_at' => $acceptedAt,
        'accepted_account_id' => $acceptedAccount,
    ];
}

function portal_contract_view(array $row): ?array
{
    $parsed = isset($row['refresh_cents']) && isset($row['domain']) ? $row : portal_contract_row($row);
    if ($parsed === null) {
        return null;
    }
    $template = portal_contract_template($parsed['template_id']);
    if ($template === null) {
        return null;
    }
    $parsed['template_name'] = $template['name'];
    $parsed['title'] = $template['title'];
    $parsed['display_status'] = portal_contract_display_status($parsed);
    return $parsed;
}

function portal_contract_views(array $rows): array
{
    $views = [];
    foreach ($rows as $row) {
        if (!is_array($row)) {
            continue;
        }
        $view = portal_contract_view($row);
        if ($view !== null) {
            $views[] = $view;
        }
    }
    return $views;
}

function portal_contract_fetch(PDO $db, string $sql, array $params): ?array
{
    $statement = $db->prepare($sql);
    $statement->execute($params);
    $row = $statement->fetch();
    return is_array($row) ? portal_contract_row($row) : null;
}

function portal_contract_by_id(array $config, int $id): ?array
{
    try {
        return portal_contract_fetch(
            portal_db($config),
            portal_contract_select_sql() . ' WHERE id = ? LIMIT 1',
            [$id],
        );
    } catch (PDOException) {
        error_log('portal.php: contract lookup failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
}

function portal_contracts_for_account(array $config, int $accountId, bool $includeDrafts): array
{
    try {
        $sql = portal_contract_select_sql() . ' WHERE account_id = ?';
        if (!$includeDrafts) {
            $sql .= " AND status <> 'draft'";
        }
        $sql .= ' ORDER BY effective_date DESC, id DESC';
        $statement = portal_db($config)->prepare($sql);
        $statement->execute([$accountId]);
        $rows = [];
        foreach ($statement->fetchAll() as $row) {
            if (is_array($row)) {
                $rows[] = $row;
            }
        }
        return portal_contract_views($rows);
    } catch (PDOException) {
        error_log('portal.php: contract list failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
}

function portal_contract_input(array $body, array $account, array $config, bool $creating): array
{
    $templateId = $body['template_id'] ?? PORTAL_CONTRACT_TEMPLATE;
    if (!is_string($templateId) || portal_contract_template($templateId) === null) {
        return ['error' => 'Choose the website redesign agreement.'];
    }
    $template = portal_contract_template($templateId);
    $company = portal_line($body['company_name'] ?? $account['company_name'], 120);
    if ($company === null) {
        return ['error' => 'Enter the client business name.'];
    }
    $contact = portal_line($body['contact_name'] ?? $account['contact_name'], 120);
    if ($contact === null) {
        return ['error' => 'Enter the client contact name.'];
    }
    $contactEmail = portal_email($body['contact_email'] ?? $account['contact_email']);
    if ($contactEmail === null) {
        return ['error' => 'Enter a valid client email.'];
    }
    $provider = portal_line($body['provider_name'] ?? PORTAL_PROVIDER_NAME, 120);
    if ($provider === null) {
        return ['error' => 'Enter the provider name.'];
    }
    $providerEmail = portal_email($body['provider_email'] ?? $config['admin']);
    if ($providerEmail === null) {
        return ['error' => 'Enter a valid provider email.'];
    }
    $effective = portal_date($body['effective_date'] ?? null);
    if ($effective === null) {
        return ['error' => 'Enter the effective date.'];
    }
    $end = portal_date($body['end_date'] ?? null);
    if ($end === null) {
        return ['error' => 'Enter the end date.'];
    }
    if ($end <= $effective) {
        return ['error' => 'The end date must be after the effective date.'];
    }
    $hosting = $body['hosting'] ?? null;
    if ($hosting !== 'self' && $hosting !== 'provider') {
        return ['error' => 'Choose a hosting option.'];
    }
    $domain = $body['domain'] ?? null;
    if ($domain !== 'self' && $domain !== 'managed') {
        return ['error' => 'Choose a domain management option.'];
    }
    $payment = $body['project_payment'] ?? ($creating ? $template['project_payment'] : null);
    if ($payment !== 'upfront' && $payment !== 'on_delivery' && $payment !== 'split') {
        return ['error' => 'Choose the project fee payment timing.'];
    }
    $refresh = portal_rate_cents($body['refresh'] ?? ($creating ? '500.00' : null));
    $hostingRate = portal_rate_cents($body['hosting_rate'] ?? ($creating ? '20.00' : null));
    $domainRate = portal_rate_cents($body['domain_rate'] ?? ($creating ? '5.00' : null));
    $hourly = portal_rate_cents($body['hourly'] ?? ($creating ? '30.00' : null));
    if ($refresh === null || $hostingRate === null || $domainRate === null || $hourly === null) {
        return ['error' => 'Enter each rate as a dollar amount.'];
    }
    return ['value' => [
        'template_id' => $templateId,
        'company_name' => $company,
        'contact_name' => $contact,
        'contact_email' => $contactEmail,
        'provider_name' => $provider,
        'provider_email' => $providerEmail,
        'effective_date' => $effective,
        'end_date' => $end,
        'governing_law' => PORTAL_GOVERNING_LAW,
        'hosting' => $hosting,
        'domain' => $domain,
        'project_payment' => $payment,
        'refresh_cents' => $refresh,
        'hosting_cents' => $hostingRate,
        'domain_cents' => $domainRate,
        'hourly_cents' => $hourly,
    ]];
}

function portal_list_templates(array $config): never
{
    portal_require_admin($config);
    portal_json(200, ['ok' => true, 'templates' => portal_contract_templates()]);
}

function portal_list_contracts(array $config, array $actor): never
{
    if ($actor['role'] === 'admin') {
        $accountId = portal_account_id($_GET['account'] ?? null);
        if ($accountId === null) {
            portal_json(400, ['error' => 'Choose an account.']);
        }
        $account = portal_account_by_id($config, $accountId);
        if ($account === null) {
            portal_json(404, ['error' => 'Not found']);
        }
        portal_json(200, [
            'ok' => true,
            'contracts' => portal_contracts_for_account($config, $accountId, true),
        ]);
    }
    $account = portal_active_account_for_email($config, $actor['email']);
    if ($account === null) {
        portal_json(401, ['error' => 'Sign in required']);
    }
    portal_json(200, [
        'ok' => true,
        'contracts' => portal_contracts_for_account($config, $account['id'], false),
    ]);
}

function portal_get_contract(array $config, array $actor): never
{
    $id = portal_contract_id($_GET['id'] ?? null);
    if ($id === null) {
        portal_json(400, ['error' => 'Not found']);
    }
    $contract = portal_contract_by_id($config, $id);
    if ($contract === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    $account = portal_account_by_id($config, $contract['account_id']);
    if ($account === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    if ($actor['role'] === 'admin') {
        portal_json(200, ['ok' => true, 'contract' => portal_contract_view($contract), 'account' => portal_account_view($account)]);
    }
    if ($account['status'] !== 'active' || $account['contact_email'] !== $actor['email'] || $contract['status'] === 'draft') {
        portal_json(404, ['error' => 'Not found']);
    }
    portal_json(200, ['ok' => true, 'contract' => portal_contract_view($contract)]);
}

function portal_create_contract(array $config): never
{
    portal_require_admin($config);
    $body = portal_body();
    $accountId = portal_account_id($body['account_id'] ?? null);
    if ($accountId === null) {
        portal_json(400, ['error' => 'Choose an account.']);
    }
    $account = portal_account_by_id($config, $accountId);
    if ($account === null || $account['status'] !== 'active') {
        portal_json(400, ['error' => 'Choose an active account.']);
    }
    $parsed = portal_contract_input($body, $account, $config, true);
    if (isset($parsed['error'])) {
        portal_json(400, ['error' => $parsed['error']]);
    }
    $input = $parsed['value'];
    try {
        $statement = portal_db($config)->prepare(
            'INSERT INTO portal_contracts (account_id, template_id, status, company_name, contact_name, contact_email, provider_name, provider_email, effective_date, end_date, governing_law, hosting, domain_choice, project_payment, refresh_cents, hosting_cents, domain_cents, hourly_cents) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        );
        $statement->execute([
            $accountId,
            $input['template_id'],
            'draft',
            $input['company_name'],
            $input['contact_name'],
            $input['contact_email'],
            $input['provider_name'],
            $input['provider_email'],
            $input['effective_date'],
            $input['end_date'],
            $input['governing_law'],
            $input['hosting'],
            $input['domain'],
            $input['project_payment'],
            $input['refresh_cents'],
            $input['hosting_cents'],
            $input['domain_cents'],
            $input['hourly_cents'],
        ]);
        $id = (int) portal_db($config)->lastInsertId();
    } catch (PDOException) {
        error_log('portal.php: contract insert failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
    $contract = portal_contract_by_id($config, $id);
    if ($contract === null) {
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
    portal_json(200, ['ok' => true, 'contract' => portal_contract_view($contract)]);
}

function portal_update_contract(array $config): never
{
    portal_require_admin($config);
    $body = portal_body();
    $id = portal_contract_id($body['id'] ?? null);
    if ($id === null) {
        portal_json(400, ['error' => 'Choose a contract.']);
    }
    $current = portal_contract_by_id($config, $id);
    if ($current === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    if ($current['status'] !== 'draft') {
        portal_json(409, ['error' => 'A contract that is no longer a draft cannot be modified. Terminate an active contract and start a new one.']);
    }
    $account = portal_account_by_id($config, $current['account_id']);
    if ($account === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    $parsed = portal_contract_input($body, $account, $config, false);
    if (isset($parsed['error'])) {
        portal_json(400, ['error' => $parsed['error']]);
    }
    $input = $parsed['value'];
    try {
        $statement = portal_db($config)->prepare(
            'UPDATE portal_contracts SET template_id = ?, company_name = ?, contact_name = ?, contact_email = ?, provider_name = ?, provider_email = ?, effective_date = ?, end_date = ?, governing_law = ?, hosting = ?, domain_choice = ?, project_payment = ?, refresh_cents = ?, hosting_cents = ?, domain_cents = ?, hourly_cents = ? WHERE id = ? AND status = ?',
        );
        $statement->execute([
            $input['template_id'],
            $input['company_name'],
            $input['contact_name'],
            $input['contact_email'],
            $input['provider_name'],
            $input['provider_email'],
            $input['effective_date'],
            $input['end_date'],
            $input['governing_law'],
            $input['hosting'],
            $input['domain'],
            $input['project_payment'],
            $input['refresh_cents'],
            $input['hosting_cents'],
            $input['domain_cents'],
            $input['hourly_cents'],
            $id,
            'draft',
        ]);
    } catch (PDOException) {
        error_log('portal.php: contract update failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
    $contract = portal_contract_by_id($config, $id);
    if ($contract === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    portal_json(200, ['ok' => true, 'contract' => portal_contract_view($contract)]);
}

function portal_ready_contract(array $config): never
{
    portal_require_admin($config);
    $id = portal_contract_id(portal_body()['id'] ?? null);
    if ($id === null) {
        portal_json(400, ['error' => 'Choose a contract.']);
    }
    $current = portal_contract_by_id($config, $id);
    if ($current === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    if ($current['status'] !== 'draft') {
        portal_json(409, ['error' => 'Only a draft contract can be marked ready.']);
    }
    $account = portal_account_by_id($config, $current['account_id']);
    if ($account === null || $account['status'] !== 'active') {
        portal_json(400, ['error' => 'Choose an active account.']);
    }
    if (portal_contract_display_status(['status' => 'active', 'end_date' => $current['end_date']]) !== 'active') {
        portal_json(400, ['error' => 'The end date has arrived. Choose a later end date before marking this contract ready.']);
    }
    try {
        $statement = portal_db($config)->prepare(
            "UPDATE portal_contracts SET status = 'ready' WHERE id = ? AND status = 'draft'",
        );
        $statement->execute([$id]);
    } catch (PDOException) {
        error_log('portal.php: contract ready failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
    $contract = portal_contract_by_id($config, $id);
    if ($contract === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    portal_json(200, ['ok' => true, 'contract' => portal_contract_view($contract)]);
}

function portal_accept_contract(array $config, array $actor): never
{
    if (($actor['role'] ?? '') !== 'client') {
        portal_json(403, ['error' => 'Forbidden']);
    }
    $account = portal_active_account_for_email($config, $actor['email'] ?? '');
    if ($account === null) {
        portal_json(401, ['error' => 'Sign in required']);
    }
    $body = portal_body();
    $id = portal_contract_id($body['id'] ?? null);
    if ($id === null) {
        portal_json(400, ['error' => 'Choose a contract.']);
    }
    $name = portal_line($body['name'] ?? null, 120);
    if ($name === null) {
        portal_json(400, ['error' => 'Type your name to accept this contract.']);
    }
    if (($body['accepted'] ?? null) !== true) {
        portal_json(400, ['error' => 'Check the box to accept this contract.']);
    }
    $current = portal_contract_by_id($config, $id);
    if ($current === null || $current['account_id'] !== $account['id'] || $current['status'] === 'draft') {
        portal_json(404, ['error' => 'Not found']);
    }
    if ($current['status'] !== 'ready') {
        portal_json(409, ['error' => 'Only a ready contract can be accepted.']);
    }
    if (portal_contract_display_status(['status' => 'active', 'end_date' => $current['end_date']]) !== 'active') {
        portal_json(400, ['error' => 'The end date has arrived. This contract can no longer be accepted.']);
    }
    $updated = 0;
    try {
        $statement = portal_db($config)->prepare(
            "UPDATE portal_contracts SET status = 'active', activated_at = CURRENT_TIMESTAMP, accepted_name = ?, accepted_at = CURRENT_TIMESTAMP, accepted_account_id = ? WHERE id = ? AND account_id = ? AND status = 'ready'",
        );
        $statement->execute([$name, $account['id'], $id, $account['id']]);
        $updated = $statement->rowCount();
    } catch (PDOException) {
        error_log('portal.php: contract accept failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
    if ($updated !== 1) {
        portal_json(409, ['error' => 'Only a ready contract can be accepted.']);
    }
    $contract = portal_contract_by_id($config, $id);
    if ($contract === null || $contract['status'] !== 'active') {
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
    $payload = ['ok' => true, 'contract' => portal_contract_view($contract)];
    $lines = portal_acceptance_invoice_lines($contract);
    if (is_array($lines)) {
        $invoiceError = 'The contract is active. The first invoice still needs to be sent.';
        if ($lines === []) {
            error_log('portal.php: acceptance invoice lines were empty for contract ' . $id);
            $payload['invoice_error'] = $invoiceError;
        } else {
            if (function_exists('set_time_limit')) {
                @set_time_limit(60);
            }
            $issued = portal_issue_invoice(
                $config,
                $account['stripe_customer_id'],
                $lines,
                14,
                'accept-c' . $id,
            );
            if (($issued['ok'] ?? false) !== true) {
                error_log('portal.php: acceptance invoice failed for contract ' . $id);
                $payload['invoice_error'] = $invoiceError;
            }
        }
    }
    portal_json(200, $payload);
}

function portal_terminate_contract(array $config): never
{
    portal_require_admin($config);
    $id = portal_contract_id(portal_body()['id'] ?? null);
    if ($id === null) {
        portal_json(400, ['error' => 'Choose a contract.']);
    }
    $current = portal_contract_by_id($config, $id);
    if ($current === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    if ($current['status'] !== 'active') {
        portal_json(409, ['error' => 'Only an active contract can be terminated.']);
    }
    try {
        $statement = portal_db($config)->prepare(
            "UPDATE portal_contracts SET status = 'terminated', terminated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'active'",
        );
        $statement->execute([$id]);
    } catch (PDOException) {
        error_log('portal.php: contract terminate failed');
        portal_json(503, ['error' => 'The client portal database is not available right now.']);
    }
    $contract = portal_contract_by_id($config, $id);
    if ($contract === null) {
        portal_json(404, ['error' => 'Not found']);
    }
    portal_json(200, ['ok' => true, 'contract' => portal_contract_view($contract)]);
}
