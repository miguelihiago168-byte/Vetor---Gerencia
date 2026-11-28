function catalogoPessoas(items) {
  const mapa=new Map();
  for (const item of items) {
    const nome=String(item.nome || '').trim(),funcao=String(item.funcao || '').trim();
    if (!nome) continue;
    const chave=`${nome.toLowerCase()}|${funcao.toLowerCase()}`;
    if (!mapa.has(chave)) {
      mapa.set(chave,{nome,funcao,origem:item.origem,perfil:item.perfil || null,tipo:item.tipo || null,usuario_id:item.usuario_id || null,mao_obra_direta_id:item.mao_obra_direta_id || null});
    } else {
      const anterior=mapa.get(chave);
      if (String(anterior.usuario_id || '')!==String(item.usuario_id || '') || String(anterior.mao_obra_direta_id || '')!==String(item.mao_obra_direta_id || '')) {
        anterior.usuario_id=null; anterior.mao_obra_direta_id=null;
      }
    }
  }
  return [...mapa.values()].sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR') || a.funcao.localeCompare(b.funcao,'pt-BR'));
}
module.exports={catalogoPessoas};
