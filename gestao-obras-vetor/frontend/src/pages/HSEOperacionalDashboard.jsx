import React, { useEffect, useState } from 'react';
import { BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { ShieldCheck, ClipboardList, ListChecks, FileText, ArrowUpRight, AlertTriangle } from 'lucide-react';
import api from '../services/api';

const pct = value => value == null ? 'Sem dados' : `${value.toFixed(1)}%`;
const destination = type => ({ risco: 'riscos', inspecao: 'inspecoes', epc: 'equipamentos' })[type] || 'acoes';

function MetricLink({ title, value, description, Icon, attention, onClick, action }) {
  return <button type="button" className="hse-metric-link" data-attention={attention || undefined} onClick={onClick}>
    <span className="hse-metric-icon"><Icon size={20} aria-hidden="true" /></span>
    <span className="hse-metric-copy"><span className="hse-metric-title">{title}</span><strong>{value ?? 'Sem dados'}</strong><span>{description}</span><span className="hse-metric-action">{action}<ArrowUpRight size={14} aria-hidden="true" /></span></span>
  </button>;
}

export default function HSEOperacionalDashboard({ projetoId, onNavigate, inicio, fim, canSeeIncidentes }) {
  const [data, setData] = useState(null), [error, setError] = useState('');
  const [showAllAlerts, setShowAllAlerts] = useState(false);
  useEffect(() => {
    let active = true;
    setData(null); setError(''); setShowAllAlerts(false);
    if (!inicio || !fim || inicio > fim) return;
    api.get(`/hse/operacional/${projetoId}/indicadores`, { params: { inicio, fim } })
      .then(response => { if (active) setData(response.data); })
      .catch(e => { if (active) setError(e.response?.data?.erro || 'Não foi possível carregar os indicadores operacionais.'); });
    return () => { active = false; };
  }, [projetoId, inicio, fim]);

  return <section className="hse-prevention">
    <div className="hse-section-heading"><div><span className="hse-eyebrow">Segurança em campo</span><h2>Prevenção e acompanhamento</h2><p>Situação na data final do período. Selecione um indicador para abrir os registros.</p></div></div>
    {error && <p role="alert" className="hse-message hse-message-error">{error}</p>}
    {!data && !error && inicio && fim && inicio <= fim && <p role="status">Carregando os indicadores de prevenção…</p>}
    {data && <>
      <div className="hse-operational-metrics">
        <MetricLink Icon={ShieldCheck} title="Riscos avaliados" value={data.riscos.avaliados} attention={data.riscos.criticos > 0} description={`${data.riscos.altos} altos · ${data.riscos.criticos} críticos`} action="Ver riscos" onClick={() => onNavigate('riscos')} />
        <MetricLink Icon={FileText} title="APRs aprovadas" value={data.apr.aprovadas} description={`${data.apr.aguardando_aprovacao} aguardando aprovação`} action="Ver APRs" onClick={() => onNavigate('apr')} />
        <MetricLink Icon={ClipboardList} title="Inspeções pendentes" value={data.inspecoes.pendentes} attention={data.inspecoes.com_desvios > 0} description={`${data.inspecoes.concluidas} concluídas · ${data.inspecoes.com_desvios} com desvios`} action="Ver inspeções" onClick={() => onNavigate('inspecoes')} />
        <MetricLink Icon={ListChecks} title="Ações vencidas" value={data.acoes.vencidas} attention={data.acoes.vencidas > 0} description={`${data.acoes.abertas} abertas · ${data.acoes.aguardando_verificacao} para verificar`} action="Ver ações" onClick={() => onNavigate('acoes')} />
      </div>
      <section className="hse-card hse-alert-panel">
        <div className="hse-card-heading"><div><h3><AlertTriangle size={18} aria-hidden="true" />Alertas operacionais <span className="hse-count">{data.alertas.length}</span></h3><p>Registros que precisam de acompanhamento.</p></div></div>
        {data.alertas.length ? <ul className="hse-alert-list">{(showAllAlerts ? data.alertas : data.alertas.slice(0, 4)).map(alert => <li key={`${alert.tipo}-${alert.id}`}>
          <button type="button" onClick={() => onNavigate(destination(alert.tipo), alert.id)}><span><strong>{alert.codigo}</strong><span>{alert.motivo}</span></span><span className="hse-alert-due">{alert.prazo ? alert.prazo.split('-').reverse().join('/') : 'Abrir registro'}<ArrowUpRight size={15} aria-hidden="true" /></span></button>
        </li>)}</ul> : <p className="hse-quiet-state">Nenhum alerta identificado nos registros disponíveis.</p>}
        {data.alertas.length > 4 && <button className="hse-action" type="button" onClick={() => setShowAllAlerts(!showAllAlerts)}>{showAllAlerts ? 'Mostrar menos' : `Ver os ${data.alertas.length} alertas`}</button>}
        <small>Ausência de inspeções não significa ausência de riscos.</small>
      </section>
      <details className="hse-details-group hse-operational-breakdown"><summary>Mais indicadores e gráficos</summary>
        <div className="hse-rate-grid">
          <section className="hse-card hse-rate"><h3>Itens avaliados conformes</h3><strong>{pct(data.indicadores.conformidade.percentual)}</strong><p>{data.indicadores.conformidade.conformes} conformes / {data.indicadores.conformidade.conformes + data.indicadores.conformidade.nao_conformes} avaliados</p><small>Não verificados: {data.indicadores.conformidade.nao_verificados}</small>{data.indicadores.conformidade.nao_verificados > 0 && <p>Há itens não verificados; a inspeção não é integralmente conforme.</p>}</section>
          <section className="hse-card hse-rate"><h3>Plano de inspeções no prazo</h3><strong>{pct(data.indicadores.plano_inspecoes.percentual)}</strong><p>{data.indicadores.plano_inspecoes.concluidas_no_prazo} de {data.indicadores.plano_inspecoes.planejadas} planejadas</p></section>
          <section className="hse-card hse-rate"><h3>Encerramento de ações</h3><strong>{pct(data.indicadores.encerramento_acoes.percentual)}</strong><p>{data.indicadores.encerramento_acoes.encerradas} de {data.indicadores.encerramento_acoes.elegiveis} elegíveis</p><small>Abertas no início ou durante o período, excluídas as canceladas.</small></section>
        </div>
        <div className="hse-indicator-grid">
          <section className="hse-card"><h3>Riscos e APRs</h3><p>Riscos aguardando revisão: {data.riscos.aguardando_revisao}</p><p>APRs em elaboração ou revisão: {data.apr.em_revisao} · Substituídas: {data.apr.substituidas}</p><small>A aplicabilidade da APR deve ser conferida para a atividade e o período.</small>{data.riscos.historico_indisponivel > 0 && <p>Histórico completo indisponível para {data.riscos.historico_indisponivel} avaliação(ões) nesta data; pode ser exibida uma revisão anterior.</p>}</section>
          <section className="hse-card"><h3>Inspeções, observações e ações</h3><p>Inspeções planejadas: {data.inspecoes.planejadas} · Extraordinárias: {data.inspecoes.extraordinarias}</p><p>Observações: {data.observacoes.total} · Críticas: {data.observacoes.criticas} · Abertas: {data.observacoes.abertas} · Encerradas: {data.observacoes.encerradas}</p><p>Ações em andamento: {data.acoes.em_andamento} · Concluídas: {data.acoes.concluidas}</p></section>
          {(data.dds || data.pt) && <section className="hse-card"><h3>Rotina de segurança</h3>{data.dds && <p><button className="hse-action" onClick={() => onNavigate('dds')}>DDS realizados no período: {data.dds.total}</button></p>}{data.pt && <p><button className="hse-action" onClick={() => onNavigate('pt')}>Permissões vigentes na data de referência: {data.pt.vigentes}</button></p>}</section>}
          {(data.ocorrencias || data.ambiente) && <section className="hse-card"><h3>Ocorrências e meio ambiente</h3>{data.ocorrencias && <p>{canSeeIncidentes ? <button className="hse-action" onClick={() => onNavigate('incidentes')}>Incidentes e acidentes</button> : 'Incidentes e acidentes'}: {data.ocorrencias.total ?? 'Acesso restrito'} · Acidentes: {data.ocorrencias.acidentes ?? 'Acesso restrito'}</p>}{data.ambiente && <p><button className="hse-action" onClick={() => onNavigate('ambiente')}>Ocorrências ambientais: {data.ambiente.ocorrencias} · Resíduos: {data.ambiente.residuos}</button></p>}</section>}
        </div>
        <div className="hse-indicator-grid">
          <section className="hse-card"><h3>Distribuição dos riscos iniciais</h3>{data.riscos.distribuicao.length ? <div className="hse-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data.riscos.distribuicao} dataKey="total" nameKey="nome" isAnimationActive={false}>{data.riscos.distribuicao.map(item => <Cell key={item.nome} fill={({ baixo: '#008c95', moderado: '#d1a42f', alto: '#d77931', critico: '#b64242' })[item.nivel] || '#608795'} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></div> : <p>Sem avaliações no período.</p>}</section>
          <section className="hse-card"><h3>Inspeções concluídas por data</h3>{data.inspecoes.serie.length ? <div className="hse-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.inspecoes.serie}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="data" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="total" fill="#008c95" isAnimationActive={false} /></BarChart></ResponsiveContainer></div> : <p>Nenhuma inspeção concluída no período.</p>}</section>
        </div>
      </details>
    </>}
  </section>;
}
