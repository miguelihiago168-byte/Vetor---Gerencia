module.exports = {
  id: '000039_hse_fundacao',
  description: 'Fundacao HSE por obra, vinculos e historico documental',
  async up({ run }) {
    await run('ALTER TABLE hse_previsoes ADD COLUMN IF NOT EXISTS desativado_em TIMESTAMPTZ');
    await run('ALTER TABLE hse_previsoes ADD COLUMN IF NOT EXISTS desativado_por BIGINT REFERENCES usuarios(id)');
    await run(`CREATE TABLE hse_configuracoes_versoes (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      dados JSONB NOT NULL, criado_por BIGINT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id, projeto_id) REFERENCES projetos(tenant_id,id) ON DELETE CASCADE
    )`);
    await run(`CREATE TABLE hse_vinculos (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      origem TEXT NOT NULL CHECK(origem IN ('usuario','mao_obra')), pessoa_id BIGINT NOT NULL,
      funcao TEXT NOT NULL, empresa TEXT NOT NULL DEFAULT '', atividades JSONB NOT NULL DEFAULT '[]'::jsonb, inicio DATE NOT NULL, fim DATE,
      criado_por BIGINT NOT NULL REFERENCES usuarios(id), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK(fim IS NULL OR fim>=inicio),
      FOREIGN KEY (tenant_id, projeto_id) REFERENCES projetos(tenant_id,id) ON DELETE CASCADE,
      UNIQUE(tenant_id,projeto_id,id)
    )`);
    await run(`CREATE TABLE hse_requisitos (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      criado_por BIGINT NOT NULL REFERENCES usuarios(id), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id, projeto_id) REFERENCES projetos(tenant_id,id) ON DELETE CASCADE,
      UNIQUE(tenant_id,projeto_id,id)
    )`);
    await run(`CREATE TABLE hse_vinculo_encerramentos (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      vinculo_id BIGINT NOT NULL, fim DATE NOT NULL,
      criado_por BIGINT NOT NULL REFERENCES usuarios(id), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id,projeto_id,vinculo_id) REFERENCES hse_vinculos(tenant_id,projeto_id,id) ON DELETE CASCADE
    )`);
    await run(`CREATE TABLE hse_vinculo_perfis (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      vinculo_id BIGINT NOT NULL, funcao TEXT NOT NULL, empresa TEXT NOT NULL DEFAULT '', atividades JSONB NOT NULL DEFAULT '[]'::jsonb,
      criado_por BIGINT NOT NULL REFERENCES usuarios(id), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id,projeto_id,vinculo_id) REFERENCES hse_vinculos(tenant_id,projeto_id,id) ON DELETE CASCADE
    )`);
    await run(`CREATE TABLE hse_requisito_versoes (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      requisito_id BIGINT NOT NULL, dados JSONB NOT NULL,
      criado_por BIGINT NOT NULL REFERENCES usuarios(id), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id,projeto_id,requisito_id) REFERENCES hse_requisitos(tenant_id,projeto_id,id) ON DELETE CASCADE,
      UNIQUE(tenant_id,projeto_id,requisito_id,id)
    )`);
    await run(`CREATE TABLE hse_documentos (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      vinculo_id BIGINT NOT NULL, requisito_id BIGINT NOT NULL,
      nome TEXT NOT NULL, tipo TEXT NOT NULL, conteudo BYTEA NOT NULL,
      criado_por BIGINT NOT NULL REFERENCES usuarios(id), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id,projeto_id,vinculo_id) REFERENCES hse_vinculos(tenant_id,projeto_id,id) ON DELETE CASCADE,
      FOREIGN KEY (tenant_id,projeto_id,requisito_id) REFERENCES hse_requisitos(tenant_id,projeto_id,id) ON DELETE CASCADE,
      UNIQUE(tenant_id,projeto_id,vinculo_id,requisito_id,id)
    )`);
    await run(`CREATE TABLE hse_saude_aptidoes (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      vinculo_id BIGINT NOT NULL, situacao TEXT NOT NULL CHECK(situacao IN ('apto','restrito','inapto','nao_avaliado')),
      validade DATE, criado_por BIGINT NOT NULL REFERENCES usuarios(id), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id,projeto_id,vinculo_id) REFERENCES hse_vinculos(tenant_id,projeto_id,id) ON DELETE CASCADE
    )`);
    await run(`CREATE TABLE hse_avaliacoes (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      vinculo_id BIGINT NOT NULL, requisito_id BIGINT NOT NULL,
      requisito_versao_id BIGINT NOT NULL,
      estado TEXT NOT NULL CHECK(estado IN ('pendente','aguardando_validacao','aprovado','nao_conforme','nao_aplicavel')),
      validade DATE, referencia TEXT NOT NULL DEFAULT '', documento_id BIGINT, observacao TEXT NOT NULL DEFAULT '',
      criado_por BIGINT NOT NULL REFERENCES usuarios(id), criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY (tenant_id,projeto_id,vinculo_id) REFERENCES hse_vinculos(tenant_id,projeto_id,id) ON DELETE CASCADE,
      FOREIGN KEY (tenant_id,projeto_id,requisito_id,requisito_versao_id) REFERENCES hse_requisito_versoes(tenant_id,projeto_id,requisito_id,id) ON DELETE CASCADE,
      FOREIGN KEY (tenant_id,projeto_id,vinculo_id,requisito_id,documento_id) REFERENCES hse_documentos(tenant_id,projeto_id,vinculo_id,requisito_id,id)
    )`);
    for (const table of ['hse_configuracoes_versoes','hse_vinculos','hse_vinculo_encerramentos','hse_vinculo_perfis','hse_requisitos','hse_requisito_versoes','hse_documentos','hse_saude_aptidoes','hse_avaliacoes']) {
      await run(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
      await run(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
      await run(`CREATE POLICY ${table}_tenant_isolation ON ${table} USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id)) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id))`);
      await run(`CREATE INDEX ${table}_escopo ON ${table} (tenant_id,projeto_id)`);
    }
    await run('CREATE INDEX hse_avaliacoes_historico ON hse_avaliacoes (tenant_id,projeto_id,vinculo_id,requisito_id,criado_em DESC,id DESC)');
  }
};
