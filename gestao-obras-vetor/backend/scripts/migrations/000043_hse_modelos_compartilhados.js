module.exports={id:'000043_hse_modelos_compartilhados',description:'Modelos HSE compartilhados no tenant',async up({run}){
  await run(`CREATE TABLE hse_modelos_compartilhados (
    id BIGSERIAL PRIMARY KEY,tenant_id BIGINT NOT NULL REFERENCES tenants(id),
    tipo TEXT NOT NULL CHECK(tipo IN ('modelo_apr','checklist')),dados JSONB NOT NULL,
    criado_por BIGINT NOT NULL REFERENCES usuarios(id),criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    arquivado BOOLEAN NOT NULL DEFAULT FALSE,arquivado_por BIGINT REFERENCES usuarios(id),arquivado_em TIMESTAMPTZ,UNIQUE(tenant_id,id)
  )`);
  await run('ALTER TABLE hse_modelos_compartilhados ENABLE ROW LEVEL SECURITY');
  await run('ALTER TABLE hse_modelos_compartilhados FORCE ROW LEVEL SECURITY');
  await run('CREATE POLICY hse_modelos_compartilhados_tenant_isolation ON hse_modelos_compartilhados USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id)) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id))');
  await run('CREATE INDEX hse_modelos_compartilhados_tenant ON hse_modelos_compartilhados (tenant_id,tipo,criado_em DESC)');
}};
