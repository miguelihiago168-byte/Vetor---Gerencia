module.exports={id:'000042_hse_risco_evidencias',description:'Evidências protegidas das avaliações de risco',async up({run}){
  await run(`CREATE TABLE hse_risco_evidencias (
    id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL, risco_id BIGINT NOT NULL,
    nome TEXT NOT NULL,tipo TEXT NOT NULL,conteudo BYTEA NOT NULL,criado_por BIGINT NOT NULL REFERENCES usuarios(id),criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY(tenant_id,projeto_id,risco_id) REFERENCES hse_riscos(tenant_id,projeto_id,id),UNIQUE(tenant_id,projeto_id,risco_id,id)
  )`);
  await run('ALTER TABLE hse_risco_evidencias ENABLE ROW LEVEL SECURITY');
  await run('ALTER TABLE hse_risco_evidencias FORCE ROW LEVEL SECURITY');
  await run('CREATE POLICY hse_risco_evidencias_tenant_isolation ON hse_risco_evidencias USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id)) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id))');
  await run('CREATE INDEX hse_risco_evidencias_escopo ON hse_risco_evidencias (tenant_id,projeto_id,risco_id)');
}};
