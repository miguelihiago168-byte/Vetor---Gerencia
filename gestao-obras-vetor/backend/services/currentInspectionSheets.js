// A FIQ keeps its business number across revisions. Older sheets only carry
// their parent revision, so resolve the complete lineage before counting.
const currentSheetsCte = `WITH RECURSIVE linhagem AS (
  SELECT f.id,f.id AS raiz,ARRAY[f.id] AS caminho FROM folhas_verificacao f
  WHERE f.tenant_id=? AND f.projeto_id=? AND (f.folha_origem_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM folhas_verificacao p WHERE p.id=f.folha_origem_id AND p.tenant_id=f.tenant_id AND p.projeto_id=f.projeto_id))
  UNION ALL
  SELECT f.id,l.raiz,l.caminho||f.id FROM folhas_verificacao f JOIN linhagem l ON f.folha_origem_id=l.id
  WHERE f.tenant_id=? AND f.projeto_id=? AND NOT f.id=ANY(l.caminho)
), atuais AS (
  SELECT DISTINCT ON (COALESCE('fiq:'||f.fiq_numero,'folha:'||COALESCE(l.raiz,f.id)::text)) f.*
  FROM folhas_verificacao f LEFT JOIN linhagem l ON l.id=f.id
  WHERE f.tenant_id=? AND f.projeto_id=?
  ORDER BY COALESCE('fiq:'||f.fiq_numero,'folha:'||COALESCE(l.raiz,f.id)::text),f.revisao DESC,f.id DESC
)`;
const currentSheetsParams = (tenantId, projectId) => [tenantId, projectId, tenantId, projectId, tenantId, projectId];
module.exports = {
  currentSheetsCte,
  currentSheetsParams
};
