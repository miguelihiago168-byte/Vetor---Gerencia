module.exports = {
  id: '000052_email_pessoal',
  description: 'Caixas de e-mail particulares por usuário, preservando o legado',
  async up({
    run
  }) {
    await run(`CREATE TABLE email_accounts (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL REFERENCES tenants(id),
      owner_user_id BIGINT NOT NULL REFERENCES usuarios(id),
      provider TEXT NOT NULL DEFAULT 'custom', smtp_host TEXT NOT NULL, smtp_port INTEGER NOT NULL DEFAULT 587,
      smtp_user TEXT NOT NULL, smtp_pass_encrypted TEXT NOT NULL, from_name TEXT NOT NULL, from_email TEXT NOT NULL,
      imap_host TEXT NOT NULL DEFAULT '', imap_port INTEGER NOT NULL DEFAULT 993, imap_user TEXT NOT NULL DEFAULT '',
      imap_pass_encrypted TEXT NOT NULL DEFAULT '', imap_tls INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,last_sync_at TIMESTAMPTZ,last_sync_error TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(tenant_id,owner_user_id), UNIQUE(tenant_id,owner_user_id,id)
    )`);
    // The legacy creator may differ from the last mailbox configurator. Preserve
    // email_config in place; personal ownership requires explicit confirmation.
    await run('ALTER TABLE received_emails ADD COLUMN owner_user_id BIGINT REFERENCES usuarios(id)');
    await run('ALTER TABLE received_emails ADD COLUMN email_account_id BIGINT');
    await run("ALTER TABLE received_emails ADD COLUMN mailbox_key TEXT NOT NULL DEFAULT ''");
    await run("ALTER TABLE received_emails ADD COLUMN imap_uidvalidity TEXT NOT NULL DEFAULT ''");
    await run('ALTER TABLE received_emails ADD CONSTRAINT received_email_account_owner_fk FOREIGN KEY (tenant_id,owner_user_id,email_account_id) REFERENCES email_accounts(tenant_id,owner_user_id,id)');
    await run('DROP INDEX IF EXISTS idx_received_emails_uid');
    await run('CREATE UNIQUE INDEX idx_received_emails_personal_uid ON received_emails (tenant_id,owner_user_id,email_account_id,mailbox_key,imap_uidvalidity,imap_uid) WHERE owner_user_id IS NOT NULL');
    await run('CREATE INDEX idx_received_emails_owner ON received_emails (tenant_id,owner_user_id,received_at DESC)');
    await run('ALTER TABLE email_templates DROP CONSTRAINT IF EXISTS email_templates_tenant_id_name_key');
    await run('DROP INDEX IF EXISTS idx_email_templates_tenant_name');
    await run('CREATE UNIQUE INDEX idx_email_templates_owner_name ON email_templates (tenant_id,created_by_user_id,name)');
    await run(`CREATE TABLE email_private_files (
      id BIGSERIAL PRIMARY KEY,tenant_id BIGINT NOT NULL REFERENCES tenants(id),owner_user_id BIGINT NOT NULL REFERENCES usuarios(id),
      stored_path TEXT NOT NULL UNIQUE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    for (const table of ['email_accounts', 'email_private_files']) {
      await run(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
      await run(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
      await run(`CREATE POLICY ${table}_owner ON ${table} USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id) AND owner_user_id=NULLIF(current_setting('app.user_id',true),'')::bigint) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id) AND owner_user_id=NULLIF(current_setting('app.user_id',true),'')::bigint)`);
    }
    for (const [table, column] of [['received_emails', 'owner_user_id'], ['email_templates', 'created_by_user_id'], ['email_history', 'sender_user_id']]) {
      const system = table === 'email_history' ? ` OR (${column} IS NULL AND current_setting('app.role',true)='system_email')` : '';
      const owner = `(${column}=NULLIF(current_setting('app.user_id',true),'')::bigint${system})`;
      await run(`CREATE POLICY ${table}_private_owner ON ${table} AS RESTRICTIVE FOR ALL USING (${owner}) WITH CHECK (${owner})`);
    }
    // Same grants as other application tables, without granting the legacy
    // system configuration to the new personal endpoints.
    await run(`DO $$ DECLARE r text; BEGIN FOR r IN SELECT grantee FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name='email_history' AND privilege_type='SELECT' AND grantee<>current_user LOOP
      EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON email_accounts,email_private_files TO %I',r);
      EXECUTE format('GRANT USAGE,SELECT ON SEQUENCE email_accounts_id_seq,email_private_files_id_seq TO %I',r);
    END LOOP; END $$`);
  }
};
