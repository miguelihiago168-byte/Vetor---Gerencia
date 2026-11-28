module.exports={
  id:'000051_hse_incidentes_rls',description:'Restrição de incidentes HSE no PostgreSQL por pessoa e obra',
  async up({run}){
    // Além do isolamento por tenant, a configuração mais recente da obra deve
    // habilitar incidentes e autorizar explicitamente o usuário da sessão.
    const allowed=`tipo <> 'incidente' OR COALESCE((SELECT (c.dados->'funcionalidades_etapa3'->>'incidentes')='true' AND (c.dados->'autorizados_incidentes') @> jsonb_build_array(NULLIF(current_setting('app.user_id',true),'')::bigint) FROM hse_configuracoes_versoes c WHERE c.tenant_id=hse_operacionais.tenant_id AND c.projeto_id=hse_operacionais.projeto_id ORDER BY c.criado_em DESC,c.id DESC LIMIT 1),false)`;
    await run(`CREATE POLICY hse_operacionais_incidente_restrito ON hse_operacionais AS RESTRICTIVE FOR ALL USING (${allowed}) WITH CHECK (${allowed})`);
    for(const table of ['hse_operacional_versoes','hse_operacional_eventos','hse_operacional_evidencias','hse_ocorrencia_pessoas']){
      const parent=`EXISTS (SELECT 1 FROM hse_operacionais o WHERE o.tenant_id=${table}.tenant_id AND o.projeto_id=${table}.projeto_id AND o.id=${table}.registro_id)`;
      await run(`CREATE POLICY ${table}_incidente_restrito ON ${table} AS RESTRICTIVE FOR ALL USING (${parent}) WITH CHECK (${parent})`);
    }
  }
};
