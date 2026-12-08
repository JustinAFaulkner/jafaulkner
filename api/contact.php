<?php
// Reads DISCORD_WEBHOOK_URL from a secrets file outside version control.
// Expected format on the server: one line, e.g.  DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/..."
// Place it next to this file as contact-secrets.php, or set the path in CONTACT_SECRETS_FILE.

declare(strict_types=1);

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

function respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, ['error' => 'Method not allowed']);
}

$secretsFile = getenv('CONTACT_SECRETS_FILE') ?: __DIR__ . '/contact-secrets.php';
if (!is_file($secretsFile)) {
    error_log('contact.php: secrets file not found');
    respond(503, ['error' => 'Notification service is not configured. Please try again later.']);
}

$secrets = require $secretsFile;
$webhookUrl = is_array($secrets) ? ($secrets['DISCORD_WEBHOOK_URL'] ?? '') : '';
if (!is_string($webhookUrl) || !preg_match('#^https://(discord|discordapp)\.com/api/webhooks/#', $webhookUrl)) {
    error_log('contact.php: DISCORD_WEBHOOK_URL missing or invalid');
    respond(503, ['error' => 'Notification service is not configured. Please try again later.']);
}

$raw = file_get_contents('php://input') ?: '';
if (strlen($raw) > 10000) {
    respond(413, ['error' => 'Payload too large']);
}

try {
    $body = json_decode($raw, true, 8, JSON_THROW_ON_ERROR);
} catch (JsonException) {
    respond(400, ['error' => 'Invalid request body']);
}

$field = static fn(mixed $value): string => is_string($value) ? trim($value) : '';

$name = $field($body['name'] ?? null);
$email = $field($body['email'] ?? null);
$organization = $field($body['organization'] ?? null);
$message = $field($body['message'] ?? null);
$companyUrl = $field($body['contact_company_url'] ?? null);
$scopes = is_array($body['scopes'] ?? null) ? $body['scopes'] : [];

if ($name === '' || $email === '' || $message === '') {
    respond(400, ['error' => 'Missing required fields: name, email, message']);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 1024) {
    respond(400, ['error' => 'Invalid email address']);
}

$clean = static fn(string $value): string => strip_tags($value);
$name = $clean($name);
$organization = $clean($organization);
$message = $clean($message);
$scopesText = $clean(implode(', ', array_slice(array_map($clean, array_map(strval(...), $scopes)), 0, 20)));

$truncate = static fn(string $value, int $max): string => mb_strlen($value) > $max ? mb_substr($value, 0, $max - 3) . '...' : $value;
$truncatedMessage = mb_strlen($message) > 4096 ? mb_substr($message, 0, 4093) . '...' : $message;

$payload = [
    'embeds' => [[
        'title' => 'New Contact Form Submission',
        'color' => 0xC0C1FF,
        'timestamp' => gmdate('c'),
        'fields' => [
            ['name' => 'Name', 'value' => $truncate($name, 1024), 'inline' => true],
            ['name' => 'Email', 'value' => $truncate($email, 1024), 'inline' => true],
            ['name' => 'Organization', 'value' => $truncate($organization !== '' ? $organization : 'None provided', 1024), 'inline' => true],
            ['name' => 'Scope', 'value' => $truncate($scopesText !== '' ? $scopesText : 'None specified', 1024), 'inline' => false],
            ['name' => 'Message', 'value' => $truncate($truncatedMessage, 4096), 'inline' => false],
        ],
        'footer' => ['text' => 'Portfolio Contact Form'],
    ]],
];

$attempt = static function () use ($webhookUrl, $payload) {
    $context = stream_context_create([
        'http' => [
            'method' => 'POST',
            'header' => "Content-Type: application/json\r\n",
            'content' => json_encode($payload),
            'timeout' => 10,
            'ignore_errors' => true,
        ],
    ]);

    $result = @file_get_contents($webhookUrl, false, $context);
    if ($result === false) {
        return 0;
    }

    $status = 0;
    if (isset($http_response_header[0]) && preg_match('#HTTP/\S+\s+(\d{3})#', $http_response_header[0], $m)) {
        $status = (int) $m[1];
    }

    return $status >= 200 && $status < 300 ? $status : -$status;
};

$minInterval = 10;
$slot = (int) (time() / $minInterval);
$lockFile = sys_get_temp_dir() . '/contact-' . md5((string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown')) . '.lock';
$lastAttempt = @filemtime($lockFile);
if ($lastAttempt !== false && (int) floor(((int) $lastAttempt) / $minInterval) === $slot) {
    respond(429, ['error' => 'Too many requests. Please try again shortly.']);
}
@touch($lockFile);

// A filled honeypot is a bot. Acknowledge it and do not call Discord.
if ($companyUrl !== '') {
    respond(200, ['success' => true]);
}

$status = $attempt();
if ($status === 0) {
    error_log('contact.php: failed to reach Discord webhook');
    respond(502, ['error' => 'Failed to send notification. Please try again later.']);
}
if ($status < 0) {
    error_log('contact.php: Discord webhook returned ' . (-$status));
    respond(502, ['error' => 'Failed to send notification. Please try again later.']);
}

respond(200, ['success' => true]);
