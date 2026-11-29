import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BarChart3, Boxes, ClipboardList, FileText, GitBranch, HardHat, LayoutDashboard, ShieldCheck, Users, MessageSquare, ClipboardCheck } from 'lucide-react';
import Navbar from '../components/Navbar';
import { getProjectCockpit, getCurvaS, obterDadosGantt, kanbanRequisicoes, getDashboardAlmoxarifado, getDashboardGaleriaRdos, getUploadUrl, listarReunioesHoje, listarReunioesMensagens, getPersonalEmailSummary, getCockpitHseCurrent, getCockpitHseConformity, getCockpitHsePeriod } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { CockpitError, CockpitHeader, CockpitSkeleton, CockpitTabs, DomainStatusStrip, KpiGrid } from '../components/cockpit/CockpitPrimitives';
import { ActivityStatusCard, CriticalActivitiesCard, CurvaSCard, UpcomingActivitiesCard } from '../components/cockpit/CockpitPlanning';
import { AssetsSummaryCard, AttentionPointsCard, DataTraceabilityPanel, EquipmentSummaryCard, PhotoAlbumCard, ProcurementSummaryCard, QualitySummaryCard, RecentExecutionCard, WorkforceSummaryCard } from '../components/cockpit/CockpitOperations';
import { CommunicationCards, ExecutionTrendCard, HsePeriodCard, HseSummaryCard, InspectionSummaryCard, MaterialSummaryCard, PeriodFilter, StockSummaryCard } from '../components/cockpit/CockpitDomains';
import { buildActivityView, buildAttentionPoints, buildDomainStatus, buildProcurementView, formatDate, periodFromSearch, projectDeadline, shiftDay, toDateKey } from '../components/cockpit/cockpitTransforms';
import '../components/cockpit/Cockpit.css';
import '../components/cockpit/CockpitExtras.css';
import HSEOperational from './HSEOperacionalDashboard';
const TABS = [['overview', 'Visão geral', LayoutDashboard, []], ['planning', 'Planejamento', BarChart3, ['eap', 'curve_s']], ['operation', 'Operação', FileText, ['rdo']], ['hse', 'HSE', HardHat, ['hse']], ['quality', 'Qualidade', ShieldCheck, ['quality', 'inspections', 'materials']], ['supplies', 'Suprimentos', ClipboardList, ['procurement', 'stock']], ['resources', 'Recursos', Boxes, ['rdo', 'assets', 'stock']], ['communication', 'Comunicação', MessageSquare, []]];
const COPY = {
  overview: 'Indicadores atuais, avanço físico e prioridades da obra.',
  planning: 'Cronograma atual, atrasos e caminho crítico.',
  operation: 'Registros no período e pendências atuais dos diários de obra.',
  hse: 'Situação atual de prevenção e indicadores do período.',
  quality: 'Não conformidades, inspeções e recebimentos da obra.',
  supplies: 'Compras em andamento e entregas pendentes.',
  resources: 'Equipe registrada, utilização de equipamentos e disponibilidade atual.',
  communication: 'Sua comunicação e agenda vinculadas à obra, com sua caixa pessoal de e-mail.'
};
const INTERNAL = new Set(['eap_meta', 'rdos', 'workforce', 'equipment', 'quality', 'inspections', 'materials', 'stock', 'communication']);
const SOURCE_NAMES = {
  'hse-access':'Permissões HSE',
  'eap_meta': 'Planejamento',
  'rdos': 'RDOs',
  'equipment': 'Equipamentos',
  'quality': 'RNCs',
  'inspections': 'Folhas de verificação',
  'materials': 'Recebimentos',
  'stock': 'Estoque',
  'communication': 'Mensagens',
  'curva-s': 'Curva S',
  'gantt-data': 'Cronograma',
  'requisicoes-kanban': 'Requisições',
  almoxarifado: 'Ativos',
  hse: 'HSE operacional',
  'hse-foundation': 'Conformidade documental',
  'hse-period': 'HSE no período',
  email: 'Meu e-mail',
  today: 'Agenda de hoje',
  meetings: 'Agenda no período',
  upcoming: 'Próximas reuniões',
  photos: 'Álbum de fotos'
};
export default function CockpitPage() {
  const {
      projetoId
    } = useParams(),
    navigate = useNavigate(),
    [search, setSearch] = useSearchParams(),
    {
      usuario,
      perfil
    } = useAuth();
  const period = useMemo(() => periodFromSearch(search), [search]);
  const params = useMemo(() => ({
    inicio: period.from,
    fim: period.to
  }), [period.from, period.to]);
  const activeTab = search.get('tab') || 'overview';
  const scopeKey = `${usuario?.id}:${usuario?.tenant_id}:${projetoId}:${period.from}:${period.to}`;
  const [sources, setSources] = useState({}),
    [errors, setErrors] = useState([]),
    [fatal, setFatal] = useState(''),
    [loading, setLoading] = useState(true),
    [refreshing, setRefreshing] = useState(false),
    [pending, setPending] = useState([]);
  const epoch = useRef(0);
  const current = sources.scope === scopeKey;
  const cockpit = current ? sources.cockpit : null,
    permissions = cockpit?.permissions || {};
  const jobs = useCallback(data => {
    const p = data.permissions || {},
      today = toDateKey(new Date());
    return {
      ...(p.curve_s ? {
        'curva-s': () => getCurvaS(projetoId)
      } : {}),
      ...(p.eap ? {
        'gantt-data': () => obterDadosGantt(projetoId, {
          mostrarCaminoCritico: true
        })
      } : {}),
      ...(p.procurement ? {
        'requisicoes-kanban': () => kanbanRequisicoes(projetoId, {})
      } : {}),
      ...(p.assets ? {
        almoxarifado: () => getDashboardAlmoxarifado(projetoId)
      } : {}),
      ...(p.hse ? {
        hse: () => getCockpitHseCurrent(projetoId, {
          inicio: today,
          fim: today
        }),
        'hse-foundation': () => getCockpitHseConformity(projetoId, today),
        'hse-period': () => getCockpitHsePeriod(projetoId, params)
      } : {}),
      ...(p.rdo ? {
        photos: () => getDashboardGaleriaRdos(projetoId, params)
      } : {}),
      email: () => getPersonalEmailSummary(params),
      today: () => listarReunioesHoje({
        projeto_id: projetoId
      }),
      meetings: () => listarReunioesMensagens({
        projeto_id: projetoId,
        data_inicio: period.from,
        data_fim: period.to
      }),
      upcoming: () => listarReunioesMensagens({
        projeto_id: projetoId,
        data_inicio: today,
        data_fim: shiftDay(today, 6)
      })
    };
  }, [projetoId, params, period.from, period.to]);
  const load = useCallback(async (initial = true) => {
    const request = ++epoch.current;
    if (initial) {
      setLoading(true);
      setSources({
        scope: scopeKey
      });
      setErrors([]);
      setPending([]);
    } else setRefreshing(true);
    setFatal('');
    if (!period.valid) {
      setFatal('Escolha um intervalo válido de até 366 dias.');
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = (await getProjectCockpit(projetoId, params)).data;
      if (epoch.current !== request) return;
      const handlers = jobs(data),
        names = Object.keys(handlers).filter(name => !['photos', 'meetings', 'upcoming', 'hse-period'].includes(name));
      const results = await Promise.allSettled(names.map(name => handlers[name]()));
      if (epoch.current !== request) return;
      const next = {
          scope: scopeKey,
          cockpit: data
        },
        failures = (data.errors || []).map(item => item.source);
      results.forEach((result, index) => {
        const name = names[index];
        next[name] = result.status === 'fulfilled' ? result.value.data : null;
        if (result.status === 'rejected') failures.push(name);
      });
      setSources(next);
      setErrors(failures);
    } catch (error) {
      if (epoch.current === request) setFatal(error.response?.data?.erro || 'Não foi possível carregar o cockpit.');
    } finally {
      if (epoch.current === request) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [scopeKey, projetoId, params, jobs, period.valid]);
  useEffect(() => {
    load();
    return () => {
      epoch.current++;
    };
  }, [load]);
  const fetchSource = useCallback(async name => {
    if (!cockpit) return;
    if (name === 'hse-access') {
      await load(false);
      return;
    }
    const request = epoch.current,
      handler = jobs(cockpit)[name];
    if (INTERNAL.has(name)) {
      setPending(values => [...values, name]);
      try {
        const data = (await getProjectCockpit(projetoId, params)).data;
        if (epoch.current !== request) return;
        setSources(values => ({
          ...values,
          cockpit: data
        }));
        setErrors(values => [...values.filter(item => !INTERNAL.has(item)), ...(data.errors || []).map(item => item.source)]);
      } catch {
        if (epoch.current === request) setErrors(values => [...new Set([...values, name])]);
      } finally {
        if (epoch.current === request) setPending(values => values.filter(item => item !== name));
      }
      return;
    }
    if (!handler) return;
    setPending(values => [...values, name]);
    setSources(values => ({
      ...values,
      [name]: null
    }));
    try {
      const data = (await handler()).data;
      if (epoch.current !== request) return;
      setSources(values => ({
        ...values,
        [name]: data
      }));
      setErrors(values => values.filter(item => item !== name));
    } catch {
      if (epoch.current === request) setErrors(values => [...new Set([...values, name])]);
    } finally {
      if (epoch.current === request) setPending(values => values.filter(item => item !== name));
    }
  }, [cockpit, jobs, projetoId, params, load]);
  useEffect(() => {
    if (!current || loading || refreshing || !cockpit) return;
    const names = activeTab === 'operation' && permissions.rdo ? ['photos'] : activeTab === 'hse' && permissions.hse ? ['hse-period'] : activeTab === 'communication' ? ['meetings', 'upcoming'] : [];
    names.filter(name => sources[name] === undefined && !pending.includes(name) && !errors.includes(name)).forEach(fetchSource);
  }, [activeTab, current, loading, refreshing, cockpit, permissions.rdo, permissions.hse, sources, pending, errors, fetchSource]);
  const changePeriod = (from, to) => setSearch(values => {
    const next = new URLSearchParams(values);
    next.set('inicio', from);
    next.set('fim', to);
    return next;
  }, {
    replace: true
  });
  const changeTab = tab => setSearch(values => {
    const next = new URLSearchParams(values);
    next.set('tab', tab);
    return next;
  }, {
    replace: true
  });
  const navigationState = {
    cockpitReturn: {
      to: `/projeto/${projetoId}?${search.toString()}`,
      tab: activeTab
    }
  };
  const open = suffix => navigate(`/projeto/${projetoId}/${suffix}`, {
    state: navigationState
  });
  const activityView = useMemo(() => buildActivityView(current ? sources['gantt-data'] : null), [current, sources['gantt-data']]);
  const procurement = useMemo(() => buildProcurementView(current ? sources['requisicoes-kanban'] : null), [current, sources['requisicoes-kanban']]);
  const curve = current ? sources['curva-s'] : null,
    assets = current ? sources.almoxarifado : null;
  const attention = useMemo(() => buildAttentionPoints({
    cockpit,
    activities: activityView,
    procurement,
    assets,
    curve,
    hse: current ? sources.hse : null,
    foundation: current ? sources['hse-foundation'] : null
  }), [cockpit, activityView, procurement, assets, curve, current, sources.hse, sources['hse-foundation']]);
  const domains = buildDomainStatus({
    cockpit,
    procurement,
    assets,
    curve
  });
  if (permissions.hse) domains.push({
    name: 'HSE',
    state: !sources.hse ? 'nodata' : sources.hse.alertas.some(row => row.criticidade === 'critica') ? 'critical' : sources.hse.alertas.length ? 'attention' : sources.hse.riscos.avaliados ? 'normal' : 'nodata',
    label: !sources.hse ? 'Indisponível' : sources.hse.alertas.length ? 'Requer acompanhamento' : sources.hse.riscos.avaliados ? 'Sem alertas identificados' : 'Sem avaliações'
  });
  const tabs = TABS.filter(([,,, required]) => !required.length || required.some(permission => permissions[permission])).map(([id, label, icon]) => ({
    id,
    label,
    icon
  }));
  useEffect(() => {
    if (cockpit && !tabs.some(tab => tab.id === activeTab)) changeTab('overview');
  }, [cockpit, activeTab]);
  const complete = Boolean(activityView?.total) && activityView.counts.completed === activityView.total || Number(curve?.indicadores?.avanco_real) >= 100;
  const summary = [{
    icon: GitBranch,
    visible: permissions.eap,
    label: 'Atividades atrasadas',
    value: activityView?.counts.overdue,
    state: activityView?.counts.overdue ? 'attention' : 'neutral',
    reference: 'Cronograma atual · atividades em aberto',
    onClick: () => open('gantt')
  }, {
    icon: FileText,
    visible: permissions.rdo,
    label: 'RDOs aguardando análise',
    value: cockpit?.execution?.pending?.awaiting_analysis,
    state: cockpit?.execution?.pending?.awaiting_analysis ? 'attention' : 'neutral',
    reference: 'Todas as pendências abertas',
    onClick: () => open('rdos')
  }, {
    icon: ShieldCheck,
    visible: permissions.quality,
    label: 'RNCs abertas',
    value: cockpit?.quality?.open,
    state: cockpit?.quality?.critical_open ? 'critical' : cockpit?.quality?.open ? 'attention' : 'neutral',
    reference: 'Situação atual da qualidade',
    onClick: () => open('rnc')
  }, {
    icon: ClipboardCheck,
    visible: permissions.inspections,
    label: 'Inspeções em análise',
    value: cockpit?.inspections?.awaiting,
    reference: 'Folhas na revisão vigente',
    onClick: () => open('qualidade/folhas')
  }, {
    icon: ClipboardList,
    visible: permissions.procurement,
    label: 'Requisições pendentes',
    value: procurement?.pending,
    reference: procurement ? `${procurement.urgent.length} urgente(s)` : 'Fonte indisponível',
    onClick: () => open('compras')
  }, {
    icon: Boxes,
    visible: permissions.stock,
    label: 'Entregas pendentes',
    value: cockpit?.stock?.pending_deliveries,
    reference: 'Recebimentos totais ou parciais pendentes',
    onClick: () => open('compras/area-pedidos')
  }, {
    icon: Users,
    visible: permissions.rdo,
    label: 'Efetivo registrado',
    value: cockpit?.workforce?.latest_effective,
    reference: cockpit?.workforce?.latest_date ? `RDO de ${formatDate(cockpit.workforce.latest_date)}` : 'Sem RDO disponível',
    onClick: () => open('rdos')
  }, {
    icon: MessageSquare,
    visible: true,
    label: 'Minhas mensagens não lidas',
    value: cockpit?.communication?.unread_messages,
    reference: 'Conversas vinculadas à obra',
    onClick: () => changeTab('communication')
  }].filter(item => item.visible);
  const photoError = errors.includes('photos');
  const canTrace = ['Gestor Geral', 'Gestor da Obra', 'Gestor Local', 'Gestor da Qualidade', 'Gestor de Qualidade', 'ADM'].includes(perfil);
  return <><Navbar /><main className="cockpit-shell"><div className="cockpit-container">
    <nav className="cockpit-breadcrumb" aria-label="Navegação da obra"><button type="button" onClick={() => navigate('/projetos')}><ArrowLeft size={15} /> Obras</button><span>/</span><span>Cockpit da obra</span></nav>
    <PeriodFilter period={period} onChange={changePeriod} disabled={refreshing} />
    {loading || !current ? <CockpitSkeleton /> : fatal || !cockpit ? <CockpitError message={fatal} onRetry={() => load()} /> : <>
      <CockpitHeader project={cockpit.project} updatedAt={cockpit.updated_at} refreshing={refreshing} onRefresh={() => load(false)} deadline={projectDeadline(cockpit.project, new Date(), complete)} indicators={curve?.serie?.length ? curve.indicadores : null} onOpenProgress={permissions.curve_s ? () => open('curva-s') : null} />
      {sources.today?.length > 0 && <section className="cockpit-meeting-banner"><div><span>Minha agenda de hoje</span><strong>{sources.today[0].assunto}</strong><small>{sources.today.length} reunião(ões) desta obra</small></div><button type="button" onClick={() => open(`mensagens?tab=agenda&reuniao=${sources.today[0].id}`)}>Ver agenda</button></section>}
      <CockpitTabs value={activeTab} onChange={changeTab} tabs={tabs} />
      <div id="cockpit-panel" role="tabpanel" aria-labelledby={`cockpit-tab-${activeTab}`} tabIndex={0}>
        <header className="cockpit-view-heading"><div><h2>{tabs.find(tab => tab.id === activeTab)?.label}</h2><p>{COPY[activeTab]}</p></div><span className="cockpit-period">{formatDate(period.from)} a {formatDate(period.to)}</span></header>
        {errors.length > 0 && <div className="cockpit-source-warning" role="status"><span>Dados parciais: algumas fontes estão indisponíveis.</span><div>{errors.map(name => <button type="button" key={name} onClick={() => fetchSource(name)} disabled={pending.includes(name)}>{pending.includes(name) ? 'Tentando…' : `Tentar ${SOURCE_NAMES[name] || name}`}</button>)}</div></div>}
        {pending.length > 0 && <p className="cockpit-caption" role="status">Carregando {pending.map(name => SOURCE_NAMES[name] || name).join(', ')}…</p>}
        {activeTab === 'overview' && <>
          <KpiGrid items={summary} /><div className={`cockpit-overview-grid ${permissions.curve_s ? '' : 'without-curve'}`}>{permissions.curve_s && <CurvaSCard data={curve} compact onOpen={() => open('curva-s')} />}<AttentionPointsCard items={attention} partial={errors.length > 0} onOpen={open} /></div>
          <section className="cockpit-domain-section"><header><h2>Saúde da obra</h2><p>Situação atual por área</p></header><DomainStatusStrip items={domains.filter(row => row.name !== 'Planejamento' || permissions.curve_s)} /></section>
          {permissions.hse && <HseSummaryCard data={sources.hse} foundation={sources['hse-foundation']} onOpen={open} />}
          <section className="cockpit-shortcuts" aria-label="Acesso rápido"><header><h2>Explorar por área</h2><p>Indicadores, listas e acesso aos registros</p></header><div>{tabs.filter(tab => tab.id !== 'overview').map(({
                    id,
                    label,
                    icon: Icon
                  }) => <button type="button" key={id} onClick={() => changeTab(id)}><span className="cockpit-shortcut-icon"><Icon size={21} /></span><span><strong>{label}</strong><small>{COPY[id]}</small></span><ArrowUpRight size={17} /></button>)}</div></section>
        </>}
        {activeTab === 'planning' && <div className="cockpit-planning-layout">{permissions.eap && <ActivityStatusCard view={activityView} />} {permissions.curve_s && <CurvaSCard data={curve} onOpen={() => open('curva-s')} />} {permissions.eap && <div className="cockpit-planning-actions"><CriticalActivitiesCard view={activityView} onOpen={item => open(`eap/${item.id}`)} onOpenAll={() => open('gantt')} /><UpcomingActivitiesCard view={activityView} onOpen={item => open(`eap/${item.id}`)} /></div>}{activityView?.overdue.length > 0 && <AttentionPointsCard items={attention.filter(item => item.detail === 'Atividade atrasada e não concluída')} onOpen={open} />}</div>}
        {activeTab === 'operation' && permissions.rdo && <div className="cockpit-operation-layout"><ExecutionTrendCard data={cockpit.execution} /><RecentExecutionCard data={cockpit.execution} onOpen={open} /><div className="cockpit-operation-resources"><WorkforceSummaryCard data={cockpit.workforce} /><EquipmentSummaryCard data={cockpit.equipment} onOpen={open} /></div>{photoError ? <CockpitError message="Álbum de fotos indisponível." onRetry={() => fetchSource('photos')} /> : <PhotoAlbumCard album={sources.photos} getUrl={getUploadUrl} loading={sources.photos === undefined || pending.includes('photos')} onOpen={open} />}</div>}
        {activeTab === 'hse' && permissions.hse && <><div className="cockpit-grid"><HseSummaryCard data={sources.hse} foundation={sources['hse-foundation']} onOpen={open} /><HsePeriodCard data={sources['hse-period']} /></div><HSEOperational projetoId={projetoId} inicio={period.from} fim={period.to} canSeeIncidentes={sources.hse?.ocorrencias?.total != null} onNavigate={(section, id) => open(`hse?aba=${section}${id ? `&registro=${id}` : ''}`)} /></>}
        {activeTab === 'quality' && <div className="cockpit-grid">{permissions.quality && <QualitySummaryCard data={cockpit.quality} onOpen={open} />} {permissions.inspections && <InspectionSummaryCard data={cockpit.inspections} onOpen={open} />} {permissions.materials && <MaterialSummaryCard data={cockpit.materials} onOpen={open} />}</div>}
        {activeTab === 'supplies' && <div className="cockpit-grid">{permissions.procurement && <ProcurementSummaryCard data={procurement} onOpen={open} />} {permissions.stock && <StockSummaryCard data={cockpit.stock} deliveries onOpen={open} />}</div>}
        {activeTab === 'resources' && <div className="cockpit-grid">{permissions.rdo && <><WorkforceSummaryCard data={cockpit.workforce} /><EquipmentSummaryCard data={cockpit.equipment} onOpen={open} /></>}{permissions.assets && <AssetsSummaryCard data={assets} onOpen={open} />} {permissions.stock && <StockSummaryCard data={cockpit.stock} onOpen={open} />}</div>}
        {activeTab === 'communication' && <div className="cockpit-grid"><CommunicationCards data={cockpit.communication} email={sources.email} meetings={sources.meetings} upcoming={sources.upcoming} onOpen={open} /></div>}
      </div>
      <DataTraceabilityPanel data={cockpit} visible={canTrace} external={{
            procurement: procurement?.total ?? null,
            assets: assets?.total_ferramentas ?? null,
            photos: sources.photos?.total_fotos ?? null,
            failed: errors
          }} />
    </>}
  </div></main></>;
}
