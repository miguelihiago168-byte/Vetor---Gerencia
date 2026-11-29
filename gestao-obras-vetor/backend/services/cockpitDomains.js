// Queries are scoped to the verified project and tenant. The caller supplies
// the same capabilities used by the source modules; failures remain separate.
const {
  currentSheetsCte,
  currentSheetsParams
} = require('./currentInspectionSheets');
const {
  dayKey
} = require('./cockpitPeriod');
const loadDomainSummaries = async ({
  project,
  permissions,
  allQuery,
  userId,
  period,
  safeBlock,
  errors
}) => {
  const scope = [project.tenant_id, project.id];
  const run = (name, allowed, loader) => allowed ? safeBlock(name, loader, errors) : Promise.resolve(null);
  const [inspections, materials, stock, communication] = await Promise.all([run('inspections', permissions.inspections, async () => {
    const rows = await allQuery(`${currentSheetsCte} SELECT id,numero,fiq_numero,tipo_folha,status,resultado_lote,atualizado_em,
        COALESCE((resumo->>'measured')::int,0) AS medicoes,
        COALESCE((resumo->>'nonConforming')::int,0) AS nao_conformes
        FROM atuais ORDER BY atualizado_em DESC,id DESC`, currentSheetsParams(...scope));
    const count = state => rows.filter(row => row.status === state).length;
    return {
      total: rows.length,
      awaiting: count('EM_ANALISE'),
      correction: count('EM_CORRECAO') + count('EM_REINSPECAO'),
      blocked: count('REPROVADA_BLOQUEADA'),
      approved: count('APROVADA'),
      by_discipline: ['MONTAGEM', 'ELETRICA', 'CIVIL'].map(type => ({
        name: type,
        total: rows.filter(row => (row.tipo_folha === 'TORQUE' ? 'MONTAGEM' : row.tipo_folha) === type).length
      })),
      attention: rows.filter(row => ['EM_ANALISE', 'EM_CORRECAO', 'EM_REINSPECAO', 'REPROVADA_BLOQUEADA'].includes(row.status)).slice(0, 10)
    };
  }), run('materials', permissions.materials, async () => {
    const reports = await allQuery(`SELECT id,status,criado_em,atualizado_em,dados->>'fornecedor' AS fornecedor,
        dados->>'nota_fiscal' AS nota_fiscal FROM rir_relatorios WHERE tenant_id=? AND projeto_id=? ORDER BY atualizado_em DESC,id DESC`, scope);
    const lots = await allQuery(`SELECT DISTINCT l.id,l.status_qualidade FROM estoque_lotes l JOIN estoque_saldos s ON s.lote_id=l.id AND s.tenant_id=l.tenant_id
        WHERE s.tenant_id=? AND s.projeto_id=? AND s.quantidade>0`, scope);
    return {
      total: reports.length,
      received_in_period: reports.filter(row => {
        const day = dayKey(new Date(row.criado_em));
        return day >= period.from && day <= period.to;
      }).length,
      awaiting: reports.filter(row => ['Em aprovação do gestor', 'Em aprovação do fiscal'].includes(row.status)).length,
      awaiting_inspection: lots.filter(row => row.status_qualidade === 'AGUARDANDO_INSPECAO').length,
      restricted_lots: lots.filter(row => ['BLOQUEADO', 'REPROVADO', 'PARCIALMENTE_APROVADO'].includes(row.status_qualidade)).length,
      recent: reports.slice(0, 10)
    };
  }), run('stock', permissions.stock, async () => {
    const items = await allQuery(`SELECT i.id,i.nome,i.unidade,COUNT(DISTINCT l.id)::int AS lotes,
        SUM(s.quantidade) AS fisica,SUM(s.quantidade_reservada) AS reservada,SUM(s.quantidade_quarentena) AS quarentena,
        SUM(s.quantidade-s.quantidade_reservada-s.quantidade_quarentena) AS disponivel
        FROM estoque_saldos s JOIN estoque_lotes l ON l.id=s.lote_id AND l.tenant_id=s.tenant_id
        JOIN estoque_insumos i ON i.id=l.insumo_id AND i.tenant_id=l.tenant_id
        WHERE s.tenant_id=? AND s.projeto_id=? GROUP BY i.id,i.nome,i.unidade HAVING SUM(s.quantidade)>0 ORDER BY i.nome`, scope);
    const pending = await allQuery(`SELECT id,descricao,unidade,fornecedor_nome,quantidade_comprada-quantidade_recebida AS pendente
        FROM estoque_pendencias_recebimento WHERE tenant_id=? AND projeto_solicitante_id=?
        AND status IN ('AGUARDANDO_RECEBIMENTO','RECEBIMENTO_PARCIAL') ORDER BY criado_em,id`, scope);
    return {
      item_count: items.length,
      quarantined_items: items.filter(row => Number(row.quarentena) > 0).length,
      pending_deliveries: pending.length,
      items: items.slice(0, 50),
      items_total: items.length,
      pending: pending.slice(0, 10)
    };
  }), run('communication', Boolean(userId), async () => {
    const rows = await allQuery(`SELECT COUNT(*)::int AS unread FROM mensagem_recibos mr
        JOIN mensagem_itens mi ON mi.id=mr.mensagem_id AND mi.tenant_id=mr.tenant_id
        JOIN mensagem_conversas mc ON mc.id=mi.conversa_id AND mc.tenant_id=mi.tenant_id
        WHERE mr.tenant_id=? AND mr.usuario_id=? AND mr.lido_em IS NULL AND mi.deletado_em IS NULL
        AND mi.remetente_usuario_id<>? AND (mc.usuario_a_id=? OR mc.usuario_b_id=?) AND (mc.projeto_a_id=? OR mc.projeto_b_id=?)`, [project.tenant_id, userId, userId, userId, userId, project.id, project.id]);
    return {
      unread_messages: Number(rows[0]?.unread || 0)
    };
  })]);
  return {
    inspections,
    materials,
    stock,
    communication
  };
};
module.exports = {
  loadDomainSummaries
};
