module.exports={id:'000044_hse_risco_eap',description:'Vínculos versionados entre riscos e atividades da EAP',async up({run}){
  await run('CREATE UNIQUE INDEX IF NOT EXISTS atividades_eap_escopo_id_hse ON atividades_eap (tenant_id,projeto_id,id)');
  await run('ALTER TABLE hse_risco_revisoes ADD CONSTRAINT hse_risco_revisoes_escopo_risco_id UNIQUE (tenant_id,projeto_id,risco_id,id)');
  await run(`CREATE TABLE hse_risco_eap_links (
    id BIGSERIAL PRIMARY KEY,tenant_id BIGINT NOT NULL,projeto_id BIGINT NOT NULL,risco_id BIGINT NOT NULL,revisao_id BIGINT NOT NULL,
    atividade_id BIGINT,atividade_snapshot JSONB NOT NULL,criado_por BIGINT NOT NULL REFERENCES usuarios(id),criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id,projeto_id,risco_id,revisao_id) REFERENCES hse_risco_revisoes(tenant_id,projeto_id,risco_id,id),
    FOREIGN KEY (atividade_id) REFERENCES atividades_eap(id) ON DELETE SET NULL,
    FOREIGN KEY (tenant_id,projeto_id,atividade_id) REFERENCES atividades_eap(tenant_id,projeto_id,id),
    UNIQUE(tenant_id,projeto_id,revisao_id,atividade_id)
  )`);
  await run('ALTER TABLE hse_risco_eap_links ENABLE ROW LEVEL SECURITY');
  await run('ALTER TABLE hse_risco_eap_links FORCE ROW LEVEL SECURITY');
  await run('CREATE POLICY hse_risco_eap_links_tenant_isolation ON hse_risco_eap_links USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id)) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id))');
  await run('CREATE INDEX hse_risco_eap_links_atividade ON hse_risco_eap_links (tenant_id,projeto_id,atividade_id)');
}};
