module.exports={
  id:'000049_hse_epi_epc',description:'Entrega de EPI e verificações de EPC vinculadas a cadastros existentes',
  async up({run}){
    await run('ALTER TABLE hse_operacionais DROP CONSTRAINT IF EXISTS hse_operacionais_tipo_check');
    await run("ALTER TABLE hse_operacionais ADD CONSTRAINT hse_operacionais_tipo_check CHECK(tipo IN ('apr','modelo_apr','checklist','inspecao','observacao','acao','dds','pt','epi','epc'))");
    await run(`CREATE TABLE IF NOT EXISTS hse_equipamentos_vinculos (
      id BIGSERIAL PRIMARY KEY,tenant_id BIGINT NOT NULL,projeto_id BIGINT NOT NULL,registro_id BIGINT NOT NULL,versao_id BIGINT NOT NULL,
      vinculo_id BIGINT,insumo_id BIGINT REFERENCES estoque_insumos(id) ON DELETE SET NULL,ativo_id BIGINT REFERENCES almox_ferramentas(id) ON DELETE SET NULL,
      FOREIGN KEY(tenant_id,projeto_id,registro_id,versao_id) REFERENCES hse_operacional_versoes(tenant_id,projeto_id,registro_id,id),
      FOREIGN KEY(tenant_id,projeto_id,vinculo_id) REFERENCES hse_vinculos(tenant_id,projeto_id,id),
      UNIQUE(tenant_id,projeto_id,versao_id)
    )`);
    await run(`CREATE TABLE IF NOT EXISTS hse_epi_recebimentos (
      id BIGSERIAL PRIMARY KEY,tenant_id BIGINT NOT NULL,projeto_id BIGINT NOT NULL,registro_id BIGINT NOT NULL,
      usuario_id BIGINT NOT NULL REFERENCES usuarios(id),criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY(tenant_id,projeto_id,registro_id) REFERENCES hse_operacionais(tenant_id,projeto_id,id),
      UNIQUE(tenant_id,projeto_id,registro_id)
    )`);
    for(const table of ['hse_equipamentos_vinculos','hse_epi_recebimentos']){
      await run(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);await run(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
      await run(`CREATE POLICY ${table}_tenant_isolation ON ${table} USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id)) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id))`);
      await run(`CREATE INDEX ${table}_escopo ON ${table}(tenant_id,projeto_id)`);
    }
  }
};
