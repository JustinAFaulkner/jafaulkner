<?php
// Router for the contact test server. It is not part of the deployed API.
declare(strict_types=1);

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
if (!is_string($path)) {
    $path = '/';
}

if ($path === '/probe') {
    $result = @file_get_contents('https://example.com/ci-probe');
    http_response_code($result === false ? 200 : 500);
    echo $result === false ? 'blocked' : 'open';
    return true;
}

if ($path === '/contact.php') {
    require dirname(__DIR__, 2) . '/api/contact.php';
    return true;
}

if ($path === '/mcp.php') {
    require dirname(__DIR__, 2) . '/api/mcp.php';
    return true;
}

if ($path === '/portal.php') {
    require dirname(__DIR__, 2) . '/api/portal.php';
    return true;
}

http_response_code(404);
echo 'not found';
return true;
