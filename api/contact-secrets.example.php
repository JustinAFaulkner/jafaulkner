<?php
// Copy these keys into contact-secrets.php on the server, next to contact.php.
// That file is git-ignored and is never uploaded by deploy.
// Dev and production each have their own copy. Use different portal keys in each.
//
// RESEND_API_KEY sends the sign-in mail. Full access also lets the admin
// portal read the account email quota. A sending-only key still sends mail.
//
// Generate a portal key (run it twice per environment):
//   php -r "echo base64_encode(random_bytes(32)), PHP_EOL;"
//
// PORTAL_STATE_DIR and PORTAL_CONTRACTS_DIR are absolute paths outside the
// site document root. Keep them together beside the site:
//   htdocs/jafaulkner-portal/portal-state
//   htdocs/jafaulkner-portal/portal-contracts
//   htdocs/jafaulkner-portal/portal-state-dev
//   htdocs/jafaulkner-portal/portal-contracts-dev
// Put one deny-all .htaccess in htdocs/jafaulkner-portal/.
// The state directory must be writable by PHP.
// A contract file is named with the Stripe customer id: cus_abc123.pdf
//
// PORTAL_DB_* is the MySQL or MariaDB database for company accounts.
// Create the database in the host panel, then apply api/schema/accounts.sql
// and api/schema/contracts.sql.
// Leave these empty only in the example file. A live portal with a missing
// or unreachable database returns an error and does not fall back to files
// or Stripe-only accounts. Dev and production use different databases.
// PORTAL_DB_PORT may stay empty; the API then uses 3306.

return [
    'DISCORD_WEBHOOK_URL' => '',
    'STRIPE_SECRET_KEY' => '',
    'RESEND_API_KEY' => '',
    'PORTAL_FROM_EMAIL' => '',
    'PORTAL_BASE_URL' => '',
    'PORTAL_ADMIN_EMAIL' => '',
    'PORTAL_HMAC_KEY' => '',
    'PORTAL_BOX_KEY' => '',
    'PORTAL_STATE_DIR' => '',
    'PORTAL_CONTRACTS_DIR' => '',
    'PORTAL_DB_HOST' => '',
    'PORTAL_DB_NAME' => '',
    'PORTAL_DB_USER' => '',
    'PORTAL_DB_PASSWORD' => '',
    'PORTAL_DB_PORT' => '',
];
