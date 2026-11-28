module.exports = {
  id: '000040_hse_riscos',
  description: 'Inventario HSE e metodologias de risco versionadas por obra',
  async up({ run }) {
    await run(`CREATE TABLE hse_metodologias_risco (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      versao INTEGER NOT NULL, dados JSONB NOT NULL, criado_por BIGINT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id,projeto_id) REFERENCES projetos(tenant_id,id),
      UNIQUE(tenant_id,projeto_id,versao), UNIQUE(tenant_id,projeto_id,id)
    )`);
    await run(`CREATE TABLE hse_riscos (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      codigo TEXT NOT NULL, criado_por BIGINT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id,projeto_id) REFERENCES projetos(tenant_id,id),
      UNIQUE(tenant_id,projeto_id,codigo), UNIQUE(tenant_id,projeto_id,id)
    )`);
    await run(`CREATE TABLE hse_risco_revisoes (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      risco_id BIGINT NOT NULL, revisao INTEGER NOT NULL, metodologia_id BIGINT NOT NULL,
      estado TEXT NOT NULL CHECK(estado IN ('rascunho','aguardando_revisao','aguardando_aprovacao','aprovada','substituida','arquivada')),
      dados JSONB NOT NULL, motivo TEXT NOT NULL DEFAULT '', criado_por BIGINT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(), atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id,projeto_id,risco_id) REFERENCES hse_riscos(tenant_id,projeto_id,id),
      FOREIGN KEY (tenant_id,projeto_id,metodologia_id) REFERENCES hse_metodologias_risco(tenant_id,projeto_id,id),
      UNIQUE(tenant_id,projeto_id,risco_id,revisao), UNIQUE(tenant_id,projeto_id,id)
    )`);
    await run(`CREATE TABLE hse_risco_historico (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      revisao_id BIGINT NOT NULL, evento TEXT NOT NULL, comentario TEXT NOT NULL DEFAULT '',
      usuario_id BIGINT NOT NULL REFERENCES usuarios(id), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id,projeto_id,revisao_id) REFERENCES hse_risco_revisoes(tenant_id,projeto_id,id)
    )`);
    for (const table of ['hse_metodologias_risco','hse_riscos','hse_risco_revisoes','hse_risco_historico']) {
      await run(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
      await run(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
      await run(`CREATE POLICY ${table}_tenant_isolation ON ${table} USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id)) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id))`);
      await run(`CREATE INDEX ${table}_escopo ON ${table} (tenant_id,projeto_id)`);
    }
    await run('CREATE INDEX hse_risco_revisoes_estado ON hse_risco_revisoes (tenant_id,projeto_id,estado,atualizado_em DESC)');
  }
};
