module.exports={
  id:'000050_hse_ocorrencias_ambiente',description:'Ocorrências HSE, pessoas envolvidas e registros ambientais',
  async up({run}){
    await run('ALTER TABLE hse_operacionais DROP CONSTRAINT IF EXISTS hse_operacionais_tipo_check');
    await run("ALTER TABLE hse_operacionais ADD CONSTRAINT hse_operacionais_tipo_check CHECK(tipo IN ('apr','modelo_apr','checklist','inspecao','observacao','acao','dds','pt','epi','epc','incidente','ambiental','residuo'))");
    await run(`CREATE TABLE IF NOT EXISTS hse_ocorrencia_pessoas (
      id BIGSERIAL PRIMARY KEY,tenant_id BIGINT NOT NULL,projeto_id BIGINT NOT NULL,registro_id BIGINT NOT NULL,versao_id BIGINT NOT NULL,vinculo_id BIGINT NOT NULL,
      FOREIGN KEY(tenant_id,projeto_id,registro_id,versao_id) REFERENCES hse_operacional_versoes(tenant_id,projeto_id,registro_id,id),
      FOREIGN KEY(tenant_id,projeto_id,vinculo_id) REFERENCES hse_vinculos(tenant_id,projeto_id,id),
      UNIQUE(tenant_id,projeto_id,versao_id,vinculo_id)
    )`);
    await run('ALTER TABLE hse_ocorrencia_pessoas ENABLE ROW LEVEL SECURITY');await run('ALTER TABLE hse_ocorrencia_pessoas FORCE ROW LEVEL SECURITY');
    await run('CREATE POLICY hse_ocorrencia_pessoas_tenant_isolation ON hse_ocorrencia_pessoas USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id)) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id))');
    await run('CREATE INDEX hse_ocorrencia_pessoas_escopo ON hse_ocorrencia_pessoas(tenant_id,projeto_id,registro_id)');
  }
};
