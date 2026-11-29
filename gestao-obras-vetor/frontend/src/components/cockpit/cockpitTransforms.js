const COCKPIT_TIME_ZONE = 'America/Sao_Paulo';
export const shiftDay = (key, days) => {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
export const validPeriod = (from, to) => {
  const valid = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && Number.isFinite(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
  return valid(from) && valid(to) && from <= to && (Date.parse(to) - Date.parse(from)) / 86400000 < 366;
};
export const periodFromSearch = (params, now = new Date()) => {
  const today = toDateKey(now),
    from = params.get('inicio'),
    to = params.get('fim');
  if (from || to) return {
    from: from || '',
    to: to || '',
    valid: validPeriod(from, to)
  };
  return {
    from: shiftDay(today, -29),
    to: today,
    valid: true
  };
};
export const hseDestination = (type, id) => {
  const section = {
    risco: 'riscos',
    inspecao: 'inspecoes',
    observacao: 'acoes',
    epc: 'equipamentos'
  }[type] || 'acoes';
  return `hse?aba=${section}${id ? `&registro=${id}` : ''}`;
};
export const rdoStatusTone = status => ({
  Aprovado: 'ok',
  Reprovado: 'critical',
  'Em aprovação do gestor': 'attention',
  'Em aprovação do fiscal': 'attention',
  'Em preenchimento': 'neutral'
})[status] || 'neutral';
export const formatDate = (value, fallback = '—') => {
  if (!value) return fallback;
  const raw = String(value);
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T12:00:00-03:00` : raw.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString('pt-BR', {
    timeZone: COCKPIT_TIME_ZONE
  });
};
export const toDateKey = value => {
  if (!value) return null;
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const date = value instanceof Date ? value : new Date(raw.includes('T') ? raw : raw.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: COCKPIT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};
export const daysBetween = (from, to) => {
  const a = toDateKey(from);
  const b = toDateKey(to);
  if (!a || !b) return null;
  return Math.ceil((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
};
export const projectDeadline = (project, today = new Date(), completed = false) => {
  const todayKey = toDateKey(today);
  const days = daysBetween(todayKey, project?.prazo_termino);
  return {
    days,
    completed: Boolean(completed),
    overdue: !completed && days !== null && days < 0
  };
};
export const buildActivityView = (payload, today = new Date()) => {
  if (payload == null) return null;
  const activities = payload?.atividades || [];
  const parentIds = new Set(activities.map(item => Number(item.pai_id)).filter(id => Number.isFinite(id) && id > 0));
  // Pais da EAP sao agrupadores: datas, status e progresso apenas consolidam
  // as atividades filhas e nao representam trabalho executavel no cockpit.
  const executableActivities = activities.filter(item => !parentIds.has(Number(item.id)));
  const todayKey = toDateKey(today);
  const end = new Date(`${todayKey}T12:00:00`);
  end.setDate(end.getDate() + 14);
  const endKey = toDateKey(end);
  const counts = {
    completed: 0,
    inProgress: 0,
    notStarted: 0,
    critical: 0
  };
  executableActivities.forEach(item => {
    const pct = Number(item.percentual_executado || 0);
    if (pct >= 100 || item.status === 'Concluída') counts.completed += 1;else if (pct > 0 || item.status === 'Em andamento') counts.inProgress += 1;else counts.notStarted += 1;
    if (item.no_caminho_critico && pct < 100 && item.status !== 'Concluída') counts.critical += 1;
  });
  const critical = executableActivities.filter(item => item.no_caminho_critico && Number(item.percentual_executado || 0) < 100 && item.status !== 'Concluída').sort((a, b) => String(a.data_fim || '').localeCompare(String(b.data_fim || ''))).slice(0, 5);
  const continuity = executableActivities.filter(item => Number(item.percentual_executado || 0) > 0 && Number(item.percentual_executado || 0) < 100).sort((a, b) => String(a.data_fim || '').localeCompare(String(b.data_fim || ''))).slice(0, 6);
  const starting = executableActivities.filter(item => Number(item.percentual_executado || 0) === 0 && item.data_inicio >= todayKey && item.data_inicio <= endKey).sort((a, b) => String(a.data_inicio || '').localeCompare(String(b.data_inicio || ''))).slice(0, 6);
  const overdue = executableActivities.filter(item => item.status !== 'Concluída' && Number(item.percentual_executado || 0) < 100 && item.data_fim && item.data_fim < todayKey).sort((a, b) => a.data_fim.localeCompare(b.data_fim));
  counts.overdue = overdue.length;
  return {
    counts,
    critical,
    overdue,
    continuity,
    starting,
    total: executableActivities.length,
    window: {
      from: todayKey,
      to: endKey
    }
  };
};
const cardsFromKanban = kanban => (kanban || []).flatMap(column => column.requisicoes || column.itens || []);
export const buildProcurementView = kanban => {
  if (!Array.isArray(kanban)) return null;
  const byId = Object.fromEntries(kanban.map(column => [column.id, Number(column.count ?? (column.requisicoes || column.itens || []).length)]));
  const pendingColumns = kanban.filter(column => column.id !== 'comprado');
  const pendingCards = cardsFromKanban(pendingColumns);
  return {
    analysis: byId.solicitado || 0,
    quotation: byId.em_cotacao || 0,
    received_quotations: (byId.cot_recebidas || 0) + (byId.cot_recebida || 0) + (byId.ag_aprovacao || 0) + (byId.ag_decisao || 0),
    authorized: byId.liberado || 0,
    pending: pendingColumns.reduce((sum, column) => sum + Number(column.count ?? (column.requisicoes || column.itens || []).length), 0),
    bought: byId.comprado || 0,
    stages: kanban.map(column => ({
      id: column.id,
      label: column.label,
      count: Number(column.count ?? (column.requisicoes || column.itens || []).length),
      items: (column.requisicoes || column.itens || []).slice(0, 5)
    })),
    urgent: pendingCards.filter(item => ['Urgente', 'Emergencial'].includes(item.urgencia)),
    total: Object.values(byId).reduce((sum, value) => sum + value, 0)
  };
};
export const buildAttentionPoints = ({
  cockpit,
  activities,
  procurement,
  assets,
  curve,
  hse,
  foundation
}) => {
  const points = [];
  (activities?.critical || []).slice(0, 3).forEach(item => points.push({
    source: 'Planejamento',
    entity_id: item.id,
    priority: 'attention',
    title: item.nome,
    detail: 'Atividade em aberto no caminho crítico',
    date: item.data_fim,
    href: 'gantt'
  }));
  (cockpit?.quality?.attention || []).forEach(item => points.push({
    source: 'Qualidade',
    priority: item.gravidade === 'Crítica' ? 'critical' : 'attention',
    title: item.titulo || `RNC #${item.id}`,
    detail: `${item.gravidade} · ${item.status}`,
    date: item.criado_em,
    href: `rnc/${item.id}`
  }));
  (procurement?.urgent || []).slice(0, 3).forEach(item => points.push({
    source: 'Suprimentos',
    priority: item.urgencia === 'Emergencial' ? 'critical' : 'attention',
    title: item.numero_requisicao || 'Requisição urgente',
    detail: item.urgencia,
    date: item.criado_em,
    href: `compras/${item.id}`
  }));
  if (Number(assets?.ferramentas_manutencao || 0) > 0) points.push({
    source: 'Ativos',
    priority: 'attention',
    title: `${assets.ferramentas_manutencao} em manutenção`,
    detail: 'Verificar disponibilidade',
    href: 'almoxarifado/manutencao'
  });
  if (Number(assets?.ferramentas_atrasadas || 0) > 0) points.push({
    source: 'Ativos',
    priority: 'attention',
    title: `${assets.ferramentas_atrasadas} devolução(ões) atrasada(s)`,
    href: 'almoxarifado'
  });
  if (cockpit?.execution?.pending?.awaiting_analysis > 0) points.push({
    source: 'RDO',
    priority: 'attention',
    title: `${cockpit.execution.pending.awaiting_analysis} RDO(s) aguardando análise`,
    href: 'rdos'
  });
  if (cockpit?.execution?.days_since_latest >= 3) points.push({
    source: 'Execução',
    priority: 'critical',
    title: `${cockpit.execution.days_since_latest} dias úteis sem novo RDO`,
    detail: 'Último registro de atividade em RDO',
    date: cockpit.execution.latest_rdo_activity_date || cockpit.execution.latest_rdo_date,
    href: 'rdos'
  });
  if (curve?.indicadores?.spi_status === 'vermelho') points.push({
    source: 'Planejamento',
    priority: 'attention',
    title: `SPI ${Number(curve.indicadores.spi).toFixed(3)}`,
    detail: 'Ritmo abaixo do planejado',
    href: 'curva-s'
  });
  (activities?.overdue || []).forEach(item => points.push({
    source: 'Planejamento',
    entity_id: item.id,
    priority: item.no_caminho_critico ? 'critical' : 'attention',
    title: item.nome,
    detail: 'Atividade atrasada e não concluída',
    date: item.data_fim,
    href: 'gantt'
  }));
  (hse?.alertas || []).forEach(item => points.push({
    source: 'HSE',
    priority: item.criticidade === 'critica' ? 'critical' : 'attention',
    title: item.codigo,
    detail: item.motivo,
    date: item.prazo,
    href: hseDestination(item.tipo, item.id)
  }));
  (foundation?.resumo?.alertas || []).forEach(item => points.push({
    source: 'HSE documental',
    entity_id: `${item.vinculo_id}:${item.requisito_id}`,
    priority: item.severidade === 'critica' ? 'critical' : 'attention',
    title: item.requisito,
    detail: item.colaborador,
    date: item.validade,
    href: 'hse?aba=visao'
  }));
  if (cockpit?.inspections?.awaiting) points.push({
    source: 'Inspeções',
    priority: 'attention',
    title: `${cockpit.inspections.awaiting} folha(s) aguardando análise`,
    href: 'qualidade/folhas'
  });
  if (cockpit?.materials?.awaiting_inspection) points.push({
    source: 'Materiais',
    priority: 'attention',
    title: `${cockpit.materials.awaiting_inspection} lote(s) aguardando inspeção`,
    href: 'rastreabilidade-materiais'
  });
  if (cockpit?.stock?.pending_deliveries) points.push({
    source: 'Suprimentos',
    priority: 'attention',
    title: `${cockpit.stock.pending_deliveries} entrega(s) pendente(s)`,
    href: 'compras/area-pedidos'
  });
  const unique = [...new Map(points.map(item => [item.source + '|' + (item.entity_id ?? item.href + '|' + item.title), item])).values()];
  return unique.sort((a, b) => Number(b.priority === 'critical') - Number(a.priority === 'critical') || String(a.date || '9999').localeCompare(String(b.date || '9999')) || String(a.title || '').localeCompare(String(b.title || '')));
};
export const buildDomainStatus = ({
  cockpit,
  procurement,
  assets,
  curve
}) => {
  const noData = {
    state: 'nodata',
    label: 'Sem dados'
  };
  const planning = !curve?.serie?.length ? noData : Number(curve.indicadores?.spi) >= 1 ? {
    state: 'normal',
    label: 'Normal'
  } : {
    state: 'attention',
    label: 'Atenção'
  };
  const quality = !cockpit?.permissions?.quality ? null : !cockpit.quality ? noData : cockpit.quality.critical_open > 0 ? {
    state: 'critical',
    label: 'Crítico'
  } : cockpit.quality.open > 0 ? {
    state: 'attention',
    label: 'Atenção'
  } : {
    state: 'normal',
    label: 'Normal'
  };
  const supplies = !cockpit?.permissions?.procurement ? null : !procurement ? noData : procurement.urgent.some(item => item.urgencia === 'Emergencial') ? {
    state: 'critical',
    label: 'Crítico'
  } : procurement.pending > 0 ? {
    state: 'attention',
    label: 'Atenção'
  } : {
    state: 'normal',
    label: 'Normal'
  };
  const assetStatus = !cockpit?.permissions?.assets ? null : !assets ? noData : Number(assets.ferramentas_manutencao || 0) + Number(assets.ferramentas_atrasadas || 0) > 0 ? {
    state: 'attention',
    label: 'Atenção'
  } : {
    state: 'normal',
    label: 'Normal'
  };
  const rdo = !cockpit?.permissions?.rdo ? null : !cockpit.execution ? noData : cockpit.execution.pending?.rejected > 0 ? {
    state: 'critical',
    label: 'Crítico'
  } : cockpit.execution.pending?.awaiting_analysis > 0 ? {
    state: 'attention',
    label: 'Atenção'
  } : !cockpit.execution.latest_rdo_date ? noData : {
    state: 'normal',
    label: 'Normal'
  };
  const execution = !cockpit?.permissions?.rdo ? null : !cockpit.execution?.latest_rdo_date ? noData : Number(cockpit.execution.days_since_latest) >= 3 ? {
    state: 'critical',
    label: 'Crítico'
  } : {
    state: 'normal',
    label: 'Normal'
  };
  return [{
    name: 'Planejamento',
    ...planning
  }, execution && {
    name: 'Execução',
    ...execution
  }, quality && {
    name: 'Qualidade',
    ...quality
  }, supplies && {
    name: 'Suprimentos',
    ...supplies
  }, assetStatus && {
    name: 'Ativos',
    ...assetStatus
  }, rdo && {
    name: 'RDO',
    ...rdo
  }].filter(Boolean);
};
