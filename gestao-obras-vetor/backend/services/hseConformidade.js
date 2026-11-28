// Calcula sobre versoes carregadas para a data de referencia; nao presume
// que a ausencia de requisitos ou de avaliacao signifique conformidade.
const normalizar = value => String(value || '').trim().toLocaleLowerCase('pt-BR');
const prioridades = ['nao_conforme', 'vencido', 'pendente', 'aguardando_validacao', 'nao_avaliado', 'regular'];

function situacaoRequisito(requisito, avaliacao, data) {
  if (!avaliacao) return 'nao_avaliado';
  if (avaliacao.estado === 'nao_aplicavel') return 'nao_aplicavel';
  if (avaliacao.estado !== 'aprovado') return avaliacao.estado;
  if (requisito.validade_obrigatoria && !avaliacao.validade) return 'pendente';
  if (requisito.anexo_obrigatorio && !avaliacao.referencia && !avaliacao.documento_id) return 'pendente';
  if (avaliacao.validade && avaliacao.validade < data) return 'vencido';
  return 'regular';
}

function avaliarVinculo(vinculo, requisitos, avaliacoes, data) {
  const atividades=Array.isArray(vinculo.atividades) ? vinculo.atividades.map(normalizar) : [];
  const aplicaveis = requisitos.filter(r => r.ativo !== false && (!r.funcao || normalizar(r.funcao) === normalizar(vinculo.funcao)) && (!r.atividade || !atividades.length || atividades.includes(normalizar(r.atividade))));
  const detalhes = aplicaveis.map(requisito => {
    const avaliacao = avaliacoes instanceof Map
      ? avaliacoes.get(`${vinculo.id}:${requisito.id}:${requisito.versao_id}`)
      : avaliacoes.find(a => String(a.requisito_id) === String(requisito.id) && String(a.vinculo_id) === String(vinculo.id) &&
        (requisito.versao_id == null || String(a.requisito_versao_id) === String(requisito.versao_id)));
    const aplicabilidadeIncerta=!!requisito.atividade && !atividades.length && avaliacao?.estado!=='nao_aplicavel';
    return { requisito, avaliacao: avaliacao || null, situacao: aplicabilidadeIncerta ? 'nao_avaliado' : situacaoRequisito(requisito, avaliacao, data) };
  });
  if (!detalhes.length) return { situacao:'nao_avaliado', avaliado:false, detalhes };
  const relevantes = detalhes.filter(d => d.situacao !== 'nao_aplicavel');
  if (!relevantes.length) return { situacao:'nao_aplicavel', avaliado:false, detalhes };
  const avaliado = relevantes.every(d => d.situacao !== 'nao_avaliado');
  const situacao = prioridades.find(p => relevantes.some(d => d.situacao === p)) || 'nao_avaliado';
  return { situacao, avaliado, detalhes };
}

function resumirConformidade(pessoas,data,alertaDias=30,criticoDias=0,responsavelId=null) {
  const avaliados=pessoas.filter(p=>p.avaliado);
  const regulares=avaliados.filter(p=>p.situacao==='regular');
  const distribuicao=Object.fromEntries([...prioridades,'nao_aplicavel'].map(status=>[status,0]));
  const alertas=[];
  for (const p of pessoas) {
    distribuicao[p.situacao]=(distribuicao[p.situacao] || 0)+1;
    for (const d of p.detalhes) {
      const vencimento=d.avaliacao?.validade;
      const dias=vencimento ? Math.round((Date.parse(`${vencimento}T00:00:00Z`)-Date.parse(`${data}T00:00:00Z`))/86400000) : null;
      const proximo=d.situacao==='regular' && dias!==null && dias>=0 && dias<=alertaDias;
      if (!['regular','nao_aplicavel'].includes(d.situacao) || proximo)
        alertas.push({vinculo_id:p.id,colaborador:p.nome,funcao:p.funcao,requisito_id:d.requisito.id,requisito:d.requisito.nome,categoria:'documental',tipo_requisito:d.requisito.categoria || '',estado:'aberto',data_referencia:data,responsavel_id:d.requisito.responsavel_validacao_id || responsavelId,
          situacao:proximo ? 'proximo_vencimento' : d.situacao,validade:vencimento || null,dias_restantes:dias,documento_id:d.avaliacao?.documento_id || null,
          severidade:['vencido','nao_conforme'].includes(d.situacao) || (proximo && dias<=criticoDias) ? 'critica' : 'atencao'});
    }
  }
  alertas.sort((a,b)=>(a.severidade==='critica' ? 0:1)-(b.severidade==='critica' ? 0:1) || (a.dias_restantes ?? Infinity)-(b.dias_restantes ?? Infinity));
  return {avaliados:avaliados.length,regulares:regulares.length,nao_avaliados:pessoas.filter(p=>!p.avaliado && p.situacao!=='nao_aplicavel').length,
    percentual:avaliados.length ? regulares.length/avaliados.length*100 : null,distribuicao,alertas};
}
module.exports = { normalizar, situacaoRequisito, avaliarVinculo, resumirConformidade };
