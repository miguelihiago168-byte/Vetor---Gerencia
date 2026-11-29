module.exports = {
  id: '000053_email_legado_interno',
  description: 'Reserva a configuração de e-mail legada aos fluxos internos',
  async up({
    run
  }) {
    await run(`CREATE POLICY email_config_legacy_system_only ON email_config AS RESTRICTIVE FOR ALL
      USING (current_setting('app.role',true)='system_email')
      WITH CHECK (current_setting('app.role',true)='system_email')`);
  }
};
