import React, { Fragment, useEffect, useState } from 'react';
import { getHseGroups } from './hseNavigation';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, FolderKanban, LayoutDashboard, ClipboardList, Layers, ShieldCheck, HardHat, Boxes, ShoppingCart, Mail, MessageSquare, Users } from 'lucide-react';

export default function SidebarLinks({ projetoId, perfil, isGestor, hseAccess, counts, onNavigate, collapsed, onExpand }) {
  const location = useLocation();
  const [open, setOpen] = useState({});
  const project = Boolean(projetoId);
  const base = `/projeto/${projetoId}`;
  const compras = project ? `${base}/compras` : '/compras';
  const manager = ['Gestor Geral', 'Gestor da Obra', 'Gestor Local', 'Gestor da Qualidade', 'Gestor de Qualidade'].includes(perfil);
  const quality = manager || perfil === 'Fiscal';
  const supply = ['Gestor Geral', 'Gestor da Obra', 'Gestor Local', 'ADM', 'Financeiro', 'Almoxarife'].includes(perfil);
  const assets = ['Gestor Geral', 'Gestor da Obra', 'Gestor Local', 'ADM', 'Almoxarife'].includes(perfil);
  const supplierAdmin = ['Gestor Geral', 'ADM', 'Financeiro'].includes(perfil);
  const statuses = [['solicitado', 'Solicitado', 'Em análise'], ['em-cotacao', 'Em cotação', 'Em cotação'], ['cotacoes-recebidas', 'Cotações recebidas', 'Cotações recebidas'], ['aprovado-compra', 'Aprovado p/ compra', 'Compra autorizada']];
  const highlight = { ADM: ['em-cotacao', 'aprovado-compra'], Financeiro: ['em-cotacao', 'aprovado-compra'], 'Gestor Geral': ['solicitado', 'cotacoes-recebidas'], 'Gestor da Obra': ['solicitado', 'cotacoes-recebidas'], 'Gestor Local': ['solicitado'], Almoxarife: ['solicitado'] };
  const hseGroups = getHseGroups({ ...hseAccess, legacy: hseAccess?.legacy ?? (manager || perfil === 'ADM'), manage: hseAccess?.manage ?? (manager || perfil === 'ADM') });
  const groups = [
    ...((manager || perfil === 'ADM' || (project && (hseAccess?.view || hseAccess?.health))) ? [{ id: 'hse', label: 'HSE', Icon: HardHat, match: /\/hse(\/|$)/, items: project ? (hseAccess?.health && !hseAccess?.view && !manager && perfil !== 'ADM' ? [['Aptidão ocupacional', `${base}/hse`]] : hseGroups.flatMap(group => group.sections.map((section, index) => [section.label, `${base}/hse?aba=${section.id}`, 0, false, index === 0 ? group.label : null]))) : [['Mão de obra', '/hse']] }] : []),
    ...(project && manager ? [{ id: 'planejamento', label: 'Planejamento', Icon: Layers, match: /\/(planejamento|eap|curva-s|gantt|mapa-suprimentos)(\/|$)/, items: [['EAP', `${base}/planejamento?aba=eap`], ['Curva S', `${base}/planejamento?aba=curva-s`], ['Cronograma', `${base}/planejamento?aba=gantt`], ['Relatório semanal', `${base}/planejamento?aba=relatorio-semanal`], ['Mapa de Suprimentos', `${base}/mapa-suprimentos`]] }] : []),
    ...(project && (quality || perfil === 'ADM' || perfil === 'Almoxarife') ? [{ id: 'qualidade', label: 'Qualidade', Icon: ShieldCheck, badge: isGestor && counts.rnc, match: /\/(qualidade|rnc|rastreabilidade-materiais)(\/|$)/, items: [
      ...(quality ? [['Visão geral', `${base}/qualidade`], ['RNC', `${base}/rnc`]] : []),
      ...(perfil !== 'Almoxarife' ? [['Folhas de verificação', `${base}/qualidade/folhas`]] : []),
      ...(perfil !== 'Gestor Local' ? [['RIR - Relatório de Inspeção e Recebimento', `${base}/rastreabilidade-materiais`]] : []),
    ] }] : []),
    ...(project && assets ? [{ id: 'ativos', label: 'Ativos', Icon: Boxes, match: /\/almoxarifado(\/|$)/, items: [['Visão geral', `${base}/almoxarifado`], ['Cadastro de ativos', `${base}/almoxarifado/ferramentas`], ['Retirada', `${base}/almoxarifado/retirada`], ['Devolução', `${base}/almoxarifado/devolucao`], ['Manutenção', `${base}/almoxarifado/manutencao`], ['Perdas', `${base}/almoxarifado/perdas`], ['Relatórios', `${base}/almoxarifado/relatorios`]] }] : []),
    ...(supply ? [{ id: 'suprimentos', label: 'Suprimentos', Icon: ShoppingCart, badge: counts.supply, match: /\/(compras|fornecedores)(\/|$)/, items: [['Área de pedidos', `${compras}/area-pedidos`], ['Estoque', `${compras}/estoque`], ['Requisições', compras], ...statuses.map(([slug, label, status]) => [label, `${compras}/status/${slug}`, counts.status[status], (highlight[perfil] || []).includes(slug)]), ['Histórico de compras', `${compras}/finalizadas`], ...(supplierAdmin ? [['Fornecedores', project ? `${compras}/fornecedores` : '/fornecedores']] : [])] }] : []),
  ];
  const activeGroup = groups.find((group) => group.match.test(location.pathname))?.id;
  useEffect(() => { if (activeGroup) setOpen((current) => ({ ...current, [activeGroup]: true })); }, [activeGroup, location.pathname, location.search]);

  const isActive = (to) => {
    const [path, query] = to.split('?');
    if (query) {
      const tab = new URLSearchParams(query).get('aba');
      const selected = new URLSearchParams(location.search).get('aba') || (path.endsWith('/hse') ? 'visao' : 'eap');
      return (location.pathname === path && selected === tab) || location.pathname === `${base}/${tab}` || (tab === 'eap' && location.pathname.startsWith(`${base}/eap/`));
    }
    if (location.pathname === path) return true;
    return ![compras, `${base}/qualidade`, `${base}/almoxarifado`, '/projetos', base].includes(path) && location.pathname.startsWith(`${path}/`);
  };
  const link = (label, to, Icon, badge) => <Link key={to} to={to} onClick={(e) => onNavigate(e, to)} className={`sidebar-link${isActive(to) ? ' active' : ''}`} aria-current={isActive(to) ? 'page' : undefined} title={label}><Icon size={19} aria-hidden="true" /><span>{label}</span>{badge > 0 && <span className="sidebar-badge">{badge}</span>}</Link>;
  return <>
    {link('Projetos', '/projetos', FolderKanban)}
    {project && link('Dashboard', base, LayoutDashboard)}
    {project && quality && link('RDOs', `${base}/rdos`, ClipboardList, isGestor && counts.rdos)}
    {groups.map(({ id, label, Icon, badge, items }) => <div className="sidebar-group" key={id}>
      <button type="button" className={`sidebar-group-toggle${activeGroup === id ? ' active' : ''}`} aria-expanded={!!open[id]} title={label} onClick={() => { if (collapsed) { onExpand(); setOpen((current) => ({ ...current, [id]: true })); } else setOpen((current) => ({ ...current, [id]: !current[id] })); }}><Icon size={19} aria-hidden="true" /><span>{label}</span>{badge > 0 && <span className="sidebar-badge">{badge}</span>}<ChevronDown className={`sidebar-chevron${open[id] ? ' open' : ''}`} size={16} aria-hidden="true" /></button>
      {open[id] && <div className="sidebar-submenu">{items.map(([name, to, count, emphasized, heading]) => <Fragment key={to}>{heading && <p className="sidebar-subheading">{heading}</p>}<Link to={to} onClick={(e) => onNavigate(e, to)} className={`sidebar-sublink${isActive(to) ? ' active' : ''}`} aria-current={isActive(to) ? 'page' : undefined}><span>{name}</span>{count > 0 && <span className={`sidebar-badge${emphasized ? ' highlight' : ''}`}>{count}</span>}</Link></Fragment>)}</div>}
    </div>)}
    {project && link('Email', `${base}/email-dashboard`, Mail)}
    {project && link('Mensagens', `${base}/mensagens`, MessageSquare, counts.messages)}
    {['Gestor Geral', 'ADM'].includes(perfil) && link('Usuários', project ? `${base}/usuarios` : '/usuarios', Users)}
  </>;
}
