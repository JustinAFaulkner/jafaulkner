-- Portal contracts. Apply this after api/schema/accounts.sql, once per environment database.
-- The API does not create the table. Dev and production use different databases.
-- Existing databases that already have portal_contracts need
-- api/schema/contracts-acceptance.sql instead of re-applying this file.
--
--   mysql -h HOST -u USER -p DATABASE < api/schema/contracts.sql
--
-- A customer may have more than one contract. Party names and emails are
-- snapshotted onto the contract. Rates are stored in cents. Governing law
-- is Tennessee. status is draft, ready, active, or terminated. Drafts are
-- visible only to the admin. Marking a draft ready is the admin sign-off
-- and makes the contract visible to the signed-in customer. Customer
-- acceptance stores the typed name, time, and accepting account, then
-- marks the contract active. A contract marked active is not shown as
-- active on or after end_date.

CREATE TABLE IF NOT EXISTS portal_contracts (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  account_id INT UNSIGNED NOT NULL,
  template_id VARCHAR(64) NOT NULL,
  status ENUM('draft', 'ready', 'active', 'terminated') NOT NULL DEFAULT 'draft',
  company_name VARCHAR(120) NOT NULL,
  contact_name VARCHAR(120) NOT NULL,
  contact_email VARCHAR(254) NOT NULL,
  provider_name VARCHAR(120) NOT NULL,
  provider_email VARCHAR(254) NOT NULL,
  effective_date DATE NOT NULL,
  end_date DATE NOT NULL,
  governing_law VARCHAR(64) NOT NULL DEFAULT 'Tennessee',
  hosting ENUM('self', 'provider') NOT NULL,
  domain_choice ENUM('self', 'managed') NOT NULL,
  project_payment ENUM('upfront', 'on_delivery', 'split') NOT NULL,
  refresh_cents INT UNSIGNED NOT NULL,
  hosting_cents INT UNSIGNED NOT NULL,
  domain_cents INT UNSIGNED NOT NULL,
  hourly_cents INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  activated_at TIMESTAMP NULL DEFAULT NULL,
  terminated_at TIMESTAMP NULL DEFAULT NULL,
  accepted_name VARCHAR(120) NULL DEFAULT NULL,
  accepted_at TIMESTAMP NULL DEFAULT NULL,
  accepted_account_id INT UNSIGNED NULL DEFAULT NULL,
  PRIMARY KEY (id),
  KEY idx_portal_contracts_account (account_id),
  KEY idx_portal_contracts_status (status),
  KEY idx_portal_contracts_accepted_account (accepted_account_id),
  CONSTRAINT fk_portal_contracts_account
    FOREIGN KEY (account_id) REFERENCES portal_accounts (id),
  CONSTRAINT fk_portal_contracts_accepted_account
    FOREIGN KEY (accepted_account_id) REFERENCES portal_accounts (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
