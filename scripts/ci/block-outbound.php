<?php
// Replaces HTTP wrappers for the contact test server.
// A request that leaves the machine is recorded and refused.
declare(strict_types=1);

if (!class_exists('BlockOutbound', false)) {
    final class BlockOutbound
    {
        public $context;

        public function stream_open(string $path, string $mode, int $options, ?string &$opened_path): bool
        {
            $log = getenv('CI_OUTBOUND_LOG');
            if (is_string($log) && $log !== '') {
                file_put_contents($log, $path . "\n", FILE_APPEND | LOCK_EX);
            }
            return false;
        }

        public function stream_read(int $count): string|false
        {
            return false;
        }

        public function stream_eof(): bool
        {
            return true;
        }

        public function stream_stat(): array|false
        {
            return false;
        }
    }
}

foreach (['http', 'https'] as $scheme) {
    if (in_array($scheme, stream_get_wrappers(), true)) {
        stream_wrapper_unregister($scheme);
    }
    stream_wrapper_register($scheme, BlockOutbound::class);
}
