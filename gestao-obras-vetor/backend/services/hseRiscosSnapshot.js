const riscosNaData=`SELECT r.id,r.codigo,v.revisao,v.estado_periodo AS estado,v.dados,(v.criado_em AT TIME ZONE $3)::date::text AS data FROM hse_riscos r JOIN LATERAL (
  SELECT rv.*,COALESCE((SELECT h.evento FROM hse_risco_historico h WHERE h.tenant_id=rv.tenant_id AND h.projeto_id=rv.projeto_id AND h.revisao_id=rv.id AND h.evento IN ('aguardando_revisao','aguardando_aprovacao','rascunho','aprovada','em_revisao','substituida','arquivada') AND (h.criado_em AT TIME ZONE $3)::date<=$4::date ORDER BY h.id DESC LIMIT 1),'rascunho') AS estado_periodo
  FROM hse_risco_revisoes rv WHERE rv.tenant_id=r.tenant_id AND rv.projeto_id=r.projeto_id AND rv.risco_id=r.id AND (rv.criado_em AT TIME ZONE $3)::date<=$4::date
  AND ((rv.atualizado_em AT TIME ZONE $3)::date<=$4::date OR EXISTS (SELECT 1 FROM hse_risco_historico h WHERE h.tenant_id=rv.tenant_id AND h.projeto_id=rv.projeto_id AND h.revisao_id=rv.id AND h.evento='aprovada' AND (h.criado_em AT TIME ZONE $3)::date<=$4::date)) ORDER BY rv.revisao DESC LIMIT 1
  ) v ON true WHERE r.tenant_id=$1 AND r.projeto_id=$2 AND (r.criado_em AT TIME ZONE $3)::date<=$4::date`;
module.exports={riscosNaData};
