<?php
// Crypto, money, and path checks for the portal library. No HTTP.

declare(strict_types=1);

require dirname(__DIR__, 2) . '/api/lib/portal_lib.php';

$failures = 0;

function check(bool $ok, string $label): void
{
    global $failures;
    if ($ok) {
        echo "ok: {$label}\n";
        return;
    }
    echo "FAIL: {$label}\n";
    $failures++;
}

if (!extension_loaded('sodium')) {
    fwrite(STDERR, "php-sodium is required.\n");
    exit(1);
}

check(portal_cents('1500') === 150000, 'whole dollar amount becomes cents');
check(portal_cents('1500.5') === 150050, 'single decimal becomes cents');
check(portal_cents('1500.50') === 150050, 'two decimals become cents');
check(portal_cents('1') === 100, 'one dollar is allowed');
check(portal_cents('0.99') === null, 'amounts under one dollar are rejected');
check(portal_cents('250000.00') === 25000000, 'the upper amount is allowed');
check(portal_cents('250000.01') === null, 'above the upper amount is rejected');
check(portal_cents('01.00') === null, 'leading zeroes are rejected');
check(portal_cents('1500.999') === null, 'three decimals are rejected');
check(portal_cents('abc') === null, 'words are rejected');

$hmac = random_bytes(32);
$box = random_bytes(32);
$token = portal_login_token('client@example.com', $hmac, 600, 1_000_000);
$open = portal_login_open($token, $hmac, 1_000_100);
check(is_array($open) && $open['e'] === 'client@example.com', 'login token opens inside its lifetime');
check(portal_login_open($token, $hmac, 1_000_700) === null, 'expired login token is rejected');
check(portal_login_open($token, random_bytes(32), 1_000_100) === null, 'login token rejects a different key');
$parts = explode('.', $token);
$parts[1] = ($parts[1][0] === 'A' ? 'B' : 'A') . substr($parts[1], 1);
check(portal_login_open(implode('.', $parts), $hmac, 1_000_100) === null, 'tampered login token is rejected');

$sealed = portal_seal(['e' => 'client@example.com', 'exp' => 50], $box);
$session = portal_open_sealed($sealed, $box, 40);
check(is_array($session) && $session['e'] === 'client@example.com', 'sealed cookie opens');
check(portal_open_sealed($sealed, $box, 60) === null, 'expired cookie is rejected');
check(portal_open_sealed($sealed, random_bytes(32), 40) === null, 'cookie rejects a different key');
$flipped = ($sealed[0] === 'A' ? 'B' : 'A') . substr($sealed, 1);
check(portal_open_sealed($flipped, $box, 40) === null, 'tampered cookie is rejected');

$root = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'portal-unit-' . bin2hex(random_bytes(4));
$site = $root . DIRECTORY_SEPARATOR . 'site';
$api = $site . DIRECTORY_SEPARATOR . 'api';
$hidden = $site . DIRECTORY_SEPARATOR . 'private';
$inside = $api . DIRECTORY_SEPARATOR . 'data';
$outside = $root . DIRECTORY_SEPARATOR . 'state';
$contracts = $root . DIRECTORY_SEPARATOR . 'contracts';
$sibling = $root . DIRECTORY_SEPARATOR . 'site-portal' . DIRECTORY_SEPARATOR . 'portal-state';
foreach ([$site, $api, $hidden, $inside, $outside, $contracts, $sibling] as $dir) {
    if (!mkdir($dir, 0700, true) && !is_dir($dir)) {
        fwrite(STDERR, "Could not create {$dir}\n");
        exit(1);
    }
}
$_SERVER['DOCUMENT_ROOT'] = $site;
check(portal_outside_web($outside, $api, true) !== null, 'state directory outside the site is accepted');
check(portal_outside_web($sibling, $api, true) !== null, 'portal folder beside the site is accepted');
check(portal_outside_web($hidden, $api, true) === null, 'directory inside the site is rejected');
check(portal_outside_web($inside, $api, true) === null, 'directory inside the API is rejected');

$usage = portal_usage_view([
    'emails' => [
        'daily' => ['used' => 10, 'limit' => 100, 'sent' => 8, 'received' => 2, 'resets_at' => '2026-12-12T00:00:00.000Z'],
        'monthly' => ['used' => 100, 'limit' => 3000, 'sent' => 80, 'received' => 20, 'resets_at' => '2027-01-01T00:00:00.000Z'],
    ],
    'contacts' => ['used' => 4, 'limit' => 1000],
]);
check(is_array($usage) && $usage['daily']['remaining'] === 90 && $usage['monthly']['remaining'] === 2900, 'email quota remaining is limit minus used');
check(is_array($usage) && !array_key_exists('contacts', $usage), 'email quota drops other Resend limits');
$uncapped = portal_usage_view([
    'emails' => [
        'daily' => ['used' => 10, 'limit' => null, 'sent' => 10, 'received' => 0, 'resets_at' => '2026-12-12T00:00:00.000Z'],
        'monthly' => ['used' => 10, 'limit' => 50000, 'sent' => 10, 'received' => 0, 'resets_at' => '2027-01-01T00:00:00.000Z'],
    ],
]);
check(is_array($uncapped) && $uncapped['daily']['limit'] === null && $uncapped['daily']['remaining'] === null, 'a null daily limit stays uncapped');
check(portal_usage_view(['emails' => ['daily' => ['used' => -1, 'limit' => 100, 'sent' => 0, 'received' => 0]]]) === null, 'a negative quota is rejected');

$account = portal_account_input([
    'company_name' => 'Northwind Studio',
    'contact_name' => 'Avery Chen',
    'contact_email' => 'Avery@Northwind.Example',
    'invoice_email' => '',
], 'admin@example.com');
check(isset($account['value']) && $account['value']['contact_email'] === 'avery@northwind.example' && $account['value']['invoice_email'] === 'avery@northwind.example', 'blank invoice email uses the main contact email');
check(isset(portal_account_input([
    'company_name' => 'Northwind Studio',
    'contact_name' => 'Avery Chen',
    'contact_email' => 'admin@example.com',
], 'admin@example.com')['error']), 'admin email cannot be a client sign-in email');
check(portal_db_settings([]) === null, 'missing database settings are rejected');
check(portal_account_id(0) === null && portal_account_id(4) === 4, 'account id must be a positive integer');
check(portal_date('2026-02-29') === null, 'an impossible date is rejected');
check(portal_date('2026-06-01') === '2026-06-01', 'an ISO date is accepted');
check(portal_rate_cents('20.00') === 2000 && portal_rate_cents('0') === 0, 'contract rates may be zero or dollars');
check(portal_rate_cents('20.999') === null, 'a contract rate with three decimals is rejected');
check(portal_contract_display_status(['status' => 'draft', 'end_date' => '2020-01-01'], '2026-01-01') === 'draft', 'a draft stays a draft after its end date');
check(portal_contract_display_status(['status' => 'ready', 'end_date' => '2020-01-01'], '2026-01-01') === 'ready', 'a ready contract stays ready after its end date');
check(portal_contract_display_status(['status' => 'active', 'end_date' => '2026-01-02'], '2026-01-01') === 'active', 'an active contract stays active before the end date');
check(portal_contract_display_status(['status' => 'active', 'end_date' => '2026-01-01'], '2026-01-01') === 'ended', 'an active contract is not active on the end date');
check(portal_contract_datetime('2026-06-01 15:04:00') === '2026-06-01 15:04:00', 'an acceptance time is kept');
check(portal_contract_datetime('June 1') === null, 'a loose acceptance time is rejected');
check(portal_contract_template('website-redesign')['governing_law'] === 'Tennessee', 'the website redesign template fixes Tennessee');

$hosted = [
    'id' => 12,
    'account_id' => 1,
    'template_id' => 'website-redesign',
    'status' => 'active',
    'display_status' => 'active',
    'effective_date' => '2026-06-01',
    'end_date' => '2027-06-01',
    'hosting' => 'provider',
    'domain' => 'managed',
    'refresh_cents' => 50000,
    'hosting_cents' => 2000,
    'domain_cents' => 500,
    'hourly_cents' => 3000,
];
$hostedLines = portal_contract_invoice_lines($hosted);
check(count($hostedLines) === 4 && $hostedLines[0]['description'] === 'Website refresh' && $hostedLines[1]['description'] === 'Hosting' && $hostedLines[2]['description'] === 'Domain management' && $hostedLines[3]['description'] === 'Additional work', 'a hosted managed contract offers the project fee, hosting, domain management, and hourly work');
check($hostedLines[0]['amount'] === '500.00' && $hostedLines[3]['amount'] === '30.00', 'contract invoice amounts come from the stored rates');
$renewal = false;
foreach ($hostedLines as $line) {
    if (stripos($line['description'], 'renewal') !== false) {
        $renewal = true;
    }
}
check(!$renewal, 'domain renewal at cost is not an addable contract line');
$selfLines = portal_contract_invoice_lines([
    ...$hosted,
    'hosting' => 'self',
    'domain' => 'self',
]);
check(count($selfLines) === 2 && $selfLines[0]['key'] === 'refresh' && $selfLines[1]['key'] === 'hourly', 'self-hosted and self-managed contracts omit hosting and domain management');
$ended = $hosted;
$ended['id'] = 13;
$ended['display_status'] = 'ended';
$ended['effective_date'] = '2025-01-01';
$current = portal_current_contract([$ended, $hosted]);
check(is_array($current) && $current['id'] === 12, 'invoice lines use the currently active contract');
check(portal_current_contract([$ended]) === null, 'an ended contract does not supply invoice lines');
check(portal_invoice_amount(0) === null && portal_invoice_amount(99) === null, 'contract rates under one dollar are not invoice lines');
check(portal_half_cents(50000) === 25000 && portal_half_cents(50001) === 25001 && portal_half_cents(1) === 1, 'split project fees round to the nearest cent');
$upfrontHosted = portal_acceptance_invoice_lines([
    ...$hosted,
    'project_payment' => 'upfront',
]);
check(is_array($upfrontHosted) && count($upfrontHosted) === 3 && $upfrontHosted[0]['description'] === 'Website refresh' && $upfrontHosted[0]['cents'] === 50000 && $upfrontHosted[1]['description'] === 'Hosting' && $upfrontHosted[1]['cents'] === 2000 && $upfrontHosted[2]['description'] === 'Domain management' && $upfrontHosted[2]['cents'] === 500, 'upfront acceptance invoices the project fee and the first month of hosting and domain management');
$upfrontSelf = portal_acceptance_invoice_lines([
    ...$hosted,
    'project_payment' => 'upfront',
    'hosting' => 'self',
    'domain' => 'self',
]);
check(is_array($upfrontSelf) && count($upfrontSelf) === 1 && $upfrontSelf[0]['cents'] === 50000, 'upfront self-hosted self-managed acceptance invoices only the project fee');
$splitLines = portal_acceptance_invoice_lines([
    ...$hosted,
    'project_payment' => 'split',
    'refresh_cents' => 50001,
]);
check(is_array($splitLines) && count($splitLines) === 1 && $splitLines[0]['description'] === 'Website refresh' && $splitLines[0]['cents'] === 25001, 'split acceptance invoices half the project fee and no recurring costs');
check(portal_acceptance_invoice_lines([...$hosted, 'project_payment' => 'on_delivery']) === null, 'on-delivery acceptance creates no invoice lines');
$acceptRenewal = false;
foreach ($upfrontHosted as $line) {
    if (stripos($line['description'], 'renewal') !== false || $line['description'] === 'Additional work') {
        $acceptRenewal = true;
    }
}
check(!$acceptRenewal, 'acceptance invoices omit hourly work and domain renewal at cost');
check(portal_invoice_days(['days_until_due' => 21, 'due_date' => 1800000000, 'created' => 1790000000]) === 21, 'copy keeps the source invoice due window');
check(portal_invoice_days(['due_date' => 1791209600, 'created' => 1790000000]) === 14, 'copy can recover days until due from the invoice dates');
check(portal_line_unit_amount(['amount' => 6000, 'quantity' => 2], 2, 6000) === 3000, 'copy uses the unit amount when a line has quantity');
check(portal_line_unit_amount(['amount' => 150000, 'quantity' => 1], 1, 150000) === 150000, 'copy keeps a single-quantity line total as the unit amount');
check(portal_line_unit_amount(['amount' => 10000, 'quantity' => 3], 3, 10000) === null, 'copy does not treat a non-divisible line total as the unit amount');
check(portal_line_unit_amount(['pricing' => ['unit_amount_decimal' => '3333'], 'amount' => 10000, 'quantity' => 3], 3, 10000) === 3333, 'copy prefers the Stripe unit price when the line total does not divide evenly');
check(portal_line_unit_amount(['price' => ['unit_amount' => 2500], 'amount' => 10000, 'quantity' => 3], 3, 10000) === 2500, 'copy keeps the original unit amount from the Stripe price');

file_put_contents($contracts . DIRECTORY_SEPARATOR . 'cus_ok.pdf', '%PDF-1.4');
$contract = portal_contract_file($contracts, 'cus_ok');
check(is_string($contract) && str_ends_with($contract, 'cus_ok.pdf'), 'contract file resolves by customer id');
check(portal_contract_file($contracts, 'cus_ok/../cus_ok') === null, 'contract id cannot contain a path');
check(portal_contract_file($contracts, '../contact-secrets') === null, 'contract id must be a customer id');
$secret = $root . DIRECTORY_SEPARATOR . 'secret.pdf';
file_put_contents($secret, 'secret');
$link = $contracts . DIRECTORY_SEPARATOR . 'cus_link.pdf';
$linked = @symlink($secret, $link);
if (!$linked && PHP_OS_FAMILY !== 'Windows') {
    check(false, 'symlink escape can be staged');
} elseif ($linked) {
    check(portal_contract_file($contracts, 'cus_link') === null, 'contract symlink outside the folder is rejected');
}

check(portal_prepare_state($outside), 'state folders can be created');
$jti = bin2hex(random_bytes(16));
check(portal_spend($outside, $jti, time() + 60) === 'ok', 'sign-in token can be spent once');
check(portal_spend($outside, $jti, time() + 60) === 'spent', 'spent sign-in token cannot be reused');
check(portal_allow($outside, 'email:client@example.com', 2, 600), 'first sign-in request is allowed');
check(portal_allow($outside, 'email:client@example.com', 2, 600), 'second sign-in request is allowed');
check(!portal_allow($outside, 'email:client@example.com', 2, 600), 'third sign-in request is limited');

$cleanup = new RecursiveIteratorIterator(
    new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
    RecursiveIteratorIterator::CHILD_FIRST,
);
foreach ($cleanup as $item) {
    if ($item->isDir()) {
        rmdir($item->getPathname());
    } else {
        unlink($item->getPathname());
    }
}
rmdir($root);

if ($failures !== 0) {
    fwrite(STDERR, "{$failures} portal unit check(s) failed.\n");
    exit(1);
}
echo "All portal unit checks passed.\n";
