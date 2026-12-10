<?php
// One HTTP request for the contact test. Prints the status code and writes the body.
declare(strict_types=1);

$method = $argv[1] ?? '';
$dataFile = $argv[2] ?? '-';
$url = $argv[3] ?? '';
$bodyOut = $argv[4] ?? '';

$options = [
    'method' => $method,
    'ignore_errors' => true,
    'timeout' => 5,
];

if ($dataFile !== '-') {
    $content = file_get_contents($dataFile);
    if ($content === false) {
        fwrite(STDERR, "Could not read the request body.\n");
        exit(2);
    }
    $options['header'] = "Content-Type: application/json\r\n";
    $options['content'] = $content;
}

$context = stream_context_create(['http' => $options]);
$body = @file_get_contents($url, false, $context);
if ($body === false) {
    $body = '';
}
if ($bodyOut !== '') {
    file_put_contents($bodyOut, $body);
}

$status = 0;
if (isset($http_response_header[0]) && preg_match('#HTTP/\S+\s+(\d{3})#', $http_response_header[0], $matches)) {
    $status = (int) $matches[1];
}
echo $status;
