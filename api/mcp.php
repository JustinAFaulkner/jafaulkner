<?php
// Read-only public profile. One JSON-RPC POST, then a JSON body.
// Shared hosting cannot hold a session or a long-lived stream, so this
// speaks the stateless 2026-07-28 protocol and the older handshake versions.
// It repeats the public site. It cannot send a message or read other files.

declare(strict_types=1);

const MCP_CURRENT = '2026-07-28';
const MCP_LEGACY = ['2025-11-25', '2025-03-26'];
const MCP_MAX_BODY = 8192;
const MCP_INSTRUCTIONS = 'Read-only public profile for Justin Faulkner. It cannot send messages or store data. Tools: get_profile, get_experience, get_projects, get_stack, get_contact.';

function server_info(): array
{
    return [
        'name' => 'com.jafaulkner/profile',
        'version' => '1.0.0',
    ];
}

function catalog(): array
{
    return [
        'get_profile' => [
            'title' => 'Profile',
            'description' => 'Public biography of Justin Faulkner. Takes no arguments.',
            'uri' => 'profile://justin/profile',
            // BEGIN GENERATED PROFILE
            'text' => <<<'PROFILE'
Software Engineer of 5+ years specializing in business-critical applications, backend services, complex systems integration, and payment infrastructure. Core engineer on the Takeflite aviation platform powering 60+ airlines worldwide.

My career in technology took flight in Alaska's demanding aviation tourism sector. Managing ground flight operations and interfacing with frontline dispatch instilled an unwavering appreciation for high-stakes precision, zero-downtime reliability, and direct empathy for end users whose livelihoods hinge on dependable software.

I leveraged that domain depth into technical problem solving at Takeflite Solutions, advancing quickly from frontline technical support into core software engineering. There, I designed, patched, and modernized enterprise passenger service systems (PSS) trusted by more than 60 regional airlines and charter operators around the world, handling complex schedules, revenue accounting, and mission-critical processes.

I then supported Takeflite through its acquisition by Portside, continuing the enterprise .NET backends and the payment integrations already underway. Building resilient payment routing, nuanced transaction handling, and hardened API pipelines taught me that behind every successful platform is disciplined operational execution and rigorous attention to edge cases.

Based in Johnson City, TN.
PROFILE
            ,
            // END GENERATED PROFILE
        ],
        'get_experience' => [
            'title' => 'Experience',
            'description' => 'Work at Takeflite, Portside, and Northern Alaska Tour Company. Takes no arguments.',
            'uri' => 'profile://justin/experience',
            'text' => 'Justin works at Takeflite Solutions, acquired by Portside in 2024. He is a core developer of the Takeflite desktop application and its enterprise .NET backend, and the lead engineer for the payment integrations. Before that he spent twelve years at Northern Alaska Tour Company, from ramp operations in Fairbanks through reservations leadership and internal tools.',
        ],
        'get_projects' => [
            'title' => 'Projects',
            'description' => 'Independent projects listed on the site. Takes no arguments.',
            'uri' => 'profile://justin/projects',
            'text' => 'Pikas.info is a public catalog for Pikachu collectors. Justin created it and still maintains it: https://pikas.info/. The FFR Perfect Project collects on-camera AAAs of songs in Flash Flash Revolution. Justin built the site and maintains the project: https://ffrperfectproject.com/.',
        ],
        'get_stack' => [
            'title' => 'Stack',
            'description' => 'Languages and platforms named on the site. Takes no arguments.',
            'uri' => 'profile://justin/stack',
            'text' => 'His languages are VB.NET, C#, SQL Server, JavaScript, TypeScript, HTML/CSS, and PHP. The production platforms named on the site are Windows, Azure, and Cloudflare. The work covers payment integrations, PCI-DSS, and TokenEx.',
        ],
        'get_contact' => [
            'title' => 'Contact',
            'description' => 'Public contact links. Takes no arguments and cannot send a message.',
            'uri' => 'profile://justin/contact',
            'text' => 'Email justinaveryfaulkner@gmail.com. GitHub https://github.com/JustinAFaulkner/. LinkedIn https://linkedin.com/in/jstnflknr. Portfolio https://jafaulkner.com/. This server cannot send a message. Write through the contact form at https://jafaulkner.com/contact or by email.',
        ],
    ];
}

function finish(int $status, ?array $body, string $protocolVersion = ''): never
{
    http_response_code($status);
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex');
    header('Cache-Control: no-store');
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Accept, MCP-Protocol-Version, Mcp-Protocol-Version');
    header('Access-Control-Max-Age: 86400');
    if ($status === 405) {
        header('Allow: POST, OPTIONS');
    }
    if ($protocolVersion !== '') {
        header('MCP-Protocol-Version: ' . $protocolVersion);
    }
    if ($body === null) {
        exit;
    }
    header('Content-Type: application/json; charset=utf-8');
    try {
        echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        http_response_code(500);
        echo '{"jsonrpc":"2.0","id":null,"error":{"code":-32603,"message":"The request could not be completed."}}';
    }
    exit;
}

function rpc_error(mixed $id, int $status, int $code, string $message): never
{
    finish($status, [
        'jsonrpc' => '2.0',
        'id' => $id,
        'error' => [
            'code' => $code,
            'message' => $message,
        ],
    ]);
}

function unsupported_version(mixed $id, string $requested): never
{
    finish(400, [
        'jsonrpc' => '2.0',
        'id' => $id,
        'error' => [
            'code' => -32022,
            'message' => 'Unsupported protocol version',
            'data' => [
                'supported' => array_merge([MCP_CURRENT], MCP_LEGACY),
                'requested' => $requested,
            ],
        ],
    ]);
}

function result(mixed $id, array $body, string $version): never
{
    if ($version === MCP_CURRENT) {
        $body['resultType'] = 'complete';
        $body['_meta'] = [
            'io.modelcontextprotocol/serverInfo' => server_info(),
        ];
    }
    finish(200, [
        'jsonrpc' => '2.0',
        'id' => $id,
        'result' => $body === [] ? (object) [] : $body,
    ], $version);
}

function version_token(string $value): bool
{
    return preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) === 1;
}

function version_supported(string $version): bool
{
    return $version === MCP_CURRENT || in_array($version, MCP_LEGACY, true);
}

function negotiated_version(object $payload, mixed $id): string
{
    $header = $_SERVER['HTTP_MCP_PROTOCOL_VERSION'] ?? '';
    if (!is_string($header)) {
        $header = '';
    }
    $header = trim($header);

    $metaVersion = '';
    if (property_exists($payload, 'params') && is_object($payload->params)
        && property_exists($payload->params, '_meta') && is_object($payload->params->_meta)
        && property_exists($payload->params->_meta, 'io.modelcontextprotocol/protocolVersion')) {
        $raw = $payload->params->_meta->{'io.modelcontextprotocol/protocolVersion'};
        if (!is_string($raw)) {
            unsupported_version($id, 'rejected');
        }
        $metaVersion = trim($raw);
    }

    if ($header !== '' && !version_token($header)) {
        unsupported_version($id, 'rejected');
    }
    if ($metaVersion !== '' && !version_token($metaVersion)) {
        unsupported_version($id, 'rejected');
    }
    if ($header !== '' && $metaVersion !== '' && $header !== $metaVersion) {
        rpc_error($id, 400, -32600, 'The protocol version header does not match the request body.');
    }

    $version = $header !== '' ? $header : $metaVersion;
    if ($version === '') {
        return '2025-11-25';
    }
    if (!version_supported($version)) {
        unsupported_version($id, $version);
    }
    return $version;
}

function params_of(object $payload, mixed $id): object
{
    if (!property_exists($payload, 'params')) {
        return (object) [];
    }
    if (!is_object($payload->params)) {
        rpc_error($id, 200, -32602, 'Invalid params.');
    }
    return $payload->params;
}

function tool_definitions(): array
{
    $tools = [];
    foreach (catalog() as $name => $entry) {
        $tools[] = [
            'name' => $name,
            'title' => $entry['title'],
            'description' => $entry['description'],
            'inputSchema' => [
                'type' => 'object',
                'properties' => (object) [],
                'additionalProperties' => false,
            ],
            'annotations' => [
                'readOnlyHint' => true,
                'destructiveHint' => false,
                'idempotentHint' => true,
                'openWorldHint' => false,
            ],
        ];
    }
    return $tools;
}

function resource_definitions(): array
{
    $resources = [];
    foreach (catalog() as $entry) {
        $resources[] = [
            'uri' => $entry['uri'],
            'name' => $entry['title'],
            'description' => $entry['description'],
            'mimeType' => 'text/plain',
        ];
    }
    return $resources;
}

function known_tool(string $name): ?array
{
    if (preg_match('/^[a-z_]{1,64}$/', $name) !== 1) {
        return null;
    }
    $catalog = catalog();
    return $catalog[$name] ?? null;
}

function known_resource(string $uri): ?array
{
    if (preg_match('#^profile://justin/[a-z]+$#', $uri) !== 1) {
        return null;
    }
    foreach (catalog() as $entry) {
        if ($entry['uri'] === $uri) {
            return $entry;
        }
    }
    return null;
}

function refuse_arguments(object $params, mixed $id): void
{
    if (property_exists($params, 'inputResponses') || property_exists($params, 'requestState')) {
        rpc_error($id, 200, -32602, 'This tool does not take arguments.');
    }
    if (!property_exists($params, 'arguments') || $params->arguments === null) {
        return;
    }
    if (!is_object($params->arguments) || get_object_vars($params->arguments) !== []) {
        rpc_error($id, 200, -32602, 'This tool does not take arguments.');
    }
}

function list_body(array $body, string $version): array
{
    if ($version === MCP_CURRENT) {
        $body['ttlMs'] = 86400000;
        $body['cacheScope'] = 'public';
    }
    return $body;
}

function handle(): void
{
    $method = $_SERVER['REQUEST_METHOD'] ?? '';
    if ($method === 'OPTIONS') {
        finish(204, null);
    }
    if ($method !== 'POST') {
        finish(405, ['error' => 'This endpoint accepts POST.']);
    }

    $declared = $_SERVER['CONTENT_LENGTH'] ?? '';
    if (is_string($declared) && ctype_digit($declared) && (int) $declared > MCP_MAX_BODY) {
        finish(413, ['error' => 'Request body is too large.']);
    }

    $type = $_SERVER['CONTENT_TYPE'] ?? '';
    if (is_string($type) && $type !== '' && stripos($type, 'application/json') === false) {
        finish(415, ['error' => 'Content-Type must be application/json.']);
    }

    $raw = file_get_contents('php://input');
    if (!is_string($raw) || strlen($raw) > MCP_MAX_BODY) {
        finish(413, ['error' => 'Request body is too large.']);
    }

    try {
        $payload = json_decode($raw, false, 16, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        rpc_error(null, 400, -32700, 'Parse error.');
    }

    if (is_array($payload)) {
        rpc_error(null, 400, -32600, 'Batch requests are not supported.');
    }
    if (!is_object($payload)) {
        rpc_error(null, 400, -32600, 'Invalid request.');
    }
    if (!property_exists($payload, 'id')) {
        finish(202, null);
    }

    $id = $payload->id;
    if (is_string($id)) {
        if (preg_match('/^[\x20-\x7E]{1,128}$/', $id) !== 1) {
            rpc_error(null, 400, -32600, 'Invalid request.');
        }
    } elseif (!is_int($id)) {
        rpc_error(null, 400, -32600, 'Invalid request.');
    }

    if (($payload->jsonrpc ?? null) !== '2.0') {
        rpc_error($id, 400, -32600, 'Invalid request.');
    }

    $rpc = $payload->method ?? null;
    if (!is_string($rpc) || preg_match('/^[A-Za-z][A-Za-z0-9_\/]{0,63}$/', $rpc) !== 1) {
        rpc_error($id, 200, -32601, 'Method not found.');
    }

    $version = negotiated_version($payload, $id);

    switch ($rpc) {
        case 'initialize':
            $asked = '2025-11-25';
            $params = params_of($payload, $id);
            if (property_exists($params, 'protocolVersion') && is_string($params->protocolVersion)
                && in_array($params->protocolVersion, MCP_LEGACY, true)) {
                $asked = $params->protocolVersion;
            }
            finish(200, [
                'jsonrpc' => '2.0',
                'id' => $id,
                'result' => [
                    'protocolVersion' => $asked,
                    'capabilities' => [
                        'tools' => (object) [],
                        'resources' => (object) [],
                    ],
                    'serverInfo' => server_info(),
                    'instructions' => MCP_INSTRUCTIONS,
                ],
            ], $asked);
            // finish() does not return.
        case 'ping':
            result($id, [], $version);
        case 'server/discover':
            result($id, [
                'supportedVersions' => array_merge([MCP_CURRENT], MCP_LEGACY),
                'capabilities' => [
                    'tools' => (object) [],
                    'resources' => (object) [],
                ],
                'instructions' => MCP_INSTRUCTIONS,
                'ttlMs' => 86400000,
                'cacheScope' => 'public',
            ], MCP_CURRENT);
        case 'tools/list':
            result($id, list_body(['tools' => tool_definitions()], $version), $version);
        case 'tools/call':
            $params = params_of($payload, $id);
            $name = property_exists($params, 'name') && is_string($params->name) ? $params->name : '';
            $entry = known_tool($name);
            if ($entry === null) {
                rpc_error($id, 200, -32602, 'Unknown tool.');
            }
            refuse_arguments($params, $id);
            result($id, [
                'content' => [
                    ['type' => 'text', 'text' => $entry['text']],
                ],
            ], $version);
        case 'resources/list':
            result($id, list_body(['resources' => resource_definitions()], $version), $version);
        case 'resources/read':
            $params = params_of($payload, $id);
            $uri = property_exists($params, 'uri') && is_string($params->uri) ? $params->uri : '';
            $entry = known_resource($uri);
            if ($entry === null) {
                rpc_error($id, 200, -32602, 'Unknown resource.');
            }
            result($id, [
                'contents' => [
                    [
                        'uri' => $entry['uri'],
                        'mimeType' => 'text/plain',
                        'text' => $entry['text'],
                    ],
                ],
            ], $version);
        default:
            rpc_error($id, 200, -32601, 'Method not found.');
    }
}

try {
    handle();
} catch (Throwable) {
    finish(500, [
        'jsonrpc' => '2.0',
        'id' => null,
        'error' => [
            'code' => -32603,
            'message' => 'The request could not be completed.',
        ],
    ]);
}
