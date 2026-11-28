const express = require('express');
const multer = require('multer');
const { auth } = require('../middleware/auth');
const { PERMISSIONS, hasPermission, assertProjectAccess } = require('../middleware/rbac');
const { allQuery, getQuery, withClient, allWithClient, getWithClient } = require('../config/database');
const { validDate } = require('../services/relatorioSemanalService');
const { consultarConformidade, consultarIndicadores, consolidarHsePeriodo } = require('../services/hseConsolidacaoPeriodo');
const router = express.Router();
router.use(auth);

const manage = (req,res,next)=>req.hseAccess?.manage ? next() : res.status(403).json({erro:'Sem permissao para alterar dados HSE.'});
const documentsView = (req,res,next)=>req.hseAccess?.view ? next() : res.status(403).json({erro:'Sem permissao para consultar documentos HSE.'});
const idValido = v => Number.isSafeInteger(Number(v)) && Number(v) > 0;
const validHsePeriod=(inicio,fim)=>validDate(inicio) && validDate(fim) && fim>=inicio && Date.parse(`${fim}T00:00:00Z`)-Date.parse(`${inicio}T00:00:00Z`)<=365*86400000;
const pagina = req => {
  const limit=req.query.limit==null ? 100 : Number(req.query.limit),offset=req.query.offset==null ? 0 : Number(req.query.offset);
  if (!Number.isSafeInteger(limit) || limit<1 || limit>500 || !Number.isSafeInteger(offset) || offset<0 || offset>1000000) throw falha(400,'Paginacao invalida.');
  return {limit,offset};
};
const erro = (res, e) => { if (e.status) return res.status(e.status).json({erro:e.message}); console.error('[HSE fundacao]',e); return res.status(500).json({erro:'Nao foi possivel concluir a operacao HSE.'}); };
const falha = (status,message) => Object.assign(new Error(message),{status});
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:10*1024*1024,files:1}}).single('arquivo');
const uploadArquivo=(req,res,next)=>upload(req,res,err=>err ? res.status(err.code==='LIMIT_FILE_SIZE' ? 413 : 400).json({erro:err.code==='LIMIT_FILE_SIZE' ? 'O arquivo excede 10 MB.' : 'Arquivo invalido.'}) : next());
const tipoArquivo=buffer=>{
  if (!buffer || buffer.length<8) return null;
  if (buffer.subarray(0,5).toString('ascii')==='%PDF-') return 'application/pdf';
  if (buffer.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) return 'image/png';
  if (buffer.subarray(0,3).equals(Buffer.from('ffd8ff','hex'))) return 'image/jpeg';
  return null;
};
router.use('/:projetoId', async (req,res,next) => {
  try {
    if (!idValido(req.params.projetoId)) return res.status(400).json({erro:'Obra invalida.'});
    if (!await assertProjectAccess(req,res,Number(req.params.projetoId))) return;
    const projeto = await getQuery('SELECT id,nome,cidade,empresa_executante,data_inicio,prazo_termino FROM projetos WHERE tenant_id=? AND id=?',[req.tenantId,req.params.projetoId]);
    if (!projeto) return res.status(404).json({erro:'Obra nao encontrada.'});
    req.hseProjeto = projeto;
    const config=(await latestConfig(req))?.dados || {};
    const userId=Number(req.usuario.id);
    const responsible=Number(config.responsavel_id)===userId;
    const validator=(config.validadores || []).map(Number).includes(userId);
    const health=(config.autorizados_saude || []).map(Number).includes(userId);
    req.hseAccess={view:hasPermission(req.usuario,PERMISSIONS.HSE_VIEW) || responsible || validator,
      manage:hasPermission(req.usuario,PERMISSIONS.HSE_FOUNDATION_MANAGE) || responsible,
      legacy:hasPermission(req.usuario,PERMISSIONS.HSE_MANAGE),validator,health,dds:config.funcionalidades_etapa3?.dds===true,pt:config.funcionalidades_etapa3?.pt===true,treinamentos:config.funcionalidades_etapa3?.treinamentos===true,equipamentos:config.funcionalidades_etapa3?.equipamentos===true,ambiente:config.funcionalidades_etapa3?.ambiente===true,incidentes:config.funcionalidades_etapa3?.incidentes===true && ((config.autorizados_incidentes || []).map(Number).includes(userId)||hasPermission(req.usuario,PERMISSIONS.HSE_INCIDENTS_VIEW)),trainingManage:responsible||hasPermission(req.usuario,PERMISSIONS.HSE_TRAINING_MANAGE)};
    next();
  } catch (e) { erro(res,e); }
});
const scope = req => [req.tenantId,Number(req.params.projetoId)];
const latestConfig = req => getQuery('SELECT dados,criado_em FROM hse_configuracoes_versoes WHERE tenant_id=? AND projeto_id=? ORDER BY criado_em DESC,id DESC LIMIT 1',scope(req));
router.get('/:projetoId/acesso',(req,res)=>res.json(req.hseAccess));
router.use('/:projetoId',(req,res,next)=>{
  if(req.hseAccess.view || (req.hseAccess.health && req.path.startsWith('/saude/'))) return next();
  return res.status(403).json({erro:'Sem permissao HSE nesta obra.'});
});
router.get('/:projetoId/pessoas',async(req,res)=>{
  try {
    const users=await allQuery(`SELECT u.id,u.nome,u.ativo,'usuario' AS origem,COALESCE(c.funcao,u.funcao,'') AS funcao,c.tipo
      FROM usuarios u JOIN usuario_tenants ut ON ut.usuario_id=u.id AND ut.tenant_id=? AND ut.ativo=1
      LEFT JOIN hse_classificacoes c ON c.tenant_id=ut.tenant_id AND c.origem='usuario' AND c.pessoa_id=u.id
      WHERE u.deletado_em IS NULL AND (EXISTS (SELECT 1 FROM projeto_usuarios pu WHERE pu.tenant_id=ut.tenant_id AND pu.projeto_id=? AND pu.usuario_id=u.id)
        OR EXISTS (SELECT 1 FROM hse_vinculos v WHERE v.tenant_id=ut.tenant_id AND v.projeto_id=? AND v.origem='usuario' AND v.pessoa_id=u.id)) ORDER BY u.nome`,[req.tenantId,req.params.projetoId,req.params.projetoId]);
    const workers=await allQuery(`SELECT m.id,m.nome,m.ativo,'mao_obra' AS origem,COALESCE(c.funcao,m.funcao,'') AS funcao,COALESCE(c.tipo,'Direta') AS tipo
      FROM mao_obra_direta m LEFT JOIN hse_classificacoes c ON c.tenant_id=m.tenant_id AND c.origem='mao_obra' AND c.pessoa_id=m.id
      WHERE m.tenant_id=? AND (m.projeto_id=? OR EXISTS (SELECT 1 FROM hse_vinculos v WHERE v.tenant_id=m.tenant_id AND v.projeto_id=? AND v.origem='mao_obra' AND v.pessoa_id=m.id)) ORDER BY m.nome`,[req.tenantId,req.params.projetoId,req.params.projetoId]);
    res.json({pessoas:[...users,...workers],funcoes:[]});
  } catch(e) { erro(res,e); }
});

router.get('/:projetoId/configuracao', async (req,res) => {
  try { res.json({projeto:req.hseProjeto, configuracao:(await latestConfig(req))?.dados || null}); } catch(e) { erro(res,e); }
});
router.get('/:projetoId/modelos',async(req,res)=>{
  try { const config=(await latestConfig(req))?.dados;
  const base=[{nome:'Integração de segurança',categoria:'Integração',descricao:'Revisar a aplicabilidade contratual e operacional.',aprovacao_obrigatoria:true},
    {nome:'Capacitação para atividade específica',categoria:'Capacitação',descricao:'Definir atividade, função e validade conforme as condições do trabalho.',aprovacao_obrigatoria:true},
    {nome:'Autorização para atividade específica',categoria:'Autorização',descricao:'Confirmar a necessidade de autorização operacional antes de aplicar.',aprovacao_obrigatoria:true}];
  const segmento=String(config?.segmento || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if (/solar|eolica|subestac|transmiss|eletric/.test(segmento)) base.push({nome:'Autorização para atividade elétrica',categoria:'Autorização',atividade:'Atividade elétrica',descricao:'Revisar a necessidade conforme projeto, contrato e atividade.',aprovacao_obrigatoria:true});
  if (/eolica|construcao|infraestrutura/.test(segmento)) base.push({nome:'Capacitação para trabalho em altura',categoria:'Capacitação',atividade:'Trabalho em altura',descricao:'Revisar a necessidade conforme projeto, contrato e atividade.',aprovacao_obrigatoria:true});
  res.json({segmento:config?.segmento || null,modelos:base,aviso:'Sugestões para revisão; não indicam obrigação legal ou contratual.'});
  } catch(e) { erro(res,e); }
});
router.put('/:projetoId/configuracao', manage, async (req,res) => {
  try {
    const b=req.body || {},anterior=(await latestConfig(req))?.dados || {}; const validators = b.validadores || [], healthUsers=b.autorizados_saude || [], incidentUsers=b.autorizados_incidentes ?? anterior.autorizados_incidentes ?? [], categorias=b.categorias_hh || ['Direta','Indireta','Terceiros'];
    if (typeof b.segmento !== 'string' || !b.segmento.trim() || b.segmento.length>150 || !Array.isArray(validators) || validators.length>100 || validators.some(v=>!idValido(v)) || !Array.isArray(healthUsers) || healthUsers.length>100 || healthUsers.some(v=>!idValido(v)) || !Array.isArray(incidentUsers) || incidentUsers.length>100 || incidentUsers.some(v=>!idValido(v)) ||
      (b.responsavel_id && !idValido(b.responsavel_id)) || !Number.isInteger(b.alerta_dias) || b.alerta_dias<0 || b.alerta_dias>3650 ||
      !Number.isFinite(Number(b.meta_conformidade)) || Number(b.meta_conformidade)<0 || Number(b.meta_conformidade)>100 ||
      (b.alerta_critico_dias != null && (!Number.isInteger(Number(b.alerta_critico_dias)) || Number(b.alerta_critico_dias)<0 || Number(b.alerta_critico_dias)>b.alerta_dias)) ||
      ['meta_inspecoes','meta_dds'].some(k=>b[k] != null && b[k]!=='' && (!Number.isInteger(Number(b[k])) || Number(b[k])<0 || Number(b[k])>100000)) ||
      (b.meta_operacional != null && b.meta_operacional!=='' && (!Number.isFinite(Number(b.meta_operacional)) || Number(b.meta_operacional)<0 || Number(b.meta_operacional)>100)) ||
      (b.jornada_referencia != null && b.jornada_referencia!=='' && (!Number.isFinite(Number(b.jornada_referencia)) || Number(b.jornada_referencia)<0 || Number(b.jornada_referencia)>24)) ||
      (b.situacao_operacional && !['em_configuracao','ativo','suspenso'].includes(b.situacao_operacional)) || (b.separar_papeis_hse != null && typeof b.separar_papeis_hse!=='boolean') || !Array.isArray(categorias) || !categorias.length || new Set(categorias).size!==categorias.length || categorias.some(c=>!['Direta','Indireta','Terceiros'].includes(c)))
      return res.status(400).json({erro:'Informe segmento, responsaveis e parametros validos.'});
    const ids=[...new Set([...validators,...healthUsers,...incidentUsers, ...(b.responsavel_id ? [b.responsavel_id] : [])].map(Number))];
    const dados={segmento:b.segmento.trim(),pais:String(b.pais || '').trim().slice(0,100), responsavel_id:b.responsavel_id ? Number(b.responsavel_id):null,
      validadores:validators.map(Number),autorizados_saude:healthUsers.map(Number),autorizados_incidentes:incidentUsers.map(Number),alerta_dias:b.alerta_dias,alerta_critico_dias:Number(b.alerta_critico_dias || 0),meta_conformidade:Number(b.meta_conformidade),
      tipo_empreendimento:String(b.tipo_empreendimento || '').trim().slice(0,150),situacao_operacional:b.situacao_operacional || 'em_configuracao',
      meta_inspecoes:b.meta_inspecoes==null || b.meta_inspecoes==='' ? null:Number(b.meta_inspecoes),meta_dds:b.meta_dds==null || b.meta_dds==='' ? null:Number(b.meta_dds),
      meta_operacional:b.meta_operacional==null || b.meta_operacional==='' ? null:Number(b.meta_operacional),jornada_referencia:b.jornada_referencia==null || b.jornada_referencia==='' ? null:Number(b.jornada_referencia),
      exposicao_preliminar:String(b.exposicao_preliminar || '').trim().slice(0,2000),
      separar_papeis_hse:b.separar_papeis_hse == null ? !!anterior.separar_papeis_hse : b.separar_papeis_hse,
      funcionalidades_etapa3:{...anterior.funcionalidades_etapa3,dds:b.funcionalidades_etapa3?.dds == null ? !!anterior.funcionalidades_etapa3?.dds : b.funcionalidades_etapa3.dds===true,pt:b.funcionalidades_etapa3?.pt == null ? !!anterior.funcionalidades_etapa3?.pt : b.funcionalidades_etapa3.pt===true,treinamentos:b.funcionalidades_etapa3?.treinamentos == null ? !!anterior.funcionalidades_etapa3?.treinamentos : b.funcionalidades_etapa3.treinamentos===true,equipamentos:b.funcionalidades_etapa3?.equipamentos == null ? !!anterior.funcionalidades_etapa3?.equipamentos : b.funcionalidades_etapa3.equipamentos===true,ambiente:b.funcionalidades_etapa3?.ambiente == null ? !!anterior.funcionalidades_etapa3?.ambiente : b.funcionalidades_etapa3.ambiente===true,incidentes:b.funcionalidades_etapa3?.incidentes == null ? !!anterior.funcionalidades_etapa3?.incidentes : b.funcionalidades_etapa3.incidentes===true,relatorio_semanal:b.funcionalidades_etapa3?.relatorio_semanal == null ? !!anterior.funcionalidades_etapa3?.relatorio_semanal : b.funcionalidades_etapa3.relatorio_semanal===true},
      categorias_hh:categorias,
      riscos:Array.isArray(b.riscos) ? b.riscos.map(x=>String(x).trim().slice(0,150)).filter(Boolean).slice(0,50) : []};
    await withClient(async client=>{
      if (ids.length) {
        const found=await client.query('SELECT usuario_id FROM usuario_tenants WHERE tenant_id=$1 AND ativo=1 AND usuario_id=ANY($2::bigint[])',[req.tenantId,ids]);
        if (found.rowCount !== ids.length) throw falha(400,'Responsavel ou validador invalido para esta empresa.');
      }
      await client.query('INSERT INTO hse_configuracoes_versoes (tenant_id,projeto_id,dados,criado_por) VALUES ($1,$2,$3,$4)',[...scope(req),JSON.stringify(dados),req.usuario.id]);
    });
    res.json({ok:true});
  } catch(e) { erro(res,e); }
});

router.get('/:projetoId/vinculos', async(req,res)=>{
  try {
    const {limit,offset}=pagina(req);
    const rows=await allQuery(`SELECT v.*,COALESCE(e.fim,v.fim) AS fim,COALESCE(p.funcao,v.funcao) AS funcao,COALESCE(p.empresa,v.empresa) AS empresa,COALESCE(p.atividades,v.atividades) AS atividades, CASE WHEN v.origem='usuario' THEN u.nome ELSE m.nome END AS nome
      FROM hse_vinculos v LEFT JOIN usuarios u ON v.origem='usuario' AND u.id=v.pessoa_id
      LEFT JOIN mao_obra_direta m ON v.origem='mao_obra' AND m.id=v.pessoa_id AND m.tenant_id=v.tenant_id
      LEFT JOIN LATERAL (SELECT fim FROM hse_vinculo_encerramentos WHERE tenant_id=v.tenant_id AND projeto_id=v.projeto_id AND vinculo_id=v.id ORDER BY criado_em DESC,id DESC LIMIT 1) e ON true
      LEFT JOIN LATERAL (SELECT funcao,empresa,atividades FROM hse_vinculo_perfis WHERE tenant_id=v.tenant_id AND projeto_id=v.projeto_id AND vinculo_id=v.id ORDER BY criado_em DESC,id DESC LIMIT 1) p ON true
      WHERE v.tenant_id=? AND v.projeto_id=? ORDER BY v.inicio DESC,v.id DESC LIMIT ? OFFSET ?`,[...scope(req),limit+1,offset]);
    res.set('X-Has-More',rows.length>limit ? 'true':'false'); res.json(rows.slice(0,limit));
  } catch(e) { erro(res,e); }
});
router.post('/:projetoId/vinculos/:vinculoId/perfil',manage,async(req,res)=>{
  try {
    const b=req.body || {};
    if (!idValido(req.params.vinculoId) || typeof b.funcao!=='string' || !b.funcao.trim() || b.funcao.length>150 || String(b.empresa || '').length>150 || !Array.isArray(b.atividades) || b.atividades.length>50 || b.atividades.some(v=>typeof v!=='string' || !v.trim() || v.length>150)) return res.status(400).json({erro:'Informe funcao, empresa e atividades validas.'});
    const id=await withClient(async client=>{
      const found=await client.query('SELECT id FROM hse_vinculos WHERE tenant_id=$1 AND projeto_id=$2 AND id=$3 FOR UPDATE',[...scope(req),req.params.vinculoId]);
      if (!found.rowCount) throw falha(404,'Vinculo nao encontrado.');
      const result=await client.query('INSERT INTO hse_vinculo_perfis (tenant_id,projeto_id,vinculo_id,funcao,empresa,atividades,criado_por) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',[...scope(req),req.params.vinculoId,b.funcao.trim(),String(b.empresa || '').trim(),JSON.stringify(b.atividades.map(x=>x.trim())),req.usuario.id]);
      return result.rows[0].id;
    }); res.status(201).json({id});
  } catch(e) { erro(res,e); }
});
router.post('/:projetoId/vinculos', manage, async(req,res)=>{
  try {
    const b=req.body || {};
    if (!['usuario','mao_obra'].includes(b.origem) || !idValido(b.pessoa_id) || typeof b.funcao!=='string' || !b.funcao.trim() || b.funcao.length>150 ||
      !validDate(b.inicio) || (b.fim && (!validDate(b.fim) || b.fim<b.inicio)) || String(b.empresa || '').length>150 ||
      (b.atividades && (!Array.isArray(b.atividades) || b.atividades.length>50 || b.atividades.some(v=>typeof v!=='string' || !v.trim() || v.length>150))))
      return res.status(400).json({erro:'Informe pessoa, funcao e periodo validos.'});
    const result=await withClient(async client=>{
      await client.query('SELECT id FROM projetos WHERE tenant_id=$1 AND id=$2 FOR UPDATE',scope(req));
      const exists=b.origem==='usuario'
        ? await client.query(`SELECT 1 FROM usuario_tenants ut WHERE ut.tenant_id=$1 AND ut.usuario_id=$2 AND ut.ativo=1 AND ($3::boolean OR
            EXISTS (SELECT 1 FROM projeto_usuarios pu WHERE pu.tenant_id=ut.tenant_id AND pu.projeto_id=$4 AND pu.usuario_id=ut.usuario_id) OR
            EXISTS (SELECT 1 FROM hse_vinculos v WHERE v.tenant_id=ut.tenant_id AND v.projeto_id=$4 AND v.origem='usuario' AND v.pessoa_id=ut.usuario_id))`,[req.tenantId,b.pessoa_id,req.hseAccess.legacy,req.params.projetoId])
        : await client.query(`SELECT 1 FROM mao_obra_direta m WHERE m.tenant_id=$1 AND m.id=$2 AND ($3::boolean OR m.projeto_id=$4 OR
            EXISTS (SELECT 1 FROM hse_vinculos v WHERE v.tenant_id=m.tenant_id AND v.projeto_id=$4 AND v.origem='mao_obra' AND v.pessoa_id=m.id))`,[req.tenantId,b.pessoa_id,req.hseAccess.legacy,req.params.projetoId]);
      if (!exists.rowCount) throw falha(404,'Pessoa nao encontrada.');
      const overlap=await client.query(`SELECT v.id FROM hse_vinculos v LEFT JOIN LATERAL (SELECT fim FROM hse_vinculo_encerramentos WHERE tenant_id=v.tenant_id AND projeto_id=v.projeto_id AND vinculo_id=v.id ORDER BY criado_em DESC,id DESC LIMIT 1) e ON true
        WHERE v.tenant_id=$1 AND v.projeto_id=$2 AND v.origem=$3 AND v.pessoa_id=$4
        AND v.inicio<=COALESCE($6::date,'infinity'::date) AND COALESCE(e.fim,v.fim,'infinity'::date)>=$5::date`,[...scope(req),b.origem,b.pessoa_id,b.inicio,b.fim || null]);
      if (overlap.rowCount) throw falha(409,'Ja existe vinculo sobreposto para esta pessoa.');
      return client.query(`INSERT INTO hse_vinculos (tenant_id,projeto_id,origem,pessoa_id,funcao,empresa,atividades,inicio,fim,criado_por)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,[...scope(req),b.origem,b.pessoa_id,b.funcao.trim(),String(b.empresa || '').trim(),JSON.stringify((b.atividades || []).map(x=>x.trim())),b.inicio,b.fim || null,req.usuario.id]);
    }); res.status(201).json({id:result.rows[0].id});
  } catch(e) { erro(res,e); }
});
router.post('/:projetoId/vinculos/:vinculoId/encerramento', manage, async(req,res)=>{
  try {
    const fim=req.body?.fim;
    if (!idValido(req.params.vinculoId) || !validDate(fim)) return res.status(400).json({erro:'Informe a data de desmobilizacao.'});
    await withClient(async client=>{
      await client.query('SELECT id FROM projetos WHERE tenant_id=$1 AND id=$2 FOR UPDATE',scope(req));
      const found=await client.query(`SELECT v.*,COALESCE(e.fim,v.fim) AS fim_atual FROM hse_vinculos v
        LEFT JOIN LATERAL (SELECT fim FROM hse_vinculo_encerramentos WHERE tenant_id=v.tenant_id AND projeto_id=v.projeto_id AND vinculo_id=v.id ORDER BY criado_em DESC,id DESC LIMIT 1) e ON true
        WHERE v.tenant_id=$1 AND v.projeto_id=$2 AND v.id=$3`,[...scope(req),req.params.vinculoId]);
      if (!found.rowCount) throw falha(404,'Vinculo nao encontrado.');
      const v=found.rows[0];
      if (fim<v.inicio) throw falha(400,'A data final nao pode ser anterior a mobilizacao.');
      const overlap=await client.query(`SELECT other.id FROM hse_vinculos other
        LEFT JOIN LATERAL (SELECT fim FROM hse_vinculo_encerramentos WHERE tenant_id=other.tenant_id AND projeto_id=other.projeto_id AND vinculo_id=other.id ORDER BY criado_em DESC,id DESC LIMIT 1) oe ON true
        WHERE other.tenant_id=$1 AND other.projeto_id=$2 AND other.origem=$3 AND other.pessoa_id=$4 AND other.id<>$5
        AND other.inicio<=$6::date AND COALESCE(oe.fim,other.fim,'infinity'::date)>=$7::date`,[...scope(req),v.origem,v.pessoa_id,v.id,fim,v.inicio]);
      if (overlap.rowCount) throw falha(409,'A nova data sobrepoe outro vinculo desta pessoa.');
      await client.query('INSERT INTO hse_vinculo_encerramentos (tenant_id,projeto_id,vinculo_id,fim,criado_por) VALUES ($1,$2,$3,$4,$5)',[...scope(req),v.id,fim,req.usuario.id]);
    }); res.json({ok:true});
  } catch(e) { erro(res,e); }
});

router.get('/:projetoId/requisitos', async(req,res)=>{
  try { const {limit,offset}=pagina(req); const rows=await allQuery(`SELECT r.id,v.dados,v.criado_em FROM hse_requisitos r
    JOIN LATERAL (SELECT dados,criado_em FROM hse_requisito_versoes WHERE tenant_id=r.tenant_id AND projeto_id=r.projeto_id AND requisito_id=r.id ORDER BY criado_em DESC,id DESC LIMIT 1) v ON true
    WHERE r.tenant_id=? AND r.projeto_id=? ORDER BY r.id DESC LIMIT ? OFFSET ?`,[...scope(req),limit+1,offset]); res.set('X-Has-More',rows.length>limit ? 'true':'false'); res.json(rows.slice(0,limit)); } catch(e) { erro(res,e); }
});
router.post('/:projetoId/requisitos', manage, async(req,res)=>{
  try {
    const b=req.body || {};
    if (typeof b.nome!=='string' || !b.nome.trim() || b.nome.length>200 || String(b.funcao || '').length>150 || String(b.atividade || '').length>150 || String(b.descricao || '').length>2000 || (b.responsavel_validacao_id && !idValido(b.responsavel_validacao_id)) || (b.periodicidade_meses && (!Number.isInteger(Number(b.periodicidade_meses)) || Number(b.periodicidade_meses)<1 || Number(b.periodicidade_meses)>1200)))
      return res.status(400).json({erro:'Informe um requisito valido.'});
    if (b.responsavel_validacao_id && !((await latestConfig(req))?.dados?.validadores || []).map(Number).includes(Number(b.responsavel_validacao_id))) return res.status(400).json({erro:'O responsavel deve ser um validador autorizado nesta obra.'});
    const dados={nome:b.nome.trim(),descricao:String(b.descricao || '').trim(),funcao:String(b.funcao || '').trim(),atividade:String(b.atividade || '').trim(),periodicidade_meses:b.periodicidade_meses ? Number(b.periodicidade_meses) : null,categoria:String(b.categoria || '').trim().slice(0,150),
      responsavel_validacao_id:b.responsavel_validacao_id ? Number(b.responsavel_validacao_id) : null,validade_obrigatoria:!!b.validade_obrigatoria,anexo_obrigatorio:!!b.anexo_obrigatorio,aprovacao_obrigatoria:!!b.aprovacao_obrigatoria,ativo:b.ativo!==false};
    const id=await withClient(async client=>{
      let requisitoId=Number(b.id);
      if (b.id) {
        const found=await client.query('SELECT id FROM hse_requisitos WHERE tenant_id=$1 AND projeto_id=$2 AND id=$3',[...scope(req),requisitoId]);
        if (!found.rowCount) throw falha(404,'Requisito nao encontrado.');
      } else {
        const result=await client.query('INSERT INTO hse_requisitos (tenant_id,projeto_id,criado_por) VALUES ($1,$2,$3) RETURNING id',[...scope(req),req.usuario.id]); requisitoId=result.rows[0].id;
      }
      await client.query('INSERT INTO hse_requisito_versoes (tenant_id,projeto_id,requisito_id,dados,criado_por) VALUES ($1,$2,$3,$4,$5)',[...scope(req),requisitoId,JSON.stringify(dados),req.usuario.id]); return requisitoId;
    }); res.status(201).json({id});
  } catch(e) { erro(res,e); }
});

router.get('/:projetoId/documentos',documentsView,async(req,res)=>{
  try {
    if (!idValido(req.query.vinculo_id) || !idValido(req.query.requisito_id)) return res.status(400).json({erro:'Informe o vinculo e o requisito.'});
    const {limit,offset}=pagina(req);
    const rows=await allQuery(`SELECT id,nome,tipo,octet_length(conteudo) AS tamanho,criado_por,criado_em FROM hse_documentos
      WHERE tenant_id=? AND projeto_id=? AND vinculo_id=? AND requisito_id=? ORDER BY criado_em DESC,id DESC LIMIT ? OFFSET ?`,[...scope(req),req.query.vinculo_id,req.query.requisito_id,limit+1,offset]);
    res.set('X-Has-More',rows.length>limit ? 'true':'false'); res.json(rows.slice(0,limit));
  } catch(e) { erro(res,e); }
});
router.post('/:projetoId/documentos',manage,uploadArquivo,async(req,res)=>{
  try {
    const {vinculo_id,requisito_id}=req.body || {}; const tipo=tipoArquivo(req.file?.buffer);
    if (!idValido(vinculo_id) || !idValido(requisito_id) || !tipo) return res.status(400).json({erro:'Informe vinculo, requisito e arquivo PDF, PNG ou JPEG valido.'});
    const nome=String(req.file.originalname || 'documento').replace(/[\\/\x00-\x1f\x7f]/g,'_').slice(0,200) || 'documento';
    const id=await withClient(async client=>{
      const pair=await client.query(`SELECT v.id FROM hse_vinculos v JOIN hse_requisitos r ON r.tenant_id=v.tenant_id AND r.projeto_id=v.projeto_id
        WHERE v.tenant_id=$1 AND v.projeto_id=$2 AND v.id=$3 AND r.id=$4`,[...scope(req),vinculo_id,requisito_id]);
      if (!pair.rowCount) throw falha(404,'Vinculo ou requisito nao encontrado nesta obra.');
      const result=await client.query(`INSERT INTO hse_documentos (tenant_id,projeto_id,vinculo_id,requisito_id,nome,tipo,conteudo,criado_por)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,[...scope(req),vinculo_id,requisito_id,nome,tipo,req.file.buffer,req.usuario.id]);
      return result.rows[0].id;
    }); res.status(201).json({id,nome,tipo});
  } catch(e) { erro(res,e); }
});
router.get('/:projetoId/documentos/:documentoId',documentsView,async(req,res)=>{
  try {
    if (!idValido(req.params.documentoId)) return res.status(400).json({erro:'Documento invalido.'});
    const doc=await getQuery('SELECT nome,tipo,conteudo FROM hse_documentos WHERE tenant_id=? AND projeto_id=? AND id=?',[...scope(req),req.params.documentoId]);
    if (!doc) return res.status(404).json({erro:'Documento nao encontrado.'});
    res.set({'Content-Type':doc.tipo,'Content-Disposition':`attachment; filename="${String(doc.nome).replace(/[^a-zA-Z0-9._-]/g,'_')}"`,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'});
    return res.send(doc.conteudo);
  } catch(e) { erro(res,e); }
});

const acessoSaude=async(req,res,next)=>{
  try { const config=(await latestConfig(req))?.dados;
    if (!(config?.autorizados_saude || []).map(Number).includes(Number(req.usuario.id))) return res.status(403).json({erro:'Acesso restrito a profissionais autorizados para saude ocupacional.'});
    next();
  } catch(e) { erro(res,e); }
};
router.get('/:projetoId/saude/vinculos',acessoSaude,async(req,res)=>{
  try { res.set('Cache-Control','private, no-store'); res.json(await allQuery(`SELECT v.id,CASE WHEN v.origem='usuario' THEN u.nome ELSE m.nome END AS nome
    FROM hse_vinculos v LEFT JOIN usuarios u ON v.origem='usuario' AND u.id=v.pessoa_id
    LEFT JOIN mao_obra_direta m ON v.origem='mao_obra' AND m.id=v.pessoa_id AND m.tenant_id=v.tenant_id
    WHERE v.tenant_id=? AND v.projeto_id=? ORDER BY nome,v.id`,scope(req))); } catch(e) { erro(res,e); }
});
router.get('/:projetoId/saude/aptidoes',acessoSaude,async(req,res)=>{
  try {
    const rows=await allQuery(`SELECT DISTINCT ON (a.vinculo_id) a.id,a.vinculo_id,a.situacao,a.validade,a.restricao_operacional,a.criado_por,a.criado_em,u.nome AS verificado_por_nome FROM hse_saude_aptidoes a LEFT JOIN usuarios u ON u.id=a.criado_por
      WHERE a.tenant_id=? AND a.projeto_id=? ORDER BY a.vinculo_id,a.criado_em DESC,a.id DESC`,scope(req));
    res.set('Cache-Control','private, no-store'); res.json(rows);
  } catch(e) { erro(res,e); }
});
router.post('/:projetoId/saude/aptidoes',acessoSaude,async(req,res)=>{
  try {
    const b=req.body || {};
    const restricoes=['','altura','espaco_confinado','operacao_equipamentos','esforco_fisico','outra'];
    if (!idValido(b.vinculo_id) || !['apto','restrito','inapto','nao_avaliado'].includes(b.situacao) || (b.validade && !validDate(b.validade)) || !restricoes.includes(b.restricao_operacional || '') || (b.restricao_operacional && b.situacao!=='restrito') || Object.keys(b).some(k=>!['vinculo_id','situacao','validade','restricao_operacional'].includes(k))) return res.status(400).json({erro:'Informe somente vínculo, situação, validade e restrição operacional permitida.'});
    const id=await withClient(async client=>{
      const found=await client.query('SELECT id FROM hse_vinculos WHERE tenant_id=$1 AND projeto_id=$2 AND id=$3',[...scope(req),b.vinculo_id]);
      if (!found.rowCount) throw falha(404,'Vinculo nao encontrado.');
      const inserted=await client.query('INSERT INTO hse_saude_aptidoes (tenant_id,projeto_id,vinculo_id,situacao,validade,restricao_operacional,criado_por) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',[...scope(req),b.vinculo_id,b.situacao,b.validade || null,b.restricao_operacional || '',req.usuario.id]); return inserted.rows[0].id;
    }); res.status(201).json({id});
  } catch(e) { erro(res,e); }
});

router.post('/:projetoId/avaliacoes', async(req,res)=>{
  try {
    const b=req.body || {}; const estados=['pendente','aguardando_validacao','aprovado','nao_conforme','nao_aplicavel'];
    if (!idValido(b.vinculo_id) || !idValido(b.requisito_id) || (b.documento_id && !idValido(b.documento_id)) || !estados.includes(b.estado) || (b.validade && !validDate(b.validade)) || (b.realizado_em && !validDate(b.realizado_em)) || String(b.instituicao || '').length>200 || String(b.observacao || '').length>2000 || String(b.referencia || '').length>2000)
      return res.status(400).json({erro:'Avaliacao invalida.'});
    if (b.referencia) { try { if (new URL(b.referencia).protocol!=='https:') throw new Error(); } catch { return res.status(400).json({erro:'A referencia deve ser um endereco HTTPS valido.'}); } }
    const config=(await latestConfig(req))?.dados;
    const designated=!!config && (config.validadores || []).map(Number).includes(Number(req.usuario.id));
    const manager=req.hseAccess.manage;
    if (!manager && !designated) return res.status(403).json({erro:'Sem permissao para alterar dados HSE.'});
    if (['nao_conforme','nao_aplicavel'].includes(b.estado) && !designated) return res.status(403).json({erro:'Usuario nao designado para validar nesta obra.'});
    if (!manager && ['pendente','aguardando_validacao'].includes(b.estado)) return res.status(403).json({erro:'Sem permissao para alterar dados HSE.'});
    const result=await withClient(async client=>{
      const pair=await client.query(`SELECT v.id,r.id AS requisito_id,rv.id AS versao_id,rv.dados FROM hse_vinculos v JOIN hse_requisitos r ON r.tenant_id=v.tenant_id AND r.projeto_id=v.projeto_id
        JOIN LATERAL (SELECT id,dados FROM hse_requisito_versoes WHERE tenant_id=r.tenant_id AND projeto_id=r.projeto_id AND requisito_id=r.id ORDER BY criado_em DESC,id DESC LIMIT 1) rv ON true
        WHERE v.tenant_id=$1 AND v.projeto_id=$2 AND v.id=$3 AND r.id=$4`,[...scope(req),b.vinculo_id,b.requisito_id]);
      if (!pair.rowCount) throw falha(404,'Vinculo ou requisito nao encontrado nesta obra.');
      const categoria=String(pair.rows[0].dados.categoria || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      const treinamento=/trein|capacit|habilita/.test(categoria),informouTreinamento=Object.hasOwn(b,'instituicao') || Object.hasOwn(b,'realizado_em');
      if(informouTreinamento && (!req.hseAccess.treinamentos || !treinamento || !req.hseAccess.trainingManage))throw falha(403,'Sem permissão para registrar dados de treinamento nesta obra.');
      if(treinamento && req.hseAccess.treinamentos && !req.hseAccess.trainingManage && !designated)throw falha(403,'Sem permissão para gerenciar treinamentos.');
      let instituicao=String(b.instituicao || '').trim(),realizado=b.realizado_em || null;
      if(treinamento && !informouTreinamento){const anterior=(await client.query('SELECT instituicao,realizado_em FROM hse_avaliacoes WHERE tenant_id=$1 AND projeto_id=$2 AND vinculo_id=$3 AND requisito_id=$4 AND requisito_versao_id=$5 ORDER BY criado_em DESC,id DESC LIMIT 1',[...scope(req),b.vinculo_id,b.requisito_id,pair.rows[0].versao_id])).rows[0];instituicao=anterior?.instituicao || '';realizado=anterior?.realizado_em || null;}
      if(realizado && b.validade && b.validade<realizado)throw falha(400,'A validade não pode ser anterior à realização.');
      if(realizado && realizado>new Intl.DateTimeFormat('en-CA',{timeZone:process.env.APP_TIME_ZONE || 'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()))throw falha(400,'A realização não pode ser futura.');
      if(treinamento && req.hseAccess.treinamentos && b.estado==='aprovado' && (!instituicao || !realizado))throw falha(400,'Informe instituição e data de realização antes de aprovar o treinamento.');
      if (['aprovado','nao_conforme','nao_aplicavel'].includes(b.estado) && pair.rows[0].dados.responsavel_validacao_id && Number(pair.rows[0].dados.responsavel_validacao_id)!==Number(req.usuario.id)) throw falha(403,'A validacao deste requisito pertence ao responsavel designado.');
      if (b.estado==='aprovado' && pair.rows[0].dados.aprovacao_obrigatoria && !designated) throw falha(403,'Usuario nao designado para validar nesta obra.');
      if (b.estado==='aprovado' && !pair.rows[0].dados.aprovacao_obrigatoria && !manager && !designated) throw falha(403,'Sem permissao para alterar dados HSE.');
      if (b.documento_id) {
        const document=await client.query('SELECT id FROM hse_documentos WHERE tenant_id=$1 AND projeto_id=$2 AND vinculo_id=$3 AND requisito_id=$4 AND id=$5',[...scope(req),b.vinculo_id,b.requisito_id,b.documento_id]);
        if (!document.rowCount) throw falha(404,'Documento nao encontrado para este colaborador e requisito.');
      }
      if (b.estado==='aprovado' && ((pair.rows[0].dados.validade_obrigatoria && !b.validade) || (pair.rows[0].dados.anexo_obrigatorio && !b.referencia && !b.documento_id))) throw falha(400,'A validade e o documento ou referencia exigidos devem ser informados.');
      return client.query(`INSERT INTO hse_avaliacoes (tenant_id,projeto_id,vinculo_id,requisito_id,requisito_versao_id,estado,validade,referencia,documento_id,observacao,instituicao,realizado_em,criado_por)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,[...scope(req),b.vinculo_id,b.requisito_id,pair.rows[0].versao_id,b.estado,b.validade || null,String(b.referencia || ''),b.documento_id || null,String(b.observacao || ''),instituicao,realizado,req.usuario.id]);
    }); res.status(201).json({id:result.rows[0].id});
  } catch(e) { erro(res,e); }
});
router.get('/:projetoId/treinamentos',async(req,res)=>{
  try{
    if(!req.hseAccess.treinamentos)return res.status(404).json({erro:'Treinamentos não habilitados nesta obra.'});
    const {limit,offset}=pagina(req);
    const rows=await allQuery(`SELECT DISTINCT ON (a.vinculo_id,a.requisito_id) a.id,a.vinculo_id,a.requisito_id,a.requisito_versao_id,a.estado,a.validade,a.documento_id,a.referencia,a.instituicao,a.realizado_em,a.criado_em,rv.id AS requisito_versao_atual,rv.dados AS requisito,CASE WHEN v.origem='usuario' THEN u.nome ELSE m.nome END AS colaborador
      FROM hse_avaliacoes a JOIN hse_vinculos v ON (v.tenant_id,v.projeto_id,v.id)=(a.tenant_id,a.projeto_id,a.vinculo_id)
      JOIN LATERAL (SELECT id,dados FROM hse_requisito_versoes WHERE tenant_id=a.tenant_id AND projeto_id=a.projeto_id AND requisito_id=a.requisito_id ORDER BY criado_em DESC,id DESC LIMIT 1) rv ON true
      LEFT JOIN usuarios u ON v.origem='usuario' AND u.id=v.pessoa_id LEFT JOIN mao_obra_direta m ON v.origem='mao_obra' AND m.tenant_id=v.tenant_id AND m.id=v.pessoa_id
      WHERE a.tenant_id=? AND a.projeto_id=? AND (rv.dados->>'categoria' ILIKE '%trein%' OR rv.dados->>'categoria' ILIKE '%capacita%' OR rv.dados->>'categoria' ILIKE '%habilita%')
      ORDER BY a.vinculo_id,a.requisito_id,a.criado_em DESC,a.id DESC LIMIT ? OFFSET ?`,[...scope(req),limit+1,offset]);
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:process.env.APP_TIME_ZONE || 'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    res.set('X-Has-More',rows.length>limit?'true':'false');res.json(rows.slice(0,limit).map(row=>({...row,situacao:Number(row.requisito_versao_id)!==Number(row.requisito_versao_atual)?'revisao_pendente':row.estado==='aprovado' && row.validade && row.validade<today?'vencido':row.estado})));
  }catch(e){erro(res,e);}
});
router.get('/:projetoId/historico',manage,async(req,res)=>{
  try {
    const {limit,offset}=pagina(req);
    const healthAccess=((await latestConfig(req))?.dados?.autorizados_saude || []).map(Number).includes(Number(req.usuario.id));
    const rows=await allQuery(`SELECT 'configuracao' AS tipo,id,criado_por,criado_em,dados FROM hse_configuracoes_versoes WHERE tenant_id=? AND projeto_id=?
      UNION ALL SELECT 'requisito',id,criado_por,criado_em,dados FROM hse_requisito_versoes WHERE tenant_id=? AND projeto_id=?
      UNION ALL SELECT 'avaliacao',id,criado_por,criado_em,jsonb_build_object('vinculo_id',vinculo_id,'requisito_id',requisito_id,'estado',estado,'validade',validade) FROM hse_avaliacoes WHERE tenant_id=? AND projeto_id=?
      UNION ALL SELECT 'documento',id,criado_por,criado_em,jsonb_build_object('vinculo_id',vinculo_id,'requisito_id',requisito_id,'nome',nome) FROM hse_documentos WHERE tenant_id=? AND projeto_id=?
      UNION ALL SELECT 'saude',id,criado_por,criado_em,jsonb_build_object('vinculo_id',vinculo_id) FROM hse_saude_aptidoes WHERE tenant_id=? AND projeto_id=? AND ?
      UNION ALL SELECT 'vinculo',id,criado_por,criado_em,jsonb_build_object('origem',origem,'pessoa_id',pessoa_id,'inicio',inicio,'fim',fim) FROM hse_vinculos WHERE tenant_id=? AND projeto_id=?
      UNION ALL SELECT 'perfil_vinculo',id,criado_por,criado_em,jsonb_build_object('vinculo_id',vinculo_id,'funcao',funcao,'empresa',empresa,'atividades',atividades) FROM hse_vinculo_perfis WHERE tenant_id=? AND projeto_id=?
      UNION ALL SELECT 'encerramento',id,criado_por,criado_em,jsonb_build_object('vinculo_id',vinculo_id,'fim',fim) FROM hse_vinculo_encerramentos WHERE tenant_id=? AND projeto_id=?
      UNION ALL SELECT 'previsao',id,criado_por,criado_em,jsonb_build_object('funcao',funcao,'quantidade',quantidade,'inicio',inicio,'fim',fim) FROM hse_previsoes WHERE tenant_id=? AND projeto_id=?
      UNION ALL SELECT 'revisao_previsao',id,desativado_por,desativado_em,jsonb_build_object('funcao',funcao,'quantidade',quantidade,'inicio',inicio,'fim',fim) FROM hse_previsoes WHERE tenant_id=? AND projeto_id=? AND desativado_em IS NOT NULL
      ORDER BY criado_em DESC,id DESC LIMIT ? OFFSET ?`,[...scope(req),...scope(req),...scope(req),...scope(req),...scope(req),healthAccess,...scope(req),...scope(req),...scope(req),...scope(req),...scope(req),limit+1,offset]);
    res.set('X-Has-More',rows.length>limit ? 'true':'false');res.json(rows.slice(0,limit));
  } catch(e) { erro(res,e); }
});

const emSnapshot = (req, fn) => withClient(async client => fn({
  tenantId:req.tenantId, projetoId:Number(req.params.projetoId),
  allQuery:(sql,params)=>allWithClient(client,sql,params), getQuery:(sql,params)=>getWithClient(client,sql,params)
}),undefined,undefined,{readOnlySnapshot:true});
router.get('/:projetoId/conformidade', async(req,res)=>{
  try {
    const data=req.query.data || new Intl.DateTimeFormat('en-CA',{timeZone:process.env.APP_TIME_ZONE || 'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    if (!validDate(data)) return res.status(400).json({erro:'Data invalida.'});
    const empresa=String(req.query.empresa || '').trim().slice(0,150),funcao=String(req.query.funcao || '').trim().slice(0,150);
    res.json(await emSnapshot(req,options=>consultarConformidade({...options,data,empresa,funcao})));
  } catch(e) { erro(res,e); }
});
router.get('/:projetoId/indicadores', async(req,res)=>{
  try {
    const {inicio,fim}=req.query;
    if (!validHsePeriod(inicio,fim)) return res.status(400).json({erro:'Informe um periodo valido de ate 366 dias.'});
    const empresa=String(req.query.empresa || '').trim().slice(0,150),funcao=String(req.query.funcao || '').trim().slice(0,150);
    res.json(await emSnapshot(req,options=>consultarIndicadores({...options,inicio,fim,empresa,funcao})));
  } catch(e) { erro(res,e); }
});
router.get('/:projetoId/resumo-periodo', async(req,res)=>{
  try {
    const {inicio,fim}=req.query;
    if (!validHsePeriod(inicio,fim)) return res.status(400).json({erro:'Informe um periodo valido de ate 366 dias.'});
    const empresa=String(req.query.empresa || '').trim().slice(0,150),funcao=String(req.query.funcao || '').trim().slice(0,150);
    res.json(await emSnapshot(req,options=>consolidarHsePeriodo({...options,inicio,fim,empresa,funcao})));
  } catch(e) { erro(res,e); }
});
module.exports=router;
