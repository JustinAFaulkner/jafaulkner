<?php
// One HTTP request for the API tests. Prints the status code and writes the body.
declare(strict_types=1);

$method = $argv[1] ?? '';
$dataFile = $argv[2] ?? '-';
$url = $argv[3] ?? '';
$bodyOut = $argv[4] ?? '';
$headersOut = $argv[5] ?? '';
$extraHeaders = $argv[6] ?? '';

$options = [
    'method' => $method,
    'ignore_errors' => true,
    'timeout' => 5,
];

$headers = [];
if ($dataFile !== '-') {
    $content = file_get_contents($dataFile);
    if ($content === false) {
        fwrite(STDERR, "Could not read the request body.\n");
        exit(2);
    }
    $headers[] = 'Content-Type: application/json';
    $options['content'] = $content;
}

if ($extraHeaders !== '' && $extraHeaders !== '-') {
    $lines = file($extraHeaders, FILE_IGNORE_NEW_LINES);
    if ($lines === false) {
        fwrite(STDERR, "Could not read the request headers.\n");
        exit(2);
    }
    foreach ($lines as $line) {
        if ($line !== '') {
            $headers[] = $line;
        }
    }
}

if ($headers !== []) {
    $options['header'] = implode("\r\n", $headers);
}

$context = stream_context_create(['http' => $options]);
$body = @file_get_contents($url, false, $context);
if ($body === false) {
    $body = '';
}
if ($bodyOut !== '') {
    file_put_contents($bodyOut, $body);
}
if ($headersOut !== '' && isset($http_response_header) && is_array($http_response_header)) {
    file_put_contents($headersOut, implode("\n", $http_response_header));
}

$status = 0;
if (isset($http_response_header[0]) && preg_match('#HTTP/\S+\s+(\d{3})#', $http_response_header[0], $matches)) {
    $status = (int) $matches[1];
}
echo $status;
