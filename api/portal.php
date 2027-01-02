<?php
// Client portal. Stripe is the invoice ledger. Company accounts and
// contracts live in MySQL or MariaDB. This file signs people in, lists
// invoices, and serves contracts. Card data stays on Stripe.
// Secrets live in contact-secrets.php, which is never deployed.
// See contact-secrets.example.php for the keys this file expects.

declare(strict_types=1);

require_once __DIR__ . '/lib/portal_lib.php';

portal_main(__DIR__);
