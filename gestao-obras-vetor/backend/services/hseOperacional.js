const falha=message=>Object.assign(new Error(message),{status:400});
const texto=(v,n=2000)=>String(v ?? '').trim().slice(0,n);
const id=v=>Number.isSafeInteger(Number(v)) && Number(v)>0;
const data=v=>/^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().slice(0,10)===v;
const obrigatorio=(v,nome)=>{const s=texto(v);if(!s)throw falha(`Informe ${nome}.`);return s;};
const enumValue=(v,values,nome)=>{if(!values.includes(v))throw falha(`${nome} inválido.`);return v;};
const arr=(v,max,nome)=>{if(!Array.isArray(v)||v.length>max)throw falha(`${nome} inválido.`);return v;};
const safeDate=(v,nome,required=false)=>{if(!v && !required)return null;if(!data(v))throw falha(`${nome} inválida.`);return v;};
const estadosIniciais={apr:'rascunho',modelo_apr:'rascunho',checklist:'rascunho',inspecao:'planejada',observacao:'aberta',acao:'aberta',dds:'registrado',pt:'rascunho',epi:'entregue',epc:'registrado',incidente:'registrada',ambiental:'registrada',residuo:'registrado'};
const prefixos={apr:'APR',modelo_apr:'MAPR',checklist:'CHK',inspecao:'INS',observacao:'OBS',acao:'ACH',dds:'DDS',pt:'PT',epi:'EPI',epc:'EPC',incidente:'OCO',ambiental:'AMB',residuo:'RES'};
const etapas=v=>arr(v,100,'Etapas').map((e,i)=>({descricao:obrigatorio(e.descricao,`a descrição da etapa ${i+1}`),perigos:arr(e.perigos || [],100,'Perigos').map(p=>({
  perigo:obrigatorio(p.perigo,'o perigo'),evento:obrigatorio(p.evento,'o evento indesejado'),consequencia:obrigatorio(p.consequencia,'a consequência'),
  risco_inicial:texto(p.risco_inicial,150),risco_residual:texto(p.risco_residual,150),avaliacao_inicial:p.avaliacao_inicial || null,avaliacao_residual:p.avaliacao_residual || null,controles:obrigatorio(p.controles,'as medidas de controle'),responsavel:texto(p.responsavel,200),risco_id:id(p.risco_id)?Number(p.risco_id):null,risco_revisao_id:id(p.risco_revisao_id)?Number(p.risco_revisao_id):null,risco_item_indice:Number.isSafeInteger(Number(p.risco_item_indice)) && Number(p.risco_item_indice)>=0 ? Number(p.risco_item_indice):0
}))}));
function normalizar(tipo,b,previous){
  if(!b || typeof b!=='object' || Array.isArray(b))throw falha('Informe os dados do registro.');
  if(tipo==='dds'){
    const participantes=arr(b.participantes || [],500,'Participantes').map(Number);
    if(!participantes.length || participantes.some(x=>!id(x)) || new Set(participantes).size!==participantes.length)throw falha('Selecione participantes distintos da obra.');
    return {titulo:obrigatorio(b.titulo,'o tema'),data:safeDate(b.data,'Data',true),descricao:obrigatorio(b.descricao,'a descrição'),responsavel_id:id(b.responsavel_id)?Number(b.responsavel_id):null,participantes,observacoes:texto(b.observacoes)};
  }
  if(tipo==='pt'){
    const instante=(v,nome)=>{if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(v)||!data(v.slice(0,10))||!Number.isFinite(Date.parse(v)))throw falha(`${nome} inválido.`);return new Date(v).toISOString();};
    const inicio=instante(b.inicio,'Início'),termino=instante(b.termino,'Término');if(termino<=inicio)throw falha('O término deve ocorrer após o início.');
    const verificacoes=arr(b.verificacoes || [],100,'Verificações').map(v=>({descricao:obrigatorio(v.descricao,'a verificação'),confirmada:v.confirmada===true}));
    if(!verificacoes.length || !id(b.apr_id))throw falha('Informe uma APR e ao menos uma verificação prévia.');
    return {titulo:obrigatorio(b.titulo,'a atividade'),local:obrigatorio(b.local,'o local'),apr_id:Number(b.apr_id),responsavel_id:id(b.responsavel_id)?Number(b.responsavel_id):null,equipe:obrigatorio(b.equipe,'a equipe envolvida'),inicio,termino,requisitos:obrigatorio(b.requisitos,'os requisitos de segurança'),verificacoes,observacoes:texto(b.observacoes)};
  }
  if(tipo==='epi'){
    const quantidade=Number(b.quantidade);if(!id(b.vinculo_id)||!Number.isInteger(quantidade)||quantidade<1||quantidade>100000 || (b.insumo_id && !id(b.insumo_id)) || (b.ativo_id && !id(b.ativo_id)) || (b.insumo_id && b.ativo_id))throw falha('Informe colaborador, equipamento e quantidade válidos.');
    return {titulo:obrigatorio(b.titulo,'o equipamento'),vinculo_id:Number(b.vinculo_id),insumo_id:b.insumo_id?Number(b.insumo_id):null,ativo_id:b.ativo_id?Number(b.ativo_id):null,especificacao:texto(b.especificacao,500),quantidade,data:safeDate(b.data,'Data da entrega',true),responsavel_id:id(b.responsavel_id)?Number(b.responsavel_id):null,observacoes:texto(b.observacoes)};
  }
  if(tipo==='epc'){if(b.ativo_id && !id(b.ativo_id))throw falha('Ativo inválido.');return {titulo:obrigatorio(b.titulo,'o tipo de EPC'),ativo_id:id(b.ativo_id)?Number(b.ativo_id):null,local:obrigatorio(b.local,'o local'),responsavel_id:id(b.responsavel_id)?Number(b.responsavel_id):null,data:safeDate(b.data,'Data da verificação',true),condicao:enumValue(b.condicao,['adequada','inadequada','nao_verificada'],'Condição'),observacoes:texto(b.observacoes)};}
  if(tipo==='incidente'){
    const pessoas=arr(b.pessoas || [],100,'Pessoas envolvidas').map(Number);if(pessoas.some(x=>!id(x))||new Set(pessoas).size!==pessoas.length)throw falha('Pessoas envolvidas inválidas.');
    const hora=obrigatorio(b.hora,'a hora');if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora))throw falha('Hora inválida.');
    return {titulo:obrigatorio(b.titulo,'o título'),data:safeDate(b.data,'Data',true),hora,local:obrigatorio(b.local,'o local'),categoria:enumValue(b.categoria,['acidente_com_lesao','acidente_sem_lesao','quase_acidente','incidente_ambiental','ocorrencia_seguranca'],'Categoria'),descricao:obrigatorio(b.descricao,'a descrição'),gravidade:enumValue(b.gravidade,['baixa','moderada','alta','critica'],'Gravidade'),pessoas,medidas_imediatas:texto(b.medidas_imediatas),causas:texto(b.causas),medidas_preventivas:texto(b.medidas_preventivas),responsavel_id:id(b.responsavel_id)?Number(b.responsavel_id):null};
  }
  if(tipo==='ambiental')return {titulo:obrigatorio(b.titulo,'o título'),data:safeDate(b.data,'Data',true),local:obrigatorio(b.local,'o local'),categoria:obrigatorio(b.categoria,'a classificação ambiental'),descricao:obrigatorio(b.descricao,'a descrição'),medidas_imediatas:texto(b.medidas_imediatas),responsavel_id:id(b.responsavel_id)?Number(b.responsavel_id):null};
  if(tipo==='residuo'){const quantidade=Number(b.quantidade);if(!Number.isFinite(quantidade)||quantidade<=0||quantidade>1000000000)throw falha('Quantidade inválida.');return {titulo:obrigatorio(b.titulo,'o tipo de resíduo'),quantidade,unidade:obrigatorio(b.unidade,'a unidade'),data:safeDate(b.data,'Data',true),origem:obrigatorio(b.origem,'a origem'),destinacao:obrigatorio(b.destinacao,'a destinação'),empresa:obrigatorio(b.empresa,'a empresa responsável'),observacoes:texto(b.observacoes)};}
  if(['apr','modelo_apr'].includes(tipo)){
    const passos=etapas(b.etapas || []);if(!passos.length || passos.some(x=>!x.perigos.length))throw falha('Informe pelo menos uma etapa e um perigo por etapa.');
    return {titulo:obrigatorio(b.titulo,'o título'),atividade:obrigatorio(b.atividade,'a atividade'),empresa:texto(b.empresa,200),frente:texto(b.frente,200),local:texto(b.local,200),objetivo:texto(b.objetivo),equipamentos:texto(b.equipamentos),ferramentas:texto(b.ferramentas),materiais:texto(b.materiais),funcoes:texto(b.funcoes),quantidade:Number.isInteger(Number(b.quantidade)) && Number(b.quantidade)>=0 ? Number(b.quantidade):0,condicoes:texto(b.condicoes),observacoes:texto(b.observacoes),data_execucao:safeDate(b.data_execucao,'Data de execução'),segmento:texto(b.segmento,150),categoria:texto(b.categoria,150),etapas:passos};
  }
  if(tipo==='checklist'){
    const itens=arr(b.itens || [],200,'Itens').map((x,i)=>({chave:texto(x.chave,80)||String(i+1),pergunta:obrigatorio(x.pergunta,'a pergunta'),orientacao:texto(x.orientacao),criticidade:enumValue(x.criticidade || 'normal',['normal','critica'],'Criticidade'),evidencia_obrigatoria:Boolean(x.evidencia_obrigatoria)}));
    if(!itens.length || new Set(itens.map(x=>x.chave)).size!==itens.length)throw falha('Informe itens com identificadores distintos.');
    return {titulo:obrigatorio(b.titulo,'o título'),descricao:texto(b.descricao),categoria:texto(b.categoria,150),segmento:texto(b.segmento,150),itens};
  }
  if(tipo==='inspecao'){
    const modelo=previous?.modelo || b.modelo;
    if(!modelo || !id(modelo.id) || !id(modelo.versao_id) || !Array.isArray(modelo.itens))throw falha('Selecione um checklist ativo.');
    const respostas=arr(b.respostas || [],200,'Respostas');
    if(new Set(respostas.map(x=>String(x.chave))).size!==respostas.length || respostas.some(x=>!modelo.itens.some(i=>i.chave===x.chave)))throw falha('Itens de resposta inválidos.');
    return {titulo:obrigatorio(b.titulo,'o título'),tipo:texto(b.tipo,150),data:safeDate(b.data,'Data',true),prazo:safeDate(b.prazo,'Prazo'),local:texto(b.local,200),frente:texto(b.frente,200),empresa:texto(b.empresa,200),inspetor_id:id(b.inspetor_id)?Number(b.inspetor_id):null,observacoes:texto(b.observacoes),extraordinaria:Boolean(b.extraordinaria),modelo,respostas:respostas.map(r=>({chave:r.chave,resultado:enumValue(r.resultado,['conforme','nao_conforme','nao_aplicavel','nao_verificado'],'Resposta'),observacao:texto(r.observacao)}))};
  }
  if(tipo==='observacao'){
    const r={titulo:obrigatorio(b.titulo,'o título'),categoria:enumValue(b.categoria,['condicao_insegura','comportamento_inseguro','falha_controle','desvio_procedimento','exposicao_perigo','observacao_preventiva','boa_pratica','melhoria'],'Categoria'),criticidade:enumValue(b.criticidade || 'normal',['normal','alta','critica'],'Criticidade'),descricao:obrigatorio(b.descricao,'a descrição'),data:safeDate(b.data,'Data',true),hora:texto(b.hora,5),empresa:texto(b.empresa,200),local:texto(b.local,200),frente:texto(b.frente,200),perigo:texto(b.perigo),medida_imediata:texto(b.medida_imediata),item_origem:texto(b.item_origem,80),responsavel_id:id(b.responsavel_id)?Number(b.responsavel_id):null,interrupcao:enumValue(b.interrupcao || 'nao_registrada',['nao_registrada','necessidade_identificada','decidida'],'Decisão de interrupção')};
    if(r.hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(r.hora))throw falha('Hora inválida.');
    if(r.criticidade==='critica' && (!r.responsavel_id || !r.medida_imediata))throw falha('Uma observação crítica exige responsável e providência imediata.');return r;
  }
  if(tipo==='acao')return {titulo:obrigatorio(b.titulo,'o título'),descricao:obrigatorio(b.descricao,'a descrição'),tipo:enumValue(b.tipo,['preventiva','corretiva','contencao','melhoria'],'Tipo de ação'),criticidade:enumValue(b.criticidade || 'normal',['normal','alta','critica'],'Criticidade'),empresa:texto(b.empresa,200),frente:texto(b.frente,200),responsavel_id:id(b.responsavel_id)?Number(b.responsavel_id):null,prazo:safeDate(b.prazo,'Prazo',true),justificativa:texto(b.justificativa),resultado:texto(b.resultado),execucao_em:previous?.execucao_em || null,executor_id:previous?.executor_id || null,verificador_id:previous?.verificador_id || null,verificado_em:previous?.verificado_em || null};
  throw falha('Tipo de registro inválido.');
}
const fluxos={
  apr:{rascunho:['aguardando_revisao','cancelada'],devolvida:['aguardando_revisao','cancelada'],aguardando_revisao:['devolvida','aguardando_aprovacao'],aguardando_aprovacao:['devolvida','aprovada'],aprovada:[]},
  modelo_apr:{rascunho:['ativo','arquivado'],ativo:['arquivado']},
  checklist:{rascunho:['ativo','arquivado'],ativo:['arquivado']},
  inspecao:{planejada:['em_andamento','cancelada'],em_andamento:['aguardando_conclusao','cancelada'],aguardando_conclusao:['em_andamento','concluida','cancelada']},
  observacao:{aberta:['em_tratamento','encerrada'],em_tratamento:['aberta','encerrada']},
  acao:{aberta:['em_andamento','cancelada'],em_andamento:['aguardando_verificacao','cancelada'],aguardando_verificacao:['devolvida','concluida'],devolvida:['em_andamento','cancelada']}
  ,dds:{registrado:[]},pt:{rascunho:['aguardando_aprovacao','cancelada'],aguardando_aprovacao:['aprovada','rejeitada','cancelada'],rejeitada:['rascunho','cancelada'],aprovada:['em_execucao','suspensa','cancelada'],em_execucao:['encerrada','suspensa'],suspensa:['aguardando_aprovacao','encerrada','cancelada']},epi:{entregue:['devolvido','substituido']},epc:{registrado:[]},incidente:{registrada:['em_analise'],em_analise:['acoes_em_andamento'],acoes_em_andamento:['aguardando_verificacao'],aguardando_verificacao:['acoes_em_andamento','encerrada']},ambiental:{registrada:['em_tratamento'],em_tratamento:['encerrada']},residuo:{registrado:[]}
};
function estadoPt(registro,agora=Date.now()){
  const fim=Date.parse(registro.dados.termino),inicio=Date.parse(registro.dados.inicio);
  if(['aprovada','em_execucao','suspensa'].includes(registro.estado) && agora>=fim)return 'expirada';
  if(registro.estado==='aprovada' && agora<inicio)return 'aguardando_inicio';
  return registro.estado;
}
function validarTransicao(tipo,anterior,destino,contexto){
  if(!(fluxos[tipo]?.[anterior.estado] || []).includes(destino))throw Object.assign(new Error('Transição de estado inválida.'),{status:409});
  if(tipo==='apr' && destino==='aprovada' && !contexto.aprovar)throw Object.assign(new Error('Sem permissão para aprovar APR.'),{status:403});
  if(tipo==='inspecao' && destino==='concluida'){
    const d=anterior.dados;
    if(d.modelo.itens.some(i=>!d.respostas.some(r=>r.chave===i.chave)))throw Object.assign(new Error('Responda todos os itens antes de concluir.'),{status:409});
    if(d.modelo.itens.some(i=>i.evidencia_obrigatoria && !contexto.evidencias.includes(i.chave)))throw Object.assign(new Error('Anexe as evidências obrigatórias dos itens.'),{status:409});
  }
  if(tipo==='acao' && destino==='aguardando_verificacao' && !contexto.evidencias.length && !texto(contexto.justificativa))throw Object.assign(new Error('Informe evidência ou justificativa para execução.'),{status:409});
  if(tipo==='acao' && destino==='concluida' && (!contexto.verificar || Number(anterior.dados.executor_id)===Number(contexto.usuario)))throw Object.assign(new Error('A verificação exige usuário autorizado diferente do executor.'),{status:403});
  if(tipo==='acao' && destino==='devolvida' && !contexto.verificar)throw Object.assign(new Error('Sem permissão para verificar a ação.'),{status:403});
  if(tipo==='pt'){
    if(destino==='aprovada' && !contexto.aprovarPt)throw Object.assign(new Error('Sem permissão para aprovar PT.'),{status:403});
    if(destino==='aprovada' && anterior.dados.verificacoes.some(v=>!v.confirmada))throw Object.assign(new Error('Confirme as verificações prévias antes da aprovação.'),{status:409});
    if(['aprovada','em_execucao','aguardando_aprovacao'].includes(destino) && Date.now()>=Date.parse(anterior.dados.termino))throw Object.assign(new Error('O prazo previsto da PT expirou.'),{status:409});
    if(destino==='em_execucao' && Date.now()<Date.parse(anterior.dados.inicio))throw Object.assign(new Error('A PT ainda não está no período previsto.'),{status:409});
  }
  if(tipo==='incidente' && destino==='encerrada' && !contexto.verificar)throw Object.assign(new Error('O encerramento exige verificador autorizado.'),{status:403});
}
function conformidade(d){const respostas=d.respostas || [];const conformes=respostas.filter(r=>r.resultado==='conforme').length,naoConformes=respostas.filter(r=>r.resultado==='nao_conforme').length,naoVerificados=(d.modelo?.itens?.length || 0)-respostas.filter(r=>r.resultado!=='nao_verificado').length;return {conformes,nao_conformes:naoConformes,nao_verificados:naoVerificados,percentual:conformes+naoConformes ? 100*conformes/(conformes+naoConformes):null};}
module.exports={id,data,texto,normalizar,validarTransicao,estadoPt,conformidade,estadosIniciais,prefixos};
