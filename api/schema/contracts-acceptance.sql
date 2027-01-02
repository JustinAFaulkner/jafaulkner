-- Add customer contract acceptance to an existing portal_contracts table.
-- Apply this once per environment database that already ran contracts.sql
-- before ready status and acceptance columns existed. New databases should
-- apply api/schema/contracts.sql only. The API does not run this file.
--
--   mysql -h HOST -u USER -p DATABASE < api/schema/contracts-acceptance.sql
--
-- status gains ready. Acceptance stores the typed name, time, and the
-- accepting account. Existing draft, active, and terminated rows stay as
-- they are.

ALTER TABLE portal_contracts
  MODIFY COLUMN status ENUM('draft', 'ready', 'active', 'terminated') NOT NULL DEFAULT 'draft',
  ADD COLUMN accepted_name VARCHAR(120) NULL DEFAULT NULL AFTER terminated_at,
  ADD COLUMN accepted_at TIMESTAMP NULL DEFAULT NULL AFTER accepted_name,
  ADD COLUMN accepted_account_id INT UNSIGNED NULL DEFAULT NULL AFTER accepted_at,
  ADD KEY idx_portal_contracts_accepted_account (accepted_account_id),
  ADD CONSTRAINT fk_portal_contracts_accepted_account
    FOREIGN KEY (accepted_account_id) REFERENCES portal_accounts (id);
