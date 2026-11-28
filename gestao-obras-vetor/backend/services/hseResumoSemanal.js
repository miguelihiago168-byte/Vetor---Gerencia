const {consultarIndicadores}=require('./hseConsolidacaoPeriodo');
const {consolidar}=require('./hseOperacionalIndicadores');
const {riscosNaData}=require('./hseRiscosSnapshot');

// Deve ser chamado no mesmo snapshot de leitura do relatório semanal. Retorna
// somente totais; descrições e pessoas das ocorrências nunca saem daqui.
async function resumoHseSemanal({client,tenantId,projetoId,inicio,fim,config,incidentesDisponiveis,allQuery,getQuery}){
  const timezone=process.env.APP_TIME_ZONE || 'America/Sao_Paulo',scope=[tenantId,projetoId],flags=config.funcionalidades_etapa3 || {};
  const pessoas=await consultarIndicadores({tenantId,projetoId,inicio,fim,allQuery,getQuery});
  const registros=(await client.query(`SELECT o.id,o.tipo,o.codigo,(o.criado_em AT TIME ZONE $3)::date::text AS dia_criacao,v.estado,v.dados,
    (SELECT count(*)::int FROM hse_operacional_versoes av WHERE av.tenant_id=o.tenant_id AND av.projeto_id=o.projeto_id AND av.registro_id=o.id AND av.estado='aprovada' AND (av.criado_em AT TIME ZONE $3)::date<=$4::date) AS aprovacoes
    FROM hse_operacionais o JOIN LATERAL (SELECT estado,dados FROM hse_operacional_versoes WHERE tenant_id=o.tenant_id AND projeto_id=o.projeto_id AND registro_id=o.id AND (criado_em AT TIME ZONE $3)::date<=$4::date ORDER BY versao DESC LIMIT 1) v ON true
    WHERE o.tenant_id=$1 AND o.projeto_id=$2 AND (o.criado_em AT TIME ZONE $3)::date<=$4::date`,[...scope,timezone,fim])).rows;
  const eventos=(await client.query(`SELECT registro_id,evento,(criado_em AT TIME ZONE $3)::date::text AS dia FROM hse_operacional_eventos WHERE tenant_id=$1 AND projeto_id=$2 AND (criado_em AT TIME ZONE $3)::date<=$4::date`,[...scope,timezone,fim])).rows;
  const riscos=(await client.query(riscosNaData,[...scope,timezone,fim])).rows;
  const ultimos=(await client.query(`SELECT r.id,MAX(v.revisao) AS revisao FROM hse_riscos r LEFT JOIN hse_risco_revisoes v ON (v.tenant_id,v.projeto_id,v.risco_id)=(r.tenant_id,r.projeto_id,r.id) AND (v.criado_em AT TIME ZONE $3)::date<=$4::date WHERE r.tenant_id=$1 AND r.projeto_id=$2 AND (r.criado_em AT TIME ZONE $3)::date<=$4::date GROUP BY r.id`,[...scope,timezone,fim])).rows;
  const known=new Map(riscos.map(r=>[String(r.id),Number(r.revisao)])),historicoIndisponivel=ultimos.filter(r=>known.get(String(r.id))!==Number(r.revisao)).length;
  const metricas=consolidar(registros,eventos,riscos.filter(r=>r.estado!=='arquivada'),inicio,fim,Number(config.alerta_dias ?? 30));
  const periodo=r=>r.dados.data>=inicio && r.dados.data<=fim;
  const ocorrencias=registros.filter(r=>r.tipo==='incidente' && periodo(r));
  return {
    horas_homem:pessoas.horas,efetivo_medio:pessoas.presente?.media ?? null,
    dias_horas_com_dados:pessoas.dias_com_dados ?? 0,dias_periodo:pessoas.dias_no_periodo ?? 0,
    dds:flags.dds?registros.filter(r=>r.tipo==='dds' && periodo(r)).length:null,
    inspecoes:metricas.inspecoes.concluidas,
    inclui_incidentes:!!flags.incidentes,
    incidentes:flags.incidentes && incidentesDisponiveis?ocorrencias.length:null,
    acidentes:flags.incidentes && incidentesDisponiveis?ocorrencias.filter(r=>['acidente_com_lesao','acidente_sem_lesao'].includes(r.dados.categoria)).length:null,
    acoes_pendentes:registros.filter(r=>r.tipo==='acao' && !['concluida','cancelada'].includes(r.estado)).length,
    riscos_criticos:metricas.riscos.criticos,riscos_historico_indisponivel:historicoIndisponivel,
    ambientais:flags.ambiente && (!flags.incidentes || incidentesDisponiveis)?registros.filter(r=>r.tipo==='ambiental' && periodo(r)).length+(flags.incidentes?ocorrencias.filter(r=>r.dados.categoria==='incidente_ambiental').length:0):null
  };
}
module.exports={resumoHseSemanal};
