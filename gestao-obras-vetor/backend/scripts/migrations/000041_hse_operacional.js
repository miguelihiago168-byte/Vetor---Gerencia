module.exports={
  id:'000041_hse_operacional',
  description:'APRs, inspeções, observações e ações HSE versionadas',
  async up({run}){
    await run(`CREATE TABLE hse_operacionais (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      tipo TEXT NOT NULL CHECK(tipo IN ('apr','modelo_apr','checklist','inspecao','observacao','acao')),
      codigo TEXT NOT NULL, criado_por BIGINT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY(tenant_id,projeto_id) REFERENCES projetos(tenant_id,id),
      UNIQUE(tenant_id,projeto_id,id), UNIQUE(tenant_id,projeto_id,tipo,codigo)
    )`);
    await run(`CREATE TABLE hse_operacional_versoes (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      registro_id BIGINT NOT NULL, versao INTEGER NOT NULL, estado TEXT NOT NULL, dados JSONB NOT NULL,
      motivo TEXT NOT NULL DEFAULT '', criado_por BIGINT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY(tenant_id,projeto_id,registro_id) REFERENCES hse_operacionais(tenant_id,projeto_id,id),
      UNIQUE(tenant_id,projeto_id,registro_id,versao), UNIQUE(tenant_id,projeto_id,id), UNIQUE(tenant_id,projeto_id,registro_id,id)
    )`);
    await run(`CREATE TABLE hse_operacional_eventos (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      registro_id BIGINT NOT NULL, versao_id BIGINT NOT NULL, evento TEXT NOT NULL,
      comentario TEXT NOT NULL DEFAULT '', usuario_id BIGINT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY(tenant_id,projeto_id,registro_id) REFERENCES hse_operacionais(tenant_id,projeto_id,id),
      FOREIGN KEY(tenant_id,projeto_id,registro_id,versao_id) REFERENCES hse_operacional_versoes(tenant_id,projeto_id,registro_id,id)
    )`);
    await run(`CREATE TABLE hse_operacional_evidencias (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      registro_id BIGINT NOT NULL, item_chave TEXT NOT NULL DEFAULT '', nome TEXT NOT NULL,
      tipo TEXT NOT NULL, conteudo BYTEA NOT NULL, criado_por BIGINT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY(tenant_id,projeto_id,registro_id) REFERENCES hse_operacionais(tenant_id,projeto_id,id),
      UNIQUE(tenant_id,projeto_id,registro_id,id)
    )`);
    await run(`CREATE TABLE hse_operacional_relacoes (
      id BIGSERIAL PRIMARY KEY, tenant_id BIGINT NOT NULL, projeto_id BIGINT NOT NULL,
      origem_id BIGINT NOT NULL, origem_versao_id BIGINT NOT NULL, destino_tipo TEXT NOT NULL,
      destino_id BIGINT NOT NULL, criado_por BIGINT NOT NULL REFERENCES usuarios(id),
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY(tenant_id,projeto_id,origem_id) REFERENCES hse_operacionais(tenant_id,projeto_id,id),
      FOREIGN KEY(tenant_id,projeto_id,origem_id,origem_versao_id) REFERENCES hse_operacional_versoes(tenant_id,projeto_id,registro_id,id),
      UNIQUE(tenant_id,projeto_id,origem_versao_id,destino_tipo,destino_id)
    )`);
    for(const table of ['hse_operacionais','hse_operacional_versoes','hse_operacional_eventos','hse_operacional_evidencias','hse_operacional_relacoes']){
      await run(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
      await run(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`);
      await run(`CREATE POLICY ${table}_tenant_isolation ON ${table} USING (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id)) WITH CHECK (tenant_id=app_current_tenant_id() AND app_has_tenant_access(tenant_id))`);
      await run(`CREATE INDEX ${table}_escopo ON ${table} (tenant_id,projeto_id)`);
    }
    await run('CREATE INDEX hse_operacionais_tipo ON hse_operacionais (tenant_id,projeto_id,tipo,criado_em DESC)');
    await run('CREATE INDEX hse_operacional_versoes_estado ON hse_operacional_versoes (tenant_id,projeto_id,estado,criado_em DESC)');
    await run('CREATE INDEX hse_operacional_relacoes_destino ON hse_operacional_relacoes (tenant_id,projeto_id,destino_tipo,destino_id)');
  }
};
