module.exports={
  id:'000047_hse_permissoes_trabalho',description:'Permissões de trabalho e vínculo versionado com APR',
  async up({run}){
    await run('ALTER TABLE hse_operacionais DROP CONSTRAINT IF EXISTS hse_operacionais_tipo_check');
    await run("ALTER TABLE hse_operacionais ADD CONSTRAINT hse_operacionais_tipo_check CHECK(tipo IN ('apr','modelo_apr','checklist','inspecao','observacao','acao','dds','pt'))");
    await run(`CREATE TABLE IF NOT EXISTS hse_pt_apr_links (
      id BIGSERIAL PRIMARY KEY,tenant_id BIGINT NOT NULL,projeto_id BIGINT NOT NULL,
      pt_id BIGINT NOT NULL,pt_versao_id BIGINT NOT NULL,apr_id BIGINT NOT NULL,apr_versao_id BIGINT NOT NULL,
      FOREIGN KEY(tenant_id,projeto_id,pt_id,pt_versao_id) REFERENCES hse_operacional_versoes(tenant_id,projeto_id,registro_id,id),
      FOREIGN KEY(tenant_id,projeto_id,apr_id,apr_versao_id) REFERENCES hse_operacional_versoes(tenant_id,projeto_id,registro_id,id),
      UNIQUE(tenant_id,projeto_id,pt_versao_id)
    )`);
    await run('ALTER TABLE hse_pt_apr_links ENABLE ROW LEVEL SECURITY');
    await run('ALTER TABLE hse_pt_apr_links FORCE ROW LEVEL SECURITY');
    await run('CREATE POLICY hse_pt_apr_links_tenant_isolation ON hse_pt_apr_links USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id)) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id))');
    await run('CREATE INDEX hse_pt_apr_links_escopo ON hse_pt_apr_links(tenant_id,projeto_id,apr_id)');
  }
};
