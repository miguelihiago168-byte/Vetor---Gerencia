const {conformidade}=require('./hseOperacional');
const percentual=(n,d)=>d ? 100*n/d : null;
function consolidar(registros,eventos,riscos,inicio,fim,antecedencia=30,relacoes=[]){
  const eventosDe=(id,evento)=>eventos.filter(e=>String(e.registro_id)===String(id) && e.evento===evento);
  const dentro=d=>d>=inicio && d<=fim;
  const count=(tipo,estado)=>registros.filter(r=>r.tipo===tipo && (!estado || r.estado===estado)).length;
  const inspeções=registros.filter(r=>r.tipo==='inspecao');
  const concluidas=inspeções.filter(r=>eventosDe(r.id,'concluida').some(e=>dentro(e.dia)));
  const planejadas=inspeções.filter(r=>!r.dados.extraordinaria && dentro(r.dados.prazo || r.dados.data));
  const noPrazo=planejadas.filter(r=>eventosDe(r.id,'concluida').some(e=>e.dia<=(r.dados.prazo || r.dados.data)));
  const totais=concluidas.reduce((a,r)=>{const x=conformidade(r.dados);a.conformes+=x.conformes;a.nao_conformes+=x.nao_conformes;a.nao_verificados+=x.nao_verificados;return a;},{conformes:0,nao_conformes:0,nao_verificados:0});
  const elegiveis=registros.filter(r=>r.tipo==='acao' && r.estado!=='cancelada' && !eventosDe(r.id,'concluida').some(e=>e.dia<inicio));
  const fechadas=elegiveis.filter(r=>eventosDe(r.id,'concluida').some(e=>dentro(e.dia)));
  const riscoNivel=p=>String(p.inicial?.nivel || p.inicial?.classificacao || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const riscosAltos=riscos.filter(r=>(r.dados.perigos || []).some(p=>riscoNivel(p)==='alto'));
  const criticos=riscos.filter(r=>(r.dados.perigos || []).some(p=>riscoNivel(p)==='critico'));
  const distribuicao={};for(const r of riscos){const itens=r.dados.perigos || [];const maior=itens.reduce((best,p)=>Number(p.inicial?.valor || 0)>Number(best?.valor || 0)?p.inicial:best,null);const nome=maior?.classificacao || 'Não avaliado';if(!distribuicao[nome])distribuicao[nome]={nome,total:0,nivel:riscoNivel({inicial:maior})};distribuicao[nome].total++;}
  const serie={};for(const r of concluidas){const e=eventosDe(r.id,'concluida').find(x=>dentro(x.dia));if(e)serie[e.dia]=(serie[e.dia] || 0)+1;}
  const limite=new Date(`${fim}T00:00:00Z`);limite.setUTCDate(limite.getUTCDate()+antecedencia);const dataLimite=limite.toISOString().slice(0,10);
  const alertas=[];
  for(const r of criticos.filter(r=>r.estado!=='arquivada' && (r.dados.perigos || []).some(p=>riscoNivel(p)==='critico' && (!p.residual_verificado || !['baixo','moderado'].includes(riscoNivel({inicial:p.residual_verificado}))))))alertas.push({id:r.id,codigo:r.codigo || `Risco ${r.id}`,tipo:'risco',motivo:'Risco crítico sem controle verificado suficiente',criticidade:'critica'});
  const tratado=(inspecao,item)=>registros.some(o=>o.tipo==='observacao' && o.estado==='encerrada' && o.dados.item_origem===item.chave && relacoes.some(l=>String(l.origem_id)===String(o.id) && l.destino_tipo==='inspecao' && String(l.destino_id)===String(inspecao.id)) && registros.some(a=>a.tipo==='acao' && a.estado==='concluida' && relacoes.some(l=>String(l.origem_id)===String(a.id) && l.destino_tipo==='observacao' && String(l.destino_id)===String(o.id))));
  for(const r of registros){
    if(r.tipo==='epc' && r.dados.condicao==='inadequada')alertas.push({id:r.id,codigo:r.codigo,tipo:'epc',motivo:'EPC registrado em condição inadequada',criticidade:'alta'});
    if(r.tipo==='observacao' && r.dados.criticidade==='critica' && !['encerrada','cancelada'].includes(r.estado))alertas.push({id:r.id,codigo:r.codigo,tipo:r.tipo,motivo:'Desvio crítico aberto',criticidade:'critica'});
    if(r.tipo==='inspecao' && r.estado!=='cancelada' && r.dados.modelo?.itens?.some(i=>i.criticidade==='critica' && r.dados.respostas?.some(a=>a.chave===i.chave&&a.resultado==='nao_conforme') && !tratado(r,i)))alertas.push({id:r.id,codigo:r.codigo,tipo:r.tipo,motivo:'Item crítico não conforme sem tratamento verificado',criticidade:'critica'});
    if(r.tipo==='acao' && !['concluida','cancelada'].includes(r.estado)){
      let motivo=r.estado==='devolvida'?'Ação devolvida':r.estado==='aguardando_verificacao'?'Aguardando verificação':r.dados.prazo<fim?'Ação vencida':r.dados.prazo<=dataLimite?'Prazo próximo':r.dados.criticidade==='critica'?'Ação crítica aberta':null;
      if(motivo)alertas.push({id:r.id,codigo:r.codigo,tipo:r.tipo,motivo,criticidade:r.dados.criticidade,prazo:r.dados.prazo});
    }
  }
  return {
    riscos:{avaliados:riscos.length,altos:riscosAltos.length,criticos:criticos.length,aguardando_revisao:riscos.filter(r=>r.estado==='aguardando_revisao').length,distribuicao:Object.values(distribuicao)},
    apr:{aprovadas:registros.filter(r=>r.tipo==='apr' && (Number(r.aprovacoes)>0 || r.estado==='aprovada')).length,aguardando_aprovacao:count('apr','aguardando_aprovacao'),em_revisao:count('apr','aguardando_revisao')+count('apr','rascunho')+count('apr','devolvida'),substituidas:registros.filter(r=>r.tipo==='apr').reduce((n,r)=>n+Math.max(0,Number(r.aprovacoes || 0)-1),0)},
    inspecoes:{planejadas:planejadas.length,concluidas:concluidas.length,pendentes:planejadas.filter(r=>r.estado!=='concluida').length,com_desvios:concluidas.filter(r=>r.dados.respostas?.some(x=>x.resultado==='nao_conforme')).length,extraordinarias:inspeções.filter(r=>r.dados.extraordinaria && dentro(r.dados.data)).length,serie:Object.entries(serie).sort(([a],[b])=>a.localeCompare(b)).map(([data,total])=>({data,total}))},
    observacoes:{total:count('observacao'),criticas:registros.filter(r=>r.tipo==='observacao' && r.dados.criticidade==='critica').length,abertas:count('observacao','aberta')+count('observacao','em_tratamento'),encerradas:count('observacao','encerrada')},
    acoes:{abertas:count('acao','aberta'),em_andamento:count('acao','em_andamento'),aguardando_verificacao:count('acao','aguardando_verificacao'),concluidas:count('acao','concluida'),vencidas:registros.filter(r=>r.tipo==='acao' && !['concluida','cancelada'].includes(r.estado) && r.dados.prazo<fim).length},
    indicadores:{conformidade:{...totais,percentual:percentual(totais.conformes,totais.conformes+totais.nao_conformes)},plano_inspecoes:{concluidas_no_prazo:noPrazo.length,planejadas:planejadas.length,percentual:percentual(noPrazo.length,planejadas.length)},encerramento_acoes:{encerradas:fechadas.length,elegiveis:elegiveis.length,percentual:percentual(fechadas.length,elegiveis.length)}},alertas
  };
}
module.exports={consolidar};
