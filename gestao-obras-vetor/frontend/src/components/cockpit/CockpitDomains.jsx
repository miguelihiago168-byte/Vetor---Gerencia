import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { ArrowUpRight, CalendarDays, ClipboardCheck, HardHat, Mail, MessageSquare, PackageCheck, Boxes, Activity } from 'lucide-react';
import { CockpitCard, EmptyState, MetricGrid } from './CockpitPrimitives';
import { formatDate, shiftDay, toDateKey, validPeriod } from './cockpitTransforms';
const Open = ({
  onClick,
  children = 'Abrir módulo'
}) => <button type="button" className="cockpit-text-action" onClick={onClick}>{children}<ArrowUpRight size={15} /></button>;
const quantity = value => Number(value || 0).toLocaleString('pt-BR', {
  maximumFractionDigits: 4
});
const sheetStatus = value => ({
  EM_ANALISE: 'Em análise',
  EM_CORRECAO: 'Em correção',
  EM_REINSPECAO: 'Em reinspeção',
  REPROVADA_BLOQUEADA: 'Reprovada / bloqueada',
  APROVADA: 'Aprovada'
})[value] || value;
const discipline = value => ({
  MONTAGEM: 'Montagem',
  ELETRICA: 'Elétrica',
  CIVIL: 'Civil',
  TORQUE: 'Torque'
})[value] || value;
export function PeriodFilter({
  period,
  onChange,
  disabled
}) {
  const [from, setFrom] = useState(period.from),
    [to, setTo] = useState(period.to);
  useEffect(() => {
    setFrom(period.from);
    setTo(period.to);
  }, [period.from, period.to]);
  const today = toDateKey(new Date());
  const preset = [7, 30, 90].find(days => period.to === today && period.from === shiftDay(today, 1 - days));
  return <section className="cockpit-period-filter" aria-label="Período dos indicadores">
    <div><strong>Período de acompanhamento</strong><small>Movimentações no intervalo · pendências e disponibilidade atuais</small></div>
    <form onSubmit={event => {
      event.preventDefault();
      if (validPeriod(from, to)) onChange(from, to);
    }}>
      <label>Intervalo<select value={preset || 'custom'} disabled={disabled} onChange={event => {
          if (event.target.value !== 'custom') onChange(shiftDay(today, 1 - Number(event.target.value)), today);
        }}><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option><option value="90">Últimos 90 dias</option><option value="custom">Personalizado</option></select></label>
      <label>Início<input type="date" value={from} max={to || undefined} required disabled={disabled} onChange={event => setFrom(event.target.value)} /></label>
      <label>Fim<input type="date" value={to} min={from || undefined} required disabled={disabled} onChange={event => setTo(event.target.value)} /></label>
      <button type="submit" className="btn btn-secondary" disabled={disabled || !validPeriod(from, to)}>Aplicar</button>
    </form>
    {!validPeriod(from, to) && <p role="alert">Escolha um intervalo válido de até 366 dias.</p>}
  </section>;
}
export function InspectionSummaryCard({
  data,
  onOpen
}) {
  return <CockpitCard title="Folhas de verificação" icon={ClipboardCheck} action={<Open onClick={() => onOpen('qualidade/folhas')} />}>{!data ? <EmptyState>Indicadores de inspeção indisponíveis.</EmptyState> : <>
    <p className="cockpit-caption">Situação atual · uma contagem por folha, na revisão vigente</p>
    <MetricGrid items={[{
        label: 'Em análise',
        value: data.awaiting,
        state: data.awaiting ? 'attention' : 'neutral'
      }, {
        label: 'Correção / reinspeção',
        value: data.correction
      }, {
        label: 'Reprovadas / bloqueadas',
        value: data.blocked,
        state: data.blocked ? 'attention' : 'neutral'
      }, {
        label: 'Aprovadas',
        value: data.approved
      }, {
        label: 'Folhas vigentes',
        value: data.total
      }]} />
    <div className="cockpit-bars">{data.by_discipline.map(row => <div key={row.name}><span>{discipline(row.name)}</span><strong>{row.total}</strong></div>)}</div>
    {data.attention.length > 0 && <div className="cockpit-list">{data.attention.map(row => <button type="button" className="cockpit-list-row" key={row.id} onClick={() => onOpen(`qualidade/folhas/${row.id}`)}><div><strong>{row.fiq_numero || row.numero}</strong><span>{discipline(row.tipo_folha)}</span></div><span>{sheetStatus(row.status)}</span></button>)}</div>}
  </>}</CockpitCard>;
}
export function MaterialSummaryCard({
  data,
  onOpen
}) {
  return <CockpitCard title="Inspeção e recebimento — RIR" icon={PackageCheck} action={<Open onClick={() => onOpen('rastreabilidade-materiais')} />}>{!data ? <EmptyState>Dados de recebimento indisponíveis.</EmptyState> : <>
    <MetricGrid items={[{
        label: 'RIRs registrados',
        value: data.total
      }, {
        label: 'Recebimentos no período',
        value: data.received_in_period
      }, {
        label: 'RIRs em aprovação agora',
        value: data.awaiting
      }, {
        label: 'Lotes aguardando inspeção',
        value: data.awaiting_inspection,
        state: data.awaiting_inspection ? 'attention' : 'neutral'
      }, {
        label: 'Lotes com restrição',
        value: data.restricted_lots,
        state: data.restricted_lots ? 'attention' : 'neutral'
      }]} />
    <h3>Relatórios atualizados recentemente</h3>
    {data.recent.length ? <div className="cockpit-list">{data.recent.map(row => <button type="button" className="cockpit-list-row" key={row.id} onClick={() => onOpen(`rastreabilidade-materiais?rir=${row.id}`)}><div><strong>RIR #{row.id} · {row.fornecedor || 'Fornecedor não informado'}</strong><span>NF {row.nota_fiscal || '—'} · {formatDate(row.atualizado_em)}</span></div><span>{row.status}</span></button>)}</div> : <EmptyState>Nenhum RIR registrado.</EmptyState>}
  </>}</CockpitCard>;
}
export function StockSummaryCard({
  data,
  onOpen,
  deliveries = false
}) {
  return <CockpitCard title={deliveries ? 'Entregas pendentes' : 'Estoque de materiais'} icon={Boxes} className="cockpit-card-wide" action={<Open onClick={() => onOpen(deliveries ? 'compras/area-pedidos' : 'compras/estoque')} />}>{!data ? <EmptyState>Dados de estoque indisponíveis.</EmptyState> : <>
    <p className="cockpit-caption">Situação atual da obra · quantidades apresentadas na unidade de cada material</p>
    <MetricGrid items={[{
        label: 'Materiais com saldo',
        value: data.item_count
      }, {
        label: 'Com saldo em quarentena',
        value: data.quarantined_items,
        state: data.quarantined_items ? 'attention' : 'neutral'
      }, {
        label: 'Entregas pendentes',
        value: data.pending_deliveries,
        state: data.pending_deliveries ? 'attention' : 'neutral'
      }]} />
    {deliveries ? data.pending.length ? <div className="cockpit-list">{data.pending.map(row => <button type="button" className="cockpit-list-row" key={row.id} onClick={() => onOpen('compras/area-pedidos')}><div><strong>{row.descricao}</strong><span>{row.fornecedor_nome || 'Fornecedor não informado'}</span></div><strong>{quantity(row.pendente)} {row.unidade}</strong></button>)}</div> : <EmptyState>Nenhuma entrega pendente.</EmptyState> : data.items.length ? <div className="cockpit-table-scroll"><table className="cockpit-data-table"><caption>Saldos atuais por material</caption><thead><tr><th>Material</th><th>Unidade</th><th>Físico</th><th>Reservado</th><th>Quarentena</th><th>Disponível</th></tr></thead><tbody>{data.items.map(row => <tr key={row.id}><th scope="row">{row.nome}</th><td>{row.unidade}</td><td>{quantity(row.fisica)}</td><td>{quantity(row.reservada)}</td><td>{quantity(row.quarentena)}</td><td>{quantity(row.disponivel)}</td></tr>)}</tbody></table></div> : <EmptyState>Nenhum saldo de material registrado nesta obra.</EmptyState>}
    <p className="cockpit-caption">{deliveries ? `Mostrando ${data.pending.length} de ${data.pending_deliveries} entregas pendentes.` : `Mostrando ${data.items.length} de ${data.items_total} materiais.`} Abra o módulo para consultar todos.</p>
  </>}</CockpitCard>;
}
export function HseSummaryCard({
  data,
  foundation,
  onOpen
}) {
  const summary = foundation?.resumo;
  return <CockpitCard title="HSE — situação atual" icon={HardHat} action={<Open onClick={() => onOpen('hse')} />}>{!data && !summary ? <EmptyState>Indicadores HSE indisponíveis.</EmptyState> : <>
    {data && <MetricGrid items={[{
        label: 'Riscos críticos avaliados',
        value: data.riscos.criticos
      }, {
        label: 'Alertas operacionais',
        value: data.alertas.length,
        state: data.alertas.length ? 'attention' : 'neutral'
      }, {
        label: 'APRs em aprovação',
        value: data.apr.aguardando_aprovacao
      }, {
        label: 'Ações vencidas',
        value: data.acoes.vencidas,
        state: data.acoes.vencidas ? 'attention' : 'neutral'
      }, {
        label: 'Ações para verificar',
        value: data.acoes.aguardando_verificacao
      }]} />}
    {summary && <><h3>Conformidade documental atual</h3><MetricGrid items={[{
          label: 'Pessoas avaliadas',
          value: summary.avaliados
        }, {
          label: 'Regulares entre avaliados',
          value: summary.percentual == null ? '—' : `${summary.percentual.toFixed(1)}%`
        }, {
          label: 'Não avaliadas',
          value: summary.nao_avaliados
        }, {
          label: 'Requisitos vencidos',
          value: summary.alertas.filter(row => row.situacao === 'vencido').length,
          state: summary.alertas.some(row => row.situacao === 'vencido') ? 'attention' : 'neutral'
        }]} /><Open onClick={() => onOpen('hse?aba=visao')}>Consultar conformidade</Open></>}
    <p className="cockpit-caption">Ausência de registros não comprova ausência de riscos. Informações restritas seguem as permissões do módulo HSE.</p>
  </>}</CockpitCard>;
}
export function HsePeriodCard({
  data
}) {
  return <CockpitCard title="HSE — movimentação no período" icon={Activity}>{!data ? <EmptyState>Resumo do período indisponível.</EmptyState> : <MetricGrid items={[{
      label: 'Efetivo médio mobilizado',
      value: data.efetivo_medio_mobilizado ?? '—'
    }, {
      label: 'Efetivo médio presente',
      value: data.efetivo_presente ?? '—'
    }, {
      label: 'Horas-homem aprovadas',
      value: data.horas_homem ?? '—'
    }]} />}</CockpitCard>;
}
export function CommunicationCards({
  data,
  email,
  meetings,
  upcoming,
  onOpen
}) {
  const meetingList = (rows, empty) => rows?.length ? <div className="cockpit-list">{rows.map(row => <button type="button" className="cockpit-list-row" key={row.id} onClick={() => onOpen(`mensagens?tab=agenda&reuniao=${row.id}`)}><div><strong>{row.assunto}</strong><span>{new Date(row.inicio_em).toLocaleString('pt-BR')} · {row.status}</span></div><ArrowUpRight size={15} /></button>)}</div> : <EmptyState>{rows ? empty : 'Agenda indisponível.'}</EmptyState>;
  return <>
    <CockpitCard title="Minhas mensagens da obra" icon={MessageSquare} action={<Open onClick={() => onOpen('mensagens')} />}>{data ? <MetricGrid items={[{
        label: 'Mensagens não lidas agora',
        value: data.unread_messages,
        state: data.unread_messages ? 'attention' : 'neutral'
      }]} /> : <EmptyState>Resumo de mensagens indisponível.</EmptyState>}<p className="cockpit-caption">Somente conversas das quais você participa, vinculadas a esta obra.</p></CockpitCard>
    <CockpitCard title="Meu e-mail" icon={Mail} action={<Open onClick={() => onOpen('email-dashboard')} />}>{!email ? <EmptyState>Resumo pessoal indisponível.</EmptyState> : !email.configured ? <EmptyState>Configure sua caixa pessoal no módulo de e-mail.</EmptyState> : <><MetricGrid items={[{
          label: 'Não lidos agora',
          value: email.unread
        }, {
          label: 'Importantes não lidos',
          value: email.important_unread,
          state: email.important_unread ? 'attention' : 'neutral'
        }, {
          label: 'Enviados no período',
          value: email.sent
        }, {
          label: 'Falhas no período',
          value: email.failed,
          state: email.failed ? 'attention' : 'neutral'
        }]} /><p className="cockpit-caption">Última sincronização: {email.last_sync_at ? new Date(email.last_sync_at).toLocaleString('pt-BR') : 'ainda não realizada'}</p>{email.last_sync_error && <p role="status">{email.last_sync_error}</p>}</>}<p className="cockpit-caption">Caixa privada do seu usuário. Pode conter assuntos de outras obras.</p></CockpitCard>
    <CockpitCard title="Minha agenda no período" icon={CalendarDays} action={<Open onClick={() => onOpen('mensagens?tab=agenda')} />}>{meetingList(meetings, 'Nenhuma reunião no período selecionado.')}</CockpitCard>
    <CockpitCard title="Próximos 7 dias" icon={CalendarDays}>{meetingList(upcoming, 'Nenhuma reunião programada nos próximos 7 dias.')}</CockpitCard>
  </>;
}
export function ExecutionTrendCard({
  data
}) {
  return <CockpitCard title="Registros no período" icon={Activity} className="cockpit-card-wide">{!data ? <EmptyState>Dados de execução indisponíveis.</EmptyState> : <>
    <MetricGrid items={[{
        label: 'RDOs aprovados no período',
        value: data.approved_totals?.rdos
      }, {
        label: 'Atividades em RDOs aprovados',
        value: data.approved_totals?.activities
      }, {
        label: 'RDOs em análise agora',
        value: data.pending?.awaiting_analysis
      }, {
        label: 'RDOs reprovados agora',
        value: data.pending?.rejected
      }]} />
    <div className="cockpit-bars">{data.by_status?.map(row => <div key={row.status}><span>{row.status}</span><strong>{row.total}</strong></div>)}</div>
    {data.daily?.length ? <div className="cockpit-trend-chart"><ResponsiveContainer width="100%" height={230}><BarChart data={data.daily}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="data" tickFormatter={formatDate} /><YAxis allowDecimals={false} /><Tooltip labelFormatter={formatDate} /><Bar dataKey="rdos" name="RDOs registrados" fill="var(--cockpit-primary)" /></BarChart></ResponsiveContainer></div> : <EmptyState>Nenhum registro no período.</EmptyState>}
  </>}</CockpitCard>;
}
