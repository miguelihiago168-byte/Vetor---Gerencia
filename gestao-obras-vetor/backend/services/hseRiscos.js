const padrao = Object.freeze({
  nome: 'Matriz 5 × 5',
  metodo: 'produto',
  probabilidade: ['Rara','Improvável','Possível','Provável','Muito provável'],
  severidade: ['Insignificante','Leve','Moderada','Grave','Catastrófica'],
  faixas: [{ate:4,nome:'Baixo',nivel:'baixo'},{ate:9,nome:'Moderado',nivel:'moderado'},{ate:16,nome:'Alto',nivel:'alto'},{ate:25,nome:'Crítico',nivel:'critico'}]
});
const erro = mensagem => Object.assign(new Error(mensagem), { status: 400 });
function metodologia(dados) {
  const b = dados || {};
  const escala = (itens) => Array.isArray(itens) && itens.length >= 2 && itens.length <= 10 && itens.every(x => typeof x === 'string' && x.trim() && x.length <= 100);
  if (typeof b.nome !== 'string' || !b.nome.trim() || b.nome.length > 150 || !escala(b.probabilidade) || !escala(b.severidade) || !Array.isArray(b.faixas) || !b.faixas.length || b.faixas.length > 10) throw erro('Informe nome, escalas e faixas válidas.');
  const metodo=b.metodo || 'produto';if(!['produto','tabela'].includes(metodo))throw erro('Método de cálculo inválido.');
  let tabela=null;
  if(metodo==='tabela'){tabela=b.tabela;if(!Array.isArray(tabela) || tabela.length!==b.probabilidade.length || tabela.some(row=>!Array.isArray(row)||row.length!==b.severidade.length||row.some(n=>!Number.isSafeInteger(n)||n<1||n>100000)))throw erro('Informe um valor inteiro positivo para cada célula da matriz.');}
  let anterior = 0;
  for (const faixa of b.faixas) {
    if (!Number.isSafeInteger(faixa.ate) || faixa.ate <= anterior || typeof faixa.nome !== 'string' || !faixa.nome.trim() || faixa.nome.length > 80) throw erro('As faixas devem ser crescentes e identificadas.');
    const nivel=faixa.nivel || String(faixa.nome).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();if(!['baixo','moderado','alto','critico'].includes(nivel))throw erro('Selecione o nível operacional de cada faixa.');anterior = faixa.ate;
  }
  const maximo=metodo==='produto'?b.probabilidade.length*b.severidade.length:Math.max(...tabela.flat());if (anterior < maximo) throw erro('As faixas precisam cobrir toda a matriz.');
  return {nome:b.nome.trim(),metodo,tabela,probabilidade:b.probabilidade.map(x=>x.trim()),severidade:b.severidade.map(x=>x.trim()),faixas:b.faixas.map(x=>({ate:x.ate,nome:x.nome.trim(),nivel:x.nivel || x.nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}))};
}
function calcular(m, probabilidade, severidade) {
  const p = Number(probabilidade), s = Number(severidade);
  if (!Number.isInteger(p) || p < 1 || p > m.probabilidade.length || !Number.isInteger(s) || s < 1 || s > m.severidade.length) throw erro('Probabilidade ou severidade fora da escala.');
  const valor = m.metodo==='tabela'?m.tabela[p-1][s-1]:p*s,faixa=m.faixas.find(f=>valor<=f.ate);
  return {probabilidade:p,severidade:s,valor,classificacao:faixa.nome,nivel:faixa.nivel || faixa.nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()};
}
function avaliar(dados, matriz) {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw erro('Informe os dados da avaliação.');
  const texto = (v,n=2000) => String(v || '').trim().slice(0,n);
  const dataValida=v=>!v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0,10)===v);
  if(!dataValida(dados.data_avaliacao) || !dataValida(dados.proxima_revisao) || (dados.data_avaliacao && dados.proxima_revisao && dados.proxima_revisao<dados.data_avaliacao))throw erro('Informe datas válidas e revisão posterior à avaliação.');
  if (!texto(dados.atividade,200) || !Array.isArray(dados.perigos) || !dados.perigos.length || dados.perigos.length>100) throw erro('Informe atividade e ao menos um perigo.');
  const perigos=dados.perigos.map(p=>{
    if (!p || !texto(p.perigo) || !texto(p.evento) || !texto(p.consequencia)) throw erro('Informe perigo, evento indesejado e consequência.');
    const controles = Array.isArray(p.controles) ? p.controles : [];
    if (controles.length>100 || controles.some(c=>!c || !['eliminacao','substituicao','engenharia','administrativo','epi'].includes(c.tipo) || !texto(c.descricao))) throw erro('Informe o tipo e a descrição dos controles.');
    const verificado = p.residual_verificado;
    if (verificado && !texto(verificado.evidencia)) throw erro('A avaliação residual verificada exige evidência.');
    return {categoria:texto(p.categoria,150),perigo:texto(p.perigo),evento:texto(p.evento),consequencia:texto(p.consequencia),expostos:texto(p.expostos),
      inicial:calcular(matriz,p.inicial?.probabilidade,p.inicial?.severidade),
      residual_previsto:p.residual_previsto ? calcular(matriz,p.residual_previsto.probabilidade,p.residual_previsto.severidade) : null,
      residual_verificado:verificado ? {...calcular(matriz,verificado.probabilidade,verificado.severidade),evidencia:texto(verificado.evidencia),evidencia_id:Number(verificado.evidencia_id) || null} : null,
      controles:controles.map(c=>({tipo:c.tipo,fase:['existente','adicional'].includes(c.fase)?c.fase:'existente',descricao:texto(c.descricao),responsavel:texto(c.responsavel,200),situacao:texto(c.situacao,100)}))};
  });
  const atividades=dados.atividades_eap_ids || [];if(!Array.isArray(atividades)||atividades.length>100 || atividades.some(x=>!Number.isSafeInteger(Number(x))||Number(x)<=0) || new Set(atividades.map(Number)).size!==atividades.length)throw erro('Vínculos com a EAP inválidos.');
  return {atividade:texto(dados.atividade,200),titulo:texto(dados.titulo,200),segmento:texto(dados.segmento,150),empresa:texto(dados.empresa,200),local:texto(dados.local,200),frente:texto(dados.frente,200),responsavel:texto(dados.responsavel,200),data_avaliacao:texto(dados.data_avaliacao,10),proxima_revisao:texto(dados.proxima_revisao,10),observacoes:texto(dados.observacoes),origem_apr_id:Number(dados.origem_apr_id)||null,origem_apr_versao_id:Number(dados.origem_apr_versao_id)||null,atividades_eap_ids:atividades.map(Number),perigos};
}
function mesmaBaseVerificacao(anterior,atual){
  if(!anterior)return false;
  const base=p=>({perigo:p.perigo,evento:p.evento,consequencia:p.consequencia,inicial:p.inicial && {probabilidade:p.inicial.probabilidade,severidade:p.inicial.severidade},controles:(p.controles || []).map(c=>({tipo:c.tipo,fase:c.fase || 'existente',descricao:c.descricao,responsavel:c.responsavel || '',situacao:c.situacao || ''}))});
  return JSON.stringify(base(anterior))===JSON.stringify(base(atual));
}
module.exports={padrao,metodologia,calcular,avaliar,mesmaBaseVerificacao};
