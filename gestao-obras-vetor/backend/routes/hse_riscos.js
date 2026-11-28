const express=require('express');
const multer=require('multer');
const {auth}=require('../middleware/auth');
const {PERMISSIONS,hasPermission,assertProjectAccess}=require('../middleware/rbac');
const {getQuery,allQuery,withClient}=require('../config/database');
const regras=require('../services/hseRiscos');
const router=express.Router();
router.use(auth);
const falha=(status,message)=>Object.assign(new Error(message),{status});
const idValido=id=>Number.isSafeInteger(Number(id)) && Number(id)>0;
const scope=req=>[req.tenantId,Number(req.params.projetoId)];
const respostaErro=(res,e)=>{if(e.status)return res.status(e.status).json({erro:e.message});console.error('[HSE riscos]',e);return res.status(500).json({erro:'Não foi possível concluir a operação de riscos.'});};
const handle=fn=>async(req,res)=>{try{await fn(req,res);}catch(e){respostaErro(res,e);}};
router.use('/:projetoId',async(req,res,next)=>{
  try{
    if(!idValido(req.params.projetoId))return res.status(400).json({erro:'Obra inválida.'});
    if(!await assertProjectAccess(req,res,Number(req.params.projetoId)))return;
    const projeto=await getQuery('SELECT id FROM projetos WHERE tenant_id=? AND id=?',scope(req));
    if(!projeto)return res.status(404).json({erro:'Obra não encontrada.'});
    const config=await getQuery('SELECT dados FROM hse_configuracoes_versoes WHERE tenant_id=? AND projeto_id=? ORDER BY criado_em DESC,id DESC LIMIT 1',scope(req));
    const usuario=Number(req.usuario.id),responsavel=Number(config?.dados?.responsavel_id)===usuario, validador=(config?.dados?.validadores || []).map(Number).includes(usuario);
    req.riscoAccess={view:hasPermission(req.usuario,PERMISSIONS.HSE_VIEW)||responsavel||validador,manage:hasPermission(req.usuario,PERMISSIONS.HSE_RISKS_MANAGE)||responsavel,approve:hasPermission(req.usuario,PERMISSIONS.HSE_RISKS_APPROVE),separar:!!config?.dados?.separar_papeis_hse};
    if(!req.riscoAccess.view)return res.status(403).json({erro:'Sem acesso HSE nesta obra.'});
    next();
  }catch(e){respostaErro(res,e);}
});
const manage=(req,res,next)=>req.riscoAccess.manage ? next() : res.status(403).json({erro:'Sem permissão para gerenciar riscos.'});
const lockProject=async(client,req)=>client.query('SELECT id FROM projetos WHERE tenant_id=$1 AND id=$2 FOR UPDATE',scope(req));
const matrix=async(client,req)=>{
  let r=await client.query('SELECT * FROM hse_metodologias_risco WHERE tenant_id=$1 AND projeto_id=$2 ORDER BY versao DESC LIMIT 1',scope(req));
  if(!r.rowCount){r=await client.query('INSERT INTO hse_metodologias_risco (tenant_id,projeto_id,versao,dados,criado_por) VALUES ($1,$2,1,$3,$4) RETURNING *',[...scope(req),JSON.stringify(regras.padrao),req.usuario.id]);}
  return r.rows[0];
};
const history=(client,req,id,evento,comentario='')=>client.query('INSERT INTO hse_risco_historico (tenant_id,projeto_id,revisao_id,evento,comentario,usuario_id) VALUES ($1,$2,$3,$4,$5,$6)',[...scope(req),id,evento,String(comentario || '').trim().slice(0,2000),req.usuario.id]);
const validarOrigem=async(c,req,dados)=>{if(!dados.origem_apr_id && !dados.origem_apr_versao_id)return;if(!idValido(dados.origem_apr_id)||!idValido(dados.origem_apr_versao_id))throw falha(400,'Origem APR inválida.');const origem=await c.query("SELECT v.id FROM hse_operacionais o JOIN hse_operacional_versoes v ON (v.tenant_id,v.projeto_id,v.registro_id)=(o.tenant_id,o.projeto_id,o.id) WHERE o.tenant_id=$1 AND o.projeto_id=$2 AND o.id=$3 AND o.tipo='apr' AND v.id=$4",[...scope(req),dados.origem_apr_id,dados.origem_apr_versao_id]);if(!origem.rowCount)throw falha(400,'APR de origem não encontrada nesta obra.');};
const salvarEap=async(c,req,dados,riscoId,revisaoId)=>{const ids=dados.atividades_eap_ids || [];let atividades=[];if(ids.length){atividades=(await c.query('SELECT id,codigo_eap,nome,descricao FROM atividades_eap WHERE tenant_id=$1 AND projeto_id=$2 AND id=ANY($3::bigint[])',[...scope(req),ids])).rows;if(atividades.length!==ids.length)throw falha(400,'Atividade da EAP não encontrada nesta obra.');}await c.query('DELETE FROM hse_risco_eap_links WHERE tenant_id=$1 AND projeto_id=$2 AND risco_id=$3 AND revisao_id=$4',[...scope(req),riscoId,revisaoId]);for(const a of atividades)await c.query('INSERT INTO hse_risco_eap_links (tenant_id,projeto_id,risco_id,revisao_id,atividade_id,atividade_snapshot,criado_por) VALUES ($1,$2,$3,$4,$5,$6,$7)',[...scope(req),riscoId,revisaoId,a.id,JSON.stringify({codigo:a.codigo_eap,nome:a.nome || a.descricao}),req.usuario.id]);};
const revision=async(client,req,lock=true)=>{
  if(!idValido(req.params.riscoId))throw falha(400,'Risco inválido.');
  if(lock){const parent=await client.query('SELECT id FROM hse_riscos WHERE tenant_id=$1 AND projeto_id=$2 AND id=$3 FOR UPDATE',[...scope(req),req.params.riscoId]);if(!parent.rowCount)throw falha(404,'Risco não encontrado.');}
  const r=await client.query(`SELECT v.*,r.codigo,m.dados AS metodologia FROM hse_risco_revisoes v JOIN hse_riscos r ON (r.tenant_id,r.projeto_id,r.id)=(v.tenant_id,v.projeto_id,v.risco_id) JOIN hse_metodologias_risco m ON (m.tenant_id,m.projeto_id,m.id)=(v.tenant_id,v.projeto_id,v.metodologia_id) WHERE v.tenant_id=$1 AND v.projeto_id=$2 AND v.risco_id=$3 ORDER BY v.revisao DESC LIMIT 1`,[...scope(req),req.params.riscoId]);
  if(!r.rowCount)throw falha(404,'Risco não encontrado.');return r.rows[0];
};
router.get('/:projetoId/acesso',(req,res)=>res.json(req.riscoAccess));
router.get('/:projetoId/metodologia',handle(async(req,res)=>{
  const m=await getQuery('SELECT id,versao,dados,criado_por,criado_em FROM hse_metodologias_risco WHERE tenant_id=? AND projeto_id=? ORDER BY versao DESC LIMIT 1',scope(req));
  res.json(m || {id:null,versao:0,dados:regras.padrao});
}));
router.post('/:projetoId/metodologia',manage,handle(async(req,res)=>{
  const dados=regras.metodologia(req.body);
  const m=await withClient(async c=>{await lockProject(c,req);const v=await c.query('SELECT COALESCE(MAX(versao),0)+1 AS n FROM hse_metodologias_risco WHERE tenant_id=$1 AND projeto_id=$2',scope(req));return (await c.query('INSERT INTO hse_metodologias_risco (tenant_id,projeto_id,versao,dados,criado_por) VALUES ($1,$2,$3,$4,$5) RETURNING id,versao,dados',[...scope(req),v.rows[0].n,JSON.stringify(dados),req.usuario.id])).rows[0];});res.status(201).json(m);
}));
router.get('/:projetoId',handle(async(req,res)=>{
  const limit=req.query.limit==null?100:Number(req.query.limit),offset=req.query.offset==null?0:Number(req.query.offset);if(!Number.isSafeInteger(limit)||limit<1||limit>500||!Number.isSafeInteger(offset)||offset<0||offset>1000000)throw falha(400,'Paginação inválida.');
  const rows=await allQuery(`SELECT r.id,r.codigo,v.id AS revisao_id,v.revisao,v.estado,v.dados,v.atualizado_em,m.versao AS metodologia_versao FROM hse_riscos r JOIN LATERAL (SELECT * FROM hse_risco_revisoes WHERE tenant_id=r.tenant_id AND projeto_id=r.projeto_id AND risco_id=r.id ORDER BY revisao DESC LIMIT 1) v ON true JOIN hse_metodologias_risco m ON (m.tenant_id,m.projeto_id,m.id)=(v.tenant_id,v.projeto_id,v.metodologia_id) WHERE r.tenant_id=? AND r.projeto_id=? ORDER BY v.atualizado_em DESC,r.id DESC LIMIT ? OFFSET ?`,[...scope(req),limit+1,offset]);res.set('X-Has-More',rows.length>limit?'true':'false');res.json(rows.slice(0,limit));
}));
router.post('/:projetoId',manage,handle(async(req,res)=>{
  const result=await withClient(async c=>{
    await lockProject(c,req);const m=await matrix(c,req);const dados=regras.avaliar(req.body,m.dados);await validarOrigem(c,req,dados);if(dados.perigos.some(p=>p.residual_verificado))throw falha(400,'Salve o rascunho e anexe evidência antes de registrar o residual verificado.');
    const seq=await c.query('SELECT COALESCE(MAX(id),0)+1 AS n FROM hse_riscos WHERE tenant_id=$1 AND projeto_id=$2',scope(req));
    const codigo=`RIS-${String(seq.rows[0].n).padStart(4,'0')}`;
    const r=await c.query('INSERT INTO hse_riscos (tenant_id,projeto_id,codigo,criado_por) VALUES ($1,$2,$3,$4) RETURNING id,codigo',[...scope(req),codigo,req.usuario.id]);
    const v=await c.query("INSERT INTO hse_risco_revisoes (tenant_id,projeto_id,risco_id,revisao,metodologia_id,estado,dados,criado_por) VALUES ($1,$2,$3,1,$4,'rascunho',$5,$6) RETURNING id",[...scope(req),r.rows[0].id,m.id,JSON.stringify(dados),req.usuario.id]);
    await salvarEap(c,req,dados,r.rows[0].id,v.rows[0].id);await history(c,req,v.rows[0].id,'criada');return r.rows[0];});res.status(201).json(result);
}));
router.get('/:projetoId/:riscoId',handle(async(req,res)=>{
  if(!idValido(req.params.riscoId))throw falha(400,'Risco inválido.');
  const rows=await allQuery(`SELECT v.*,m.versao AS metodologia_versao,m.dados AS metodologia,r.codigo FROM hse_risco_revisoes v JOIN hse_riscos r ON (r.tenant_id,r.projeto_id,r.id)=(v.tenant_id,v.projeto_id,v.risco_id) JOIN hse_metodologias_risco m ON (m.tenant_id,m.projeto_id,m.id)=(v.tenant_id,v.projeto_id,v.metodologia_id) WHERE v.tenant_id=? AND v.projeto_id=? AND v.risco_id=? ORDER BY v.revisao DESC`,[...scope(req),req.params.riscoId]);
  if(!rows.length)throw falha(404,'Risco não encontrado.');
  const eventos=await allQuery(`SELECT h.*,u.nome AS usuario_nome FROM hse_risco_historico h JOIN hse_risco_revisoes v ON (v.tenant_id,v.projeto_id,v.id)=(h.tenant_id,h.projeto_id,h.revisao_id) LEFT JOIN usuarios u ON u.id=h.usuario_id WHERE h.tenant_id=? AND h.projeto_id=? AND v.risco_id=? ORDER BY h.criado_em,h.id`,[...scope(req),req.params.riscoId]);const evidencias=await allQuery('SELECT id,nome,tipo,criado_por,criado_em FROM hse_risco_evidencias WHERE tenant_id=? AND projeto_id=? AND risco_id=? ORDER BY id',[...scope(req),req.params.riscoId]);res.json({revisoes:rows,historico:eventos,evidencias});
}));
router.put('/:projetoId/:riscoId',manage,handle(async(req,res)=>{
  await withClient(async c=>{const v=await revision(c,req);if(!['rascunho','em_revisao'].includes(v.estado))throw falha(409,'Somente rascunhos ou revisões em elaboração podem ser alterados.');let matriz=v.metodologia,metodologiaId=v.metodologia_id;const mudanca=req.body.metodologia_id && Number(req.body.metodologia_id)!==Number(v.metodologia_id);if(mudanca){const atual=await c.query('SELECT id,dados FROM hse_metodologias_risco WHERE tenant_id=$1 AND projeto_id=$2 ORDER BY versao DESC LIMIT 1',scope(req));if(!atual.rowCount || Number(atual.rows[0].id)!==Number(req.body.metodologia_id))throw falha(409,'Selecione a metodologia vigente da obra.');matriz=atual.rows[0].dados;metodologiaId=atual.rows[0].id;}const dados=regras.avaliar(req.body,matriz);await validarOrigem(c,req,dados);if(mudanca)dados.perigos.forEach(p=>{p.residual_verificado=null;});for(let i=0;i<dados.perigos.length;i++){const p=dados.perigos[i];if(p.residual_verificado){if(!regras.mesmaBaseVerificacao(v.dados.perigos[i],p))throw falha(409,'Salve primeiro as alterações do perigo e dos controles; depois registre a verificação residual.');if(!p.controles.length || p.controles.some(x=>x.fase==='adicional' && !['implantado','verificado'].includes(x.situacao)))throw falha(409,'Confirme a implantação dos controles adicionais antes de verificar o risco residual.');const evidence=await c.query('SELECT id FROM hse_risco_evidencias WHERE tenant_id=$1 AND projeto_id=$2 AND risco_id=$3 AND id=$4',[...scope(req),v.risco_id,p.residual_verificado.evidencia_id]);if(!evidence.rowCount)throw falha(400,'Selecione uma evidência anexada a este risco.');}}await salvarEap(c,req,dados,v.risco_id,v.id);await c.query('UPDATE hse_risco_revisoes SET dados=$1,metodologia_id=$2,atualizado_em=NOW() WHERE tenant_id=$3 AND projeto_id=$4 AND id=$5',[JSON.stringify(dados),metodologiaId,...scope(req),v.id]);await history(c,req,v.id,'editada');});res.json({ok:true});
}));
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:10*1024*1024,files:1}}).single('arquivo');
router.post('/:projetoId/:riscoId/evidencias',manage,(req,res,next)=>upload(req,res,e=>e?res.status(e.code==='LIMIT_FILE_SIZE'?413:400).json({erro:'Arquivo inválido ou maior que 10 MB.'}):next()),handle(async(req,res)=>{
  const b=req.file?.buffer,tipo=b?.subarray(0,5).toString()==='%PDF-'?'application/pdf':b?.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))?'image/png':b?.subarray(0,3).equals(Buffer.from('ffd8ff','hex'))?'image/jpeg':null;if(!tipo)throw falha(400,'Envie PDF, PNG ou JPEG válido.');const nome=String(req.file.originalname||'arquivo').replace(/[\\/\x00-\x1f\x7f]/g,'_').slice(0,200);
  const file=await withClient(async c=>{const v=await revision(c,req);if(!['rascunho','em_revisao'].includes(v.estado))throw falha(409,'Evidências só podem ser anexadas em rascunho ou revisão.');const r=await c.query('INSERT INTO hse_risco_evidencias (tenant_id,projeto_id,risco_id,nome,tipo,conteudo,criado_por) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id,nome,tipo',[...scope(req),v.risco_id,nome,tipo,b,req.usuario.id]);await history(c,req,v.id,'evidencia_adicionada',nome);return r.rows[0];});res.status(201).json(file);
}));
router.get('/:projetoId/:riscoId/evidencias/:evidenciaId',handle(async(req,res)=>{if(!idValido(req.params.riscoId)||!idValido(req.params.evidenciaId))throw falha(400,'Evidência inválida.');const doc=await getQuery('SELECT nome,tipo,conteudo FROM hse_risco_evidencias WHERE tenant_id=? AND projeto_id=? AND risco_id=? AND id=?',[...scope(req),req.params.riscoId,req.params.evidenciaId]);if(!doc)throw falha(404,'Evidência não encontrada.');res.set({'Content-Type':doc.tipo,'Content-Disposition':`attachment; filename="${doc.nome.replace(/[^a-zA-Z0-9._-]/g,'_')}"`,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'});res.send(doc.conteudo);}));
router.post('/:projetoId/:riscoId/revisoes',manage,handle(async(req,res)=>{
  const motivo=String(req.body?.motivo || '').trim();if(!motivo)throw falha(400,'Informe o motivo da revisão.');
  const result=await withClient(async c=>{await lockProject(c,req);const v=await revision(c,req);if(v.estado!=='aprovada')throw falha(409,'Apenas uma avaliação aprovada pode ser revisada.');const copia={...v.dados,perigos:v.dados.perigos.map(p=>({...p,residual_verificado:null}))};const dados=regras.avaliar(copia,v.metodologia);const r=await c.query("INSERT INTO hse_risco_revisoes (tenant_id,projeto_id,risco_id,revisao,metodologia_id,estado,dados,motivo,criado_por) VALUES ($1,$2,$3,$4,$5,'em_revisao',$6,$7,$8) RETURNING id,revisao",[...scope(req),v.risco_id,v.revisao+1,v.metodologia_id,JSON.stringify(dados),motivo.slice(0,2000),req.usuario.id]);await c.query('INSERT INTO hse_risco_eap_links (tenant_id,projeto_id,risco_id,revisao_id,atividade_id,atividade_snapshot,criado_por) SELECT tenant_id,projeto_id,risco_id,$1,atividade_id,atividade_snapshot,$2 FROM hse_risco_eap_links WHERE tenant_id=$3 AND projeto_id=$4 AND risco_id=$5 AND revisao_id=$6',[r.rows[0].id,req.usuario.id,...scope(req),v.risco_id,v.id]);await history(c,req,r.rows[0].id,'em_revisao',motivo);return r.rows[0];});res.status(201).json(result);
}));
router.post('/:projetoId/:riscoId/transicao',handle(async(req,res)=>{
  const destino=String(req.body?.estado || '');
  if(destino==='aprovada' && !req.riscoAccess.approve)return res.status(403).json({erro:'Sem permissão para aprovar riscos.'});
  if(destino!=='aprovada' && !req.riscoAccess.manage)return res.status(403).json({erro:'Sem permissão para gerenciar riscos.'});
  await withClient(async c=>{const v=await revision(c,req);const permitidas={rascunho:['aguardando_revisao','arquivada'],em_revisao:['aguardando_revisao','arquivada'],aguardando_revisao:['rascunho','aguardando_aprovacao'],aguardando_aprovacao:['rascunho','aprovada'],aprovada:['arquivada']};if(!(permitidas[v.estado] || []).includes(destino))throw falha(409,'Transição de estado inválida.');
    if(destino==='rascunho' && !String(req.body?.comentario || '').trim())throw falha(400,'Informe o motivo da devolução.');
    if(req.riscoAccess.separar && ['aguardando_aprovacao','aprovada'].includes(destino)){if(Number(v.criado_por)===Number(req.usuario.id))throw falha(403,'O autor não pode revisar ou aprovar esta avaliação.');if(destino==='aprovada'){const reviewer=(await c.query("SELECT usuario_id FROM hse_risco_historico WHERE tenant_id=$1 AND projeto_id=$2 AND revisao_id=$3 AND evento='aguardando_aprovacao' ORDER BY id DESC LIMIT 1",[...scope(req),v.id])).rows[0];if(!reviewer || Number(reviewer.usuario_id)===Number(req.usuario.id))throw falha(403,'A aprovação exige pessoa distinta do revisor.');}}
    if(['aguardando_revisao','aguardando_aprovacao','aprovada'].includes(destino)){const nivel=p=>String(p.inicial?.nivel || p.inicial?.classificacao || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();if((v.dados.perigos || []).some(p=>!['baixo','moderado','alto','critico'].includes(nivel(p))))throw falha(409,'Defina um nível operacional na metodologia antes de encaminhar a avaliação.');const exige=(v.dados.perigos || []).filter(p=>['alto','critico'].includes(nivel(p)));if(exige.length && (!v.dados.responsavel || exige.some(p=>!p.controles?.length)))throw falha(409,'Riscos altos ou críticos exigem responsável e medidas de controle.');}
    if(destino==='aprovada'){const anteriores=await c.query("UPDATE hse_risco_revisoes SET estado='substituida',atualizado_em=NOW() WHERE tenant_id=$1 AND projeto_id=$2 AND risco_id=$3 AND estado='aprovada' RETURNING id",[...scope(req),v.risco_id]);for(const anterior of anteriores.rows)await history(c,req,anterior.id,'substituida',`Substituída pela revisão ${v.revisao}.`);}
    await c.query('UPDATE hse_risco_revisoes SET estado=$1,atualizado_em=NOW() WHERE tenant_id=$2 AND projeto_id=$3 AND id=$4',[destino,...scope(req),v.id]);await history(c,req,v.id,destino,req.body?.comentario);});res.json({ok:true});
}));
module.exports=router;
