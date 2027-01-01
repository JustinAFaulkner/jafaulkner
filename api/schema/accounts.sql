-- Portal company accounts. Apply this once per environment database.
-- The API does not create the table. Dev and production use different databases.
--
--   mysql -h HOST -u USER -p DATABASE < api/schema/accounts.sql
--
-- contact_email is the only client sign-in address for the company.
-- invoice_email is the Stripe customer email. It may match contact_email
-- on the same account. Neither address may match another account's
-- contact_email or invoice_email. The API enforces that cross-field rule.
-- stripe_customer_id is created with the account and stays in sync on edit.

CREATE TABLE IF NOT EXISTS portal_accounts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  company_name VARCHAR(120) NOT NULL,
  contact_name VARCHAR(120) NOT NULL,
  contact_email VARCHAR(254) NOT NULL,
  invoice_email VARCHAR(254) NOT NULL,
  stripe_customer_id VARCHAR(64) NOT NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_portal_accounts_contact_email (contact_email),
  UNIQUE KEY uq_portal_accounts_invoice_email (invoice_email),
  UNIQUE KEY uq_portal_accounts_stripe_customer (stripe_customer_id),
  KEY idx_portal_accounts_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
