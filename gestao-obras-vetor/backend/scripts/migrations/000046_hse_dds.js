module.exports={
  id:'000046_hse_dds',
  description:'Participação e reconhecimento individual em DDS HSE',
  async up({run}){
    await run('ALTER TABLE hse_operacionais DROP CONSTRAINT IF EXISTS hse_operacionais_tipo_check');
    await run("ALTER TABLE hse_operacionais ADD CONSTRAINT hse_operacionais_tipo_check CHECK(tipo IN ('apr','modelo_apr','checklist','inspecao','observacao','acao','dds'))");
    await run(`CREATE TABLE IF NOT EXISTS hse_dds_participantes (
      id BIGSERIAL PRIMARY KEY,tenant_id BIGINT NOT NULL,projeto_id BIGINT NOT NULL,
      registro_id BIGINT NOT NULL,versao_id BIGINT NOT NULL,vinculo_id BIGINT NOT NULL,
      FOREIGN KEY(tenant_id,projeto_id,registro_id,versao_id) REFERENCES hse_operacional_versoes(tenant_id,projeto_id,registro_id,id),
      FOREIGN KEY(tenant_id,projeto_id,vinculo_id) REFERENCES hse_vinculos(tenant_id,projeto_id,id),
      UNIQUE(tenant_id,projeto_id,versao_id,vinculo_id), UNIQUE(tenant_id,projeto_id,id)
    )`);
    await run(`CREATE TABLE IF NOT EXISTS hse_dds_reconhecimentos (
      id BIGSERIAL PRIMARY KEY,tenant_id BIGINT NOT NULL,projeto_id BIGINT NOT NULL,
      participante_id BIGINT NOT NULL,usuario_id BIGINT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY(tenant_id,projeto_id,participante_id) REFERENCES hse_dds_participantes(tenant_id,projeto_id,id),
      UNIQUE(tenant_id,projeto_id,participante_id)
    )`);
    for(const table of ['hse_dds_participantes','hse_dds_reconhecimentos']){
      await run(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
      await run(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
      await run(`CREATE POLICY ${table}_tenant_isolation ON ${table} USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id)) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id))`);
      await run(`CREATE INDEX ${table}_escopo ON ${table}(tenant_id,projeto_id)`);
    }
  }
};
