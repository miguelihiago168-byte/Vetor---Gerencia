const { avaliarVinculo,resumirConformidade,normalizar }=require('./hseConformidade');
const { consolidar }=require('./hseIndicadores');

// Consultas injetadas permitem reutilizar a consolidacao num snapshot de banco
// do Relatorio Semanal sem modificar o PDF ou abrir uma transacao paralela.
async function consultarConformidade({tenantId,projetoId,data,empresa='',funcao='',allQuery,getQuery}) {
  const tz=process.env.APP_TIME_ZONE || 'America/Sao_Paulo', scope=[tenantId,projetoId];
  const vinculos=await allQuery(`SELECT v.*,COALESCE(e.fim,v.fim) AS fim,COALESCE(p.funcao,v.funcao) AS funcao,COALESCE(p.empresa,v.empresa) AS empresa,COALESCE(p.atividades,v.atividades) AS atividades,CASE WHEN v.origem='usuario' THEN u.nome ELSE m.nome END AS nome FROM hse_vinculos v
    LEFT JOIN usuarios u ON v.origem='usuario' AND u.id=v.pessoa_id LEFT JOIN mao_obra_direta m ON v.origem='mao_obra' AND m.id=v.pessoa_id AND m.tenant_id=v.tenant_id
    LEFT JOIN LATERAL (SELECT fim FROM hse_vinculo_encerramentos WHERE tenant_id=v.tenant_id AND projeto_id=v.projeto_id AND vinculo_id=v.id AND criado_em < ((?::date+1)::timestamp AT TIME ZONE ?) ORDER BY criado_em DESC,id DESC LIMIT 1) e ON true
    LEFT JOIN LATERAL (SELECT funcao,empresa,atividades FROM hse_vinculo_perfis WHERE tenant_id=v.tenant_id AND projeto_id=v.projeto_id AND vinculo_id=v.id AND criado_em < ((?::date+1)::timestamp AT TIME ZONE ?) ORDER BY criado_em DESC,id DESC LIMIT 1) p ON true
    WHERE v.tenant_id=? AND v.projeto_id=? AND v.inicio<=? AND (COALESCE(e.fim,v.fim) IS NULL OR COALESCE(e.fim,v.fim)>=?) AND v.criado_em < ((?::date+1)::timestamp AT TIME ZONE ?)`,[data,tz,data,tz,...scope,data,data,data,tz]);
  const requisitos=await allQuery(`SELECT r.id,rv.id AS versao_id,rv.dados FROM hse_requisitos r JOIN LATERAL (SELECT id,dados FROM hse_requisito_versoes WHERE tenant_id=r.tenant_id AND projeto_id=r.projeto_id AND requisito_id=r.id AND criado_em < ((?::date+1)::timestamp AT TIME ZONE ?) ORDER BY criado_em DESC,id DESC LIMIT 1) rv ON true WHERE r.tenant_id=? AND r.projeto_id=?`,[data,tz,...scope]);
  const avaliacoes=await allQuery(`SELECT DISTINCT ON (vinculo_id,requisito_id,requisito_versao_id) * FROM hse_avaliacoes WHERE tenant_id=? AND projeto_id=? AND criado_em < ((?::date+1)::timestamp AT TIME ZONE ?) ORDER BY vinculo_id,requisito_id,requisito_versao_id,criado_em DESC,id DESC`,[...scope,data,tz]);
  const reqs=requisitos.map(r=>({id:r.id,versao_id:r.versao_id,...r.dados}));
  const avaliacoesPorChave=new Map(avaliacoes.map(a=>[`${a.vinculo_id}:${a.requisito_id}:${a.requisito_versao_id}`,a]));
  const pessoas=vinculos.filter(v=>(!empresa || normalizar(v.empresa)===normalizar(empresa)) && (!funcao || normalizar(v.funcao)===normalizar(funcao))).map(v=>({...v,...avaliarVinculo(v,reqs,avaliacoesPorChave,data)}));
  const settings=await getQuery('SELECT dados FROM hse_configuracoes_versoes WHERE tenant_id=? AND projeto_id=? AND criado_em < ((?::date+1)::timestamp AT TIME ZONE ?) ORDER BY criado_em DESC,id DESC LIMIT 1',[...scope,data,tz]);
  const resumo=resumirConformidade(pessoas,data,settings?.dados?.alerta_dias ?? 30,settings?.dados?.alerta_critico_dias ?? 0,settings?.dados?.responsavel_id ?? null);
  if(settings?.dados?.funcionalidades_etapa3?.treinamentos){const detalhes=pessoas.flatMap(p=>p.detalhes).filter(d=>/trein|capacit|habilita/.test(normalizar(d.requisito.categoria).normalize('NFD').replace(/[\u0300-\u036f]/g,'')) && d.situacao!=='nao_aplicavel');resumo.treinamentos={aplicaveis:detalhes.length,pendentes:detalhes.filter(d=>['pendente','vencido','aguardando_validacao','nao_conforme'].includes(d.situacao)).length,nao_avaliados:detalhes.filter(d=>d.situacao==='nao_avaliado').length};}
  return {data,pessoas,resumo};
}

async function consultarIndicadores({tenantId,projetoId,inicio,fim,empresa='',funcao='',allQuery,getQuery}) {
  const scope=[tenantId,projetoId],tz=process.env.APP_TIME_ZONE || 'America/Sao_Paulo';
  const count=Math.round((Date.parse(`${fim}T00:00:00Z`)-Date.parse(`${inicio}T00:00:00Z`))/86400000)+1;
  const anteriorFim=new Date(Date.parse(`${inicio}T00:00:00Z`)-86400000).toISOString().slice(0,10);
  const anteriorInicio=new Date(Date.parse(`${inicio}T00:00:00Z`)-count*86400000).toISOString().slice(0,10);
  const previsoes=await allQuery(`SELECT funcao,empresa,quantidade,inicio,fim,(criado_em AT TIME ZONE ?)::date AS criado_dia,
    (desativado_em AT TIME ZONE ?)::date AS desativado_dia,(NOT ativa AND desativado_em IS NULL) AS desativacao_desconhecida,
    (SELECT (applied_at AT TIME ZONE ?)::date FROM schema_migrations WHERE id='000039_hse_fundacao') AS marco_dia
    FROM hse_previsoes WHERE tenant_id=? AND projeto_id=? AND inicio<=? AND fim>=?`,[tz,tz,tz,...scope,fim,inicio]);
  const vinculos=await allQuery(`SELECT v.*, (v.criado_em AT TIME ZONE ?)::date AS registrado_dia,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('dia',(e.criado_em AT TIME ZONE ?)::date,'fim',e.fim) ORDER BY e.criado_em,e.id)
      FROM hse_vinculo_encerramentos e WHERE e.tenant_id=v.tenant_id AND e.projeto_id=v.projeto_id AND e.vinculo_id=v.id), '[]'::jsonb) AS encerramentos,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('dia',(p.criado_em AT TIME ZONE ?)::date,'funcao',p.funcao,'empresa',p.empresa,'atividades',p.atividades) ORDER BY p.criado_em,p.id)
      FROM hse_vinculo_perfis p WHERE p.tenant_id=v.tenant_id AND p.projeto_id=v.projeto_id AND p.vinculo_id=v.id), '[]'::jsonb) AS perfis
    FROM hse_vinculos v WHERE v.tenant_id=? AND v.projeto_id=? AND v.inicio<=? AND (v.fim IS NULL OR v.fim>=?) AND v.criado_em < ((?::date+1)::timestamp AT TIME ZONE ?)`,[tz,tz,tz,...scope,fim,anteriorInicio,fim,tz]);
  const sqlRdo='SELECT id,data_relatorio,status,mao_obra_detalhada,intervalo_almoco_inicio,intervalo_almoco_fim FROM rdos WHERE tenant_id=? AND projeto_id=? AND data_relatorio>=? AND data_relatorio<=? ORDER BY data_relatorio,id';
  const rdos=await allQuery(sqlRdo,[...scope,inicio,fim]);
  const anteriores=await allQuery(sqlRdo,[...scope,anteriorInicio,anteriorFim]);
  const pessoasTenant=await allQuery("SELECT 'u:' || usuario_id::text AS identidade FROM usuario_tenants WHERE tenant_id=? UNION SELECT 'm:' || id::text FROM mao_obra_direta WHERE tenant_id=?",[tenantId,tenantId]);
  const settings=await getQuery('SELECT dados FROM hse_configuracoes_versoes WHERE tenant_id=? AND projeto_id=? AND criado_em < ((?::date+1)::timestamp AT TIME ZONE ?) ORDER BY criado_em DESC,id DESC LIMIT 1',[...scope,fim,tz]);
  const categoriasHh=settings?.dados?.categorias_hh || ['Direta','Indireta','Terceiros'];
  const identidadesPermitidas=new Set(pessoasTenant.map(p=>p.identidade));
  const dados=consolidar({inicio,fim,previsoes,vinculos,rdos,empresa,funcao,identidadesPermitidas,categoriasHh});
  dados.planejamento_historico_indisponivel=dados.serie.some(d=>d.planejamento_incompleto);
  const nomesFuncoes=new Map();
  const incluir=entry=>{const nome=String(entry.funcao || '').trim(); if(nome && (!funcao || normalizar(nome)===normalizar(funcao)) && (!empresa || normalizar(entry.empresa)===normalizar(empresa))) nomesFuncoes.set(normalizar(nome),nome);};
  previsoes.forEach(incluir);
  vinculos.forEach(v=>{incluir(v);(v.perfis || []).forEach(incluir);});
  for (const rdo of rdos) {
    let pessoas=rdo.mao_obra_detalhada; try { if(typeof pessoas==='string') pessoas=JSON.parse(pessoas); } catch { pessoas=[]; }
    if(Array.isArray(pessoas)) pessoas.forEach(incluir);
  }
  dados.funcoes=[...nomesFuncoes.values()].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(nome=>{
    const lista=consolidar({inicio,fim,previsoes,vinculos,rdos,empresa,funcao:nome,identidadesPermitidas,categoriasHh}); const ultimo=lista.serie.at(-1);
    const diferenca=ultimo.planejado!==null && ultimo.mobilizado!==null ? ultimo.mobilizado-ultimo.planejado : null;
    return {funcao:nome,planejado:ultimo.planejado,mobilizado:ultimo.mobilizado,presente:ultimo.presente,diferenca,desvio_percentual:diferenca!==null && ultimo.planejado>0 ? diferenca/ultimo.planejado*100 : null};
  });
  const anterior=consolidar({inicio:anteriorInicio,fim:anteriorFim,previsoes:[],vinculos,rdos:anteriores,empresa,funcao,identidadesPermitidas,categoriasHh});
  return {...dados,horas_periodo_anterior:anterior.horas,periodo_anterior:{inicio:anteriorInicio,fim:anteriorFim},origem_horas:`RDO aprovado; apontamentos individuais validos; categorias: ${categoriasHh.join(', ')}`,filtros:{inicio,fim,empresa,funcao}};
}

async function consolidarHsePeriodo(options) {
  const indicadores=await consultarIndicadores(options);
  const conformidade=await consultarConformidade({...options,data:options.fim});
  return {inicio:options.inicio,fim:options.fim,efetivo_planejado:indicadores.planejado.media,
    efetivo_medio_mobilizado:indicadores.mobilizado.media,efetivo_presente:indicadores.presente.media,
    horas_homem:indicadores.horas,conformidade:conformidade.resumo.percentual,
    requisitos_vencidos:conformidade.resumo.alertas.filter(a=>a.situacao==='vencido').length,
    alertas_relevantes:conformidade.resumo.alertas,indicadores,conformidade_detalhada:conformidade};
}
module.exports={consultarConformidade,consultarIndicadores,consolidarHsePeriodo};
