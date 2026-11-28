// Chamado pelo teste de bootstrap apenas contra banco descartavel identificado.
const assert=require('node:assert/strict');
if (!/^vetor_hse_test_[a-f0-9]{12}$/.test(process.env.DB_NAME || '') || !process.env.HSE_TEST_PROJECT) throw new Error('Este teste exige banco descartavel exclusivo.');
const express=require('express');
const jwt=require('jsonwebtoken');
const db=require('../config/database');
const tenant=Number(process.env.HSE_TEST_TENANT),user=Number(process.env.HSE_TEST_USER),project=Number(process.env.HSE_TEST_PROJECT),group=Number(process.env.HSE_TEST_GROUP);
const validator=Number(process.env.HSE_TEST_VALIDATOR),healthUser=Number(process.env.HSE_TEST_HEALTH);
const app=express();app.use(express.json({limit:'20mb'}));app.use('/api/hse/fundacao',require('../routes/hse_fundacao'));app.use('/api/hse/riscos',require('../routes/hse_riscos'));app.use('/api/hse/operacional',require('../routes/hse_operacional'));app.use('/api/hse',require('../routes/hse'));app.use('/api/relatorios-semanais',require('../routes/relatorio_semanal'));
app.use('/api/projetos',require('../routes/projetos'));app.use('/api/rdos',require('../routes/rdos'));app.use('/api/eap',require('../routes/eap'));app.use('/api/rnc',require('../routes/rnc'));app.use('/api/estoque',require('../routes/estoque'));app.use('/api/almoxarifado',require('../routes/almoxarifado'));app.use('/api/requisicoes',require('../routes/requisicoes'));
app.use('/api/auth',require('../routes/auth'));
(async()=>{
  let server;
  try {
    await new Promise(resolve=>{server=app.listen(0,'127.0.0.1',resolve);});
    const base=`http://127.0.0.1:${server.address().port}/api/hse`,token=jwt.sign({id:user,tenant_id:tenant},process.env.JWT_SECRET,{expiresIn:'5m'}),validatorToken=jwt.sign({id:validator,tenant_id:tenant},process.env.JWT_SECRET,{expiresIn:'5m'});
    const call=(url,{method='GET',body}={})=>fetch(base+url,{method,headers:{Authorization:`Bearer ${token}`,...(body ? {'Content-Type':'application/json'}:{})},body:body ? JSON.stringify(body):undefined});
    const loginUrl=`http://127.0.0.1:${server.address().port}/api/auth/login`;
    let login=await fetch(loginUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({login:'teste-validador',senha:'senha-incorreta'})});assert.equal(login.status,401);
    login=await fetch(loginUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({login:'teste-validador',senha:'Senha-de-teste-isolado-42!'})});assert.equal(login.status,200);assert.ok((await login.json()).token);
    let response=await fetch(base+`/fundacao/${project}/acesso`);assert.equal(response.status,401);
    const settings={segmento:'Solar',alerta_dias:30,meta_conformidade:95,validadores:[user,validator],autorizados_saude:[user,healthUser]};
    response=await call(`/fundacao/${project}/configuracao`,{method:'PUT',body:settings});assert.equal(response.status,200);
    response=await call('/mao-de-obra',{method:'POST',body:{nome:'Profissional de teste',funcao:'Eletricista',tipo:'Direta'}});assert.equal(response.status,201);const worker=(await response.json()).id;
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:process.env.APP_TIME_ZONE || 'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    response=await call(`/fundacao/${project}/vinculos`,{method:'POST',body:{origem:'mao_obra',pessoa_id:worker,funcao:'Eletricista',empresa:'Vetor',atividades:['Atividade elétrica'],inicio:today}});assert.equal(response.status,201);const link=(await response.json()).id;
    response=await call(`/fundacao/${project}/requisitos`,{method:'POST',body:{nome:'Integração',funcao:'Eletricista',validade_obrigatoria:true,anexo_obrigatorio:true,aprovacao_obrigatoria:true,responsavel_validacao_id:validator}});assert.equal(response.status,201);const requirement=(await response.json()).id;
    const form=new FormData();form.append('vinculo_id',link);form.append('requisito_id',requirement);form.append('arquivo',new Blob(['%PDF-1.4\ntest'],{type:'application/pdf'}),'teste.pdf');
    response=await fetch(base+`/fundacao/${project}/documentos`,{method:'POST',headers:{Authorization:`Bearer ${token}`},body:form});assert.equal(response.status,201);const doc=(await response.json()).id;
    response=await call(`/fundacao/${project}/avaliacoes`,{method:'POST',body:{vinculo_id:link,requisito_id:requirement,documento_id:doc,estado:'aprovado',validade:'2099-01-01'}});assert.equal(response.status,403);
    response=await fetch(base+`/fundacao/${project}/avaliacoes`,{method:'POST',headers:{Authorization:`Bearer ${validatorToken}`,'Content-Type':'application/json'},body:JSON.stringify({vinculo_id:link,requisito_id:requirement,documento_id:doc,estado:'aprovado',validade:'2099-01-01'})});assert.equal(response.status,201);
    response=await call(`/projetos/${project}/previsoes`,{method:'POST',body:{funcao:'Eletricista',empresa:'Vetor',quantidade:2,inicio:today,fim:today}});assert.equal(response.status,201);
    const rdoId=(await db.runWithTenantContext(tenant,()=>db.runQuery(`INSERT INTO rdos (tenant_id,projeto_id,data_relatorio,dia_semana,criado_por,status,mao_obra_detalhada)
      VALUES (?,?,?,?,?,?,?)`,[tenant,project,today,'Teste',user,'Aprovado',JSON.stringify([{mao_obra_direta_id:worker,nome:'Profissional de teste',funcao:'Eletricista',empresa:'Vetor',tipo:'Direta',entrada:'08:00',saida_almoco:'12:00',retorno_almoco:'13:00',saida_final:'17:00'}])]),{userId:user,groupId:group,role:'Gestor Geral'})).lastID;
    response=await call(`/fundacao/${project}/resumo-periodo?inicio=${today}&fim=${today}`);assert.equal(response.status,200);const summary=await response.json();
    assert.equal(summary.conformidade,100);assert.equal(summary.horas_homem,8);assert.equal(summary.indicadores.serie[0].planejado,2);assert.equal(summary.indicadores.serie[0].mobilizado,1);assert.equal(summary.indicadores.serie[0].presente,1);
    const ddsData={titulo:'DDS de teste',data:today,descricao:'Orientações da frente de serviço',responsavel_id:user,participantes:[link]};
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'dds',dados:ddsData}});assert.equal(response.status,403);
    response=await call(`/fundacao/${project}/configuracao`,{method:'PUT',body:{...settings,funcionalidades_etapa3:{dds:true}}});assert.equal(response.status,200);
    response=await call(`/fundacao/${project}/vinculos`,{method:'POST',body:{origem:'usuario',pessoa_id:validator,funcao:'Validador',empresa:'Vetor',atividades:[],inicio:today}});assert.equal(response.status,201);const linkValidator=(await response.json()).id;
    ddsData.participantes.push(linkValidator);
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'dds',dados:{...ddsData,participantes:[999999]}}});assert.equal(response.status,400);
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'dds',dados:ddsData}});assert.equal(response.status,201);const ddsId=(await response.json()).id;
    response=await call(`/operacional/${project}/registros/${ddsId}/reconhecimento`,{method:'POST'});assert.equal(response.status,403);
    response=await fetch(base+`/operacional/${project}/registros/${ddsId}/reconhecimento`,{method:'POST',headers:{Authorization:`Bearer ${validatorToken}`}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${ddsId}`);{const d=await response.json();assert.equal(d.participantes.length,2);assert.equal(d.participantes.filter(p=>p.reconhecido_em).length,1);}
    response=await call(`/operacional/${project}/registros/${ddsId}/pdf`);assert.equal(response.status,200);{const pdf=Buffer.from(await response.arrayBuffer());assert.ok(pdf.byteLength>500);if(process.env.HSE_DDS_PDF_OUTPUT)require('node:fs').writeFileSync(process.env.HSE_DDS_PDF_OUTPUT,pdf);}
    response=await call(`/operacional/${project}/indicadores?inicio=${today}&fim=${today}`);assert.equal((await response.json()).dds.total,1);
    response=await call(`/operacional/${project}/registros/${ddsId}`,{method:'PUT',body:{dados:{...ddsData,observacoes:'Complemento'}}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${ddsId}`);{const d=await response.json();assert.equal(d.registro.versao,2);assert.equal(d.participantes.filter(p=>p.reconhecido_em).length,0);}
    response=await call(`/fundacao/${project}/configuracao`,{method:'PUT',body:{...settings,funcionalidades_etapa3:{dds:false}}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${ddsId}`);assert.equal(response.status,404);
    response=await call(`/fundacao/${project}/configuracao`,{method:'PUT',body:{...settings,funcionalidades_etapa3:{dds:true}}});assert.equal(response.status,200);
    response=await call(`/fundacao/${project}/documentos/${doc}`);assert.equal(response.status,200);assert.equal(await response.text(),'%PDF-1.4\ntest');
    const user2=Number(process.env.HSE_TEST_USER_2),tenant2=Number(process.env.HSE_TEST_TENANT_2),project2=Number(process.env.HSE_TEST_PROJECT_2);
    const token2=jwt.sign({id:user2,tenant_id:tenant2},process.env.JWT_SECRET,{expiresIn:'5m'});
    response=await call(`/operacional/${project}/referencias`);assert.equal(response.status,200);
    response=await fetch(base+`/operacional/${project}/registros`,{method:'POST',headers:{Authorization:`Bearer ${validatorToken}`,'Content-Type':'application/json'},body:JSON.stringify({tipo:'observacao',dados:{titulo:'Teste',categoria:'boa_pratica',descricao:'Teste',data:today}})});assert.equal(response.status,403);
    const atividadeId=(await db.runWithTenantContext(tenant,()=>db.runQuery('INSERT INTO atividades_eap (tenant_id,projeto_id,codigo_eap,nome,descricao,criado_por) VALUES (?,?,?,?,?,?)',[tenant,project,'1.1','Montagem','Montagem',user]),{userId:user,groupId:group,role:'Gestor Geral'})).lastID;
    const risco={atividade:'Montagem',atividades_eap_ids:[atividadeId],perigos:[{perigo:'Borda original',evento:'Contato',consequencia:'Corte',inicial:{probabilidade:2,severidade:3},controles:[{tipo:'epi',descricao:'Proteção'}]}]};
    response=await call(`/riscos/${project}`,{method:'POST',body:risco});assert.equal(response.status,201);const riscoId=(await response.json()).id;
    response=await call(`/riscos/${project}`);const riscoRevision=(await response.json()).find(x=>String(x.id)===String(riscoId)).revisao_id;
    const apr={titulo:'APR de teste',atividade:'Montagem',etapas:[{descricao:'Preparar',perigos:[{perigo:'Borda',evento:'Contato',consequencia:'Corte',controles:'Proteção',avaliacao_inicial:{probabilidade:2,severidade:3},risco_id:riscoId,risco_revisao_id:riscoRevision}]}]};
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'apr',dados:apr,relacoes:[{tipo:'eap',id:atividadeId}]}});assert.equal(response.status,201);const aprId=(await response.json()).id;
    response=await call(`/operacional/${project}/relacionados/eap/${atividadeId}`);{const related=await response.json();assert.ok(related.some(x=>x.tipo==='risco' && String(x.id)===String(riscoId)));assert.ok(related.some(x=>x.tipo==='apr' && String(x.id)===String(aprId)));}
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'observacao',dados:{titulo:'Condição observada',categoria:'condicao_insegura',criticidade:'normal',descricao:'Situação no campo',data:today},relacoes:[{tipo:'rdo',id:rdoId}]}});assert.equal(response.status,201);const obsId=(await response.json()).id;
    response=await call(`/operacional/${project}/relacionados/rdo/${rdoId}`);assert.ok((await response.json()).some(x=>String(x.id)===String(obsId)));
    const statusRdo=await db.runWithTenantContext(tenant,()=>db.getQuery('SELECT status FROM rdos WHERE tenant_id=? AND projeto_id=? AND id=?',[tenant,project,rdoId]),{userId:user,groupId:group,role:'Gestor Geral'});assert.equal(statusRdo.status,'Aprovado');
    response=await call(`/operacional/${project}/registros/${aprId}`);const aprCriada=(await response.json()).registro;assert.equal(aprCriada.dados.etapas[0].perigos[0].risco_snapshot.perigo.perigo,'Borda original');
    response=await call(`/operacional/${project}/relacionados/risco/${riscoId}`);assert.ok((await response.json()).some(x=>x.tipo==='apr' && String(x.id)===String(aprId)));
    response=await call(`/riscos/${project}`,{method:'POST',body:{...risco,atividades_eap_ids:[],origem_apr_id:aprId,origem_apr_versao_id:aprCriada.versao_id}});assert.equal(response.status,201);const propostaId=(await response.json()).id;
    response=await call(`/operacional/${project}/relacionados/apr/${aprId}`);assert.ok((await response.json()).some(x=>x.tipo==='risco' && String(x.id)===String(propostaId)));
    response=await call(`/riscos/${project}`,{method:'POST',body:{...risco,origem_apr_id:aprId,origem_apr_versao_id:999999}});assert.equal(response.status,400);
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'modelo_apr',dados:{...apr,titulo:'Modelo compartilhado',local:'Local específico',empresa:'Empresa específica'}}});assert.equal(response.status,201);const modelId=(await response.json()).id;
    response=await call(`/operacional/${project}/registros/${modelId}/transicao`,{method:'POST',body:{estado:'ativo'}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/modelos-compartilhados`,{method:'POST',body:{registro_id:modelId}});assert.equal(response.status,201);{const model=await response.json();assert.equal(model.dados.local,'');assert.equal(model.dados.empresa,'');assert.equal(model.dados.etapas[0].perigos[0].risco_id,null);}
    response=await fetch(base+`/operacional/${project2}/modelos-compartilhados`,{headers:{Authorization:`Bearer ${token2}`}});assert.equal(response.status,200);assert.deepEqual(await response.json(),[]);
    response=await call(`/riscos/${project}/${riscoId}`,{method:'PUT',body:{...risco,perigos:[{...risco.perigos[0],perigo:'Borda atualizada'}]}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${aprId}`,{method:'PUT',body:{dados:apr}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${aprId}`);assert.equal((await response.json()).registro.dados.etapas[0].perigos[0].risco_snapshot.perigo.perigo,'Borda original');
    for(const estado of ['aguardando_revisao','aguardando_aprovacao','aprovada']){response=await call(`/operacional/${project}/registros/${aprId}/transicao`,{method:'POST',body:{estado}});assert.equal(response.status,200);}
    const now=Date.now(),ptData={titulo:'Trabalho de teste',local:'Frente 1',apr_id:aprId,responsavel_id:user,equipe:'Equipe de montagem',inicio:new Date(now-60000).toISOString(),termino:new Date(now+3600000).toISOString(),requisitos:'Isolamento da área',verificacoes:[{descricao:'Área isolada',confirmada:false}]};
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'pt',dados:ptData}});assert.equal(response.status,403);
    response=await call(`/fundacao/${project}/configuracao`,{method:'PUT',body:{...settings,funcionalidades_etapa3:{dds:true,pt:true}}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'pt',dados:{...ptData,apr_id:999999}}});assert.equal(response.status,404);
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'pt',dados:ptData}});assert.equal(response.status,201);const ptId=(await response.json()).id;
    response=await call(`/operacional/${project}/registros/${ptId}/transicao`,{method:'POST',body:{estado:'aguardando_aprovacao'}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${ptId}/transicao`,{method:'POST',body:{estado:'aprovada'}});assert.equal(response.status,409);
    response=await fetch(base+`/operacional/${project}/registros/${ptId}/transicao`,{method:'POST',headers:{Authorization:`Bearer ${validatorToken}`,'Content-Type':'application/json'},body:JSON.stringify({estado:'rejeitada',comentario:'Confirmar verificação'})});assert.equal(response.status,403);
    response=await call(`/operacional/${project}/registros/${ptId}/transicao`,{method:'POST',body:{estado:'rejeitada',comentario:'Confirmar verificação'}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${ptId}/transicao`,{method:'POST',body:{estado:'rascunho'}});assert.equal(response.status,200);
    ptData.verificacoes[0].confirmada=true;response=await call(`/operacional/${project}/registros/${ptId}`,{method:'PUT',body:{dados:ptData}});assert.equal(response.status,200);
    for(const estado of ['aguardando_aprovacao','aprovada','em_execucao']){response=await call(`/operacional/${project}/registros/${ptId}/transicao`,{method:'POST',body:{estado}});assert.equal(response.status,200);}
    response=await call(`/operacional/${project}/registros/${ptId}`);const ptExecutando=await response.json();assert.equal(ptExecutando.registro.estado_efetivo,'em_execucao');const ptAprovadaVersao=ptExecutando.versoes.find(v=>v.estado==='aprovada').versao;
    response=await call(`/operacional/${project}/registros/${ptId}/pdf`);assert.equal(response.status,200);{const pdf=Buffer.from(await response.arrayBuffer());assert.ok(pdf.byteLength>500);if(process.env.HSE_PT_PDF_OUTPUT)require('node:fs').writeFileSync(process.env.HSE_PT_PDF_OUTPUT,pdf);}
    response=await call(`/operacional/${project}/registros/${ptId}/transicao`,{method:'POST',body:{estado:'suspensa',comentario:'Mudança nas condições'}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${ptId}`);assert.equal((await response.json()).registro.estado_efetivo,'suspensa');
    response=await call(`/operacional/${project}/registros/${ptId}/pdf?versao=${ptAprovadaVersao}`);assert.equal(response.status,200);{const pdf=Buffer.from(await response.arrayBuffer());assert.ok(pdf.byteLength>500);if(process.env.HSE_PT_HIST_PDF_OUTPUT)require('node:fs').writeFileSync(process.env.HSE_PT_HIST_PDF_OUTPUT,pdf);}
    response=await call(`/operacional/${project}/registros/${ptId}/transicao`,{method:'POST',body:{estado:'encerrada',comentario:'Serviço encerrado'}});assert.equal(response.status,200);
    response=await call(`/fundacao/${project}/configuracao`,{method:'PUT',body:{...settings,funcionalidades_etapa3:{dds:true,pt:true,treinamentos:true}}});assert.equal(response.status,200);
    response=await call(`/fundacao/${project}/requisitos`,{method:'POST',body:{nome:'Treinamento de teste',categoria:'Treinamento',funcao:'Eletricista',aprovacao_obrigatoria:true}});assert.equal(response.status,201);const treinamentoId=(await response.json()).id;
    response=await call(`/fundacao/${project}/avaliacoes`,{method:'POST',body:{vinculo_id:link,requisito_id:treinamentoId,estado:'aguardando_validacao',instituicao:'Centro de treinamento',realizado_em:today,validade:'2099-01-01'}});assert.equal(response.status,201);
    response=await fetch(base+`/fundacao/${project}/avaliacoes`,{method:'POST',headers:{Authorization:`Bearer ${validatorToken}`,'Content-Type':'application/json'},body:JSON.stringify({vinculo_id:link,requisito_id:treinamentoId,estado:'aprovado',validade:'2099-01-01'})});assert.equal(response.status,201);
    response=await call(`/fundacao/${project}/treinamentos`);assert.equal(response.status,200);{const list=await response.json();assert.equal(list[0].instituicao,'Centro de treinamento');assert.equal(list[0].situacao,'aprovado');}
    response=await call(`/fundacao/${project}/configuracao`,{method:'PUT',body:{...settings,funcionalidades_etapa3:{dds:true,pt:true,treinamentos:true,equipamentos:true}}});assert.equal(response.status,200);
    const insumoId=(await db.runWithTenantContext(tenant,()=>db.runQuery('INSERT INTO estoque_insumos (tenant_id,nome,nome_normalizado,unidade,criado_por) VALUES (?,?,?,?,?)',[tenant,'Capacete de teste','capacete de teste','UN',user]),{userId:user,groupId:group,role:'Gestor Geral'})).lastID;
    const epiData={titulo:'Capacete',vinculo_id:linkValidator,insumo_id:insumoId,quantidade:1,data:today,responsavel_id:user,especificacao:'Ajustado'};
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'epi',dados:{...epiData,insumo_id:999999}}});assert.equal(response.status,400);
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'epi',dados:epiData}});assert.equal(response.status,201);const epiId=(await response.json()).id;
    response=await call(`/operacional/${project}/registros/${epiId}/recebimento`,{method:'POST'});assert.equal(response.status,403);
    response=await fetch(base+`/operacional/${project}/registros/${epiId}/recebimento`,{method:'POST',headers:{Authorization:`Bearer ${validatorToken}`}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${epiId}`);{const result=await response.json();assert.ok(result.entrega.confirmado_em);assert.equal(result.registro.dados.catalogo_snapshot.nome,'Capacete de teste');}
    const movements=await db.runWithTenantContext(tenant,()=>db.getQuery('SELECT count(*)::int AS n FROM estoque_movimentacoes WHERE tenant_id=? AND insumo_id=?',[tenant,insumoId]),{userId:user,groupId:group,role:'Gestor Geral'});assert.equal(movements.n,0);
    response=await call(`/operacional/${project}/registros/${epiId}`,{method:'PUT',body:{dados:epiData}});assert.equal(response.status,409);
    response=await call(`/operacional/${project}/registros/${epiId}/transicao`,{method:'POST',body:{estado:'devolvido',comentario:'Devolução registrada'}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${epiId}`);assert.ok((await response.json()).entrega.confirmado_em);
    const epcData={titulo:'Guarda-corpo',local:'Frente de serviço',responsavel_id:user,data:today,condicao:'inadequada',observacoes:'Ajustar fixação'};
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'epc',dados:epcData}});assert.equal(response.status,201);const epcId=(await response.json()).id;
    response=await call(`/operacional/${project}/registros/${epcId}`,{method:'PUT',body:{dados:{...epcData,condicao:'adequada'}}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${epcId}`);assert.equal((await response.json()).versoes.length,2);
    response=await call(`/fundacao/${project}/configuracao`,{method:'PUT',body:{...settings,autorizados_incidentes:[user],funcionalidades_etapa3:{dds:true,pt:true,treinamentos:true,equipamentos:true,incidentes:true,ambiente:true}}});assert.equal(response.status,200);
    const occurrence={titulo:'Ocorrência de teste',data:today,hora:'08:30',local:'Frente 1',categoria:'quase_acidente',descricao:'Queda de material sem atingimento',gravidade:'alta',pessoas:[link],medidas_imediatas:'Área isolada',responsavel_id:user};
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'incidente',dados:{...occurrence,pessoas:[999999]}}});assert.equal(response.status,400);
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'incidente',dados:occurrence}});assert.equal(response.status,201);const incidentId=(await response.json()).id;
    const incidentFile=new FormData();incidentFile.append('arquivo',new Blob(['%PDF-1.4\nregistro'],{type:'application/pdf'}),'registro.pdf');response=await fetch(base+`/operacional/${project}/registros/${incidentId}/evidencias`,{method:'POST',headers:{Authorization:`Bearer ${token}`},body:incidentFile});assert.equal(response.status,201);
    const restricted=await db.runWithTenantContext(tenant,()=>db.withClient(async c=>{const result={};for(const table of ['hse_operacionais','hse_operacional_versoes','hse_operacional_eventos','hse_operacional_evidencias','hse_ocorrencia_pessoas']){const column=table==='hse_operacionais'?'id':'registro_id';result[table]=(await c.query(`SELECT count(*)::int AS n FROM ${table} WHERE tenant_id=$1 AND projeto_id=$2 AND ${column}=$3`,[tenant,project,incidentId])).rows[0].n;}return result;}),{userId:validator,groupId:group,role:'Almoxarife'});assert.deepEqual(Object.values(restricted),[0,0,0,0,0]);
    const permitted=await db.runWithTenantContext(tenant,()=>db.getQuery('SELECT id FROM hse_operacionais WHERE tenant_id=? AND projeto_id=? AND id=?',[tenant,project,incidentId]),{userId:user,groupId:group,role:'Gestor Geral'});assert.ok(permitted);
    response=await fetch(base+`/operacional/${project}/registros/${incidentId}`,{headers:{Authorization:`Bearer ${validatorToken}`}});assert.equal(response.status,404);
    response=await fetch(base+`/operacional/${project}/relacionados/incidente/${incidentId}`,{headers:{Authorization:`Bearer ${validatorToken}`}});assert.equal(response.status,404);
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'acao',dados:{titulo:'Ação de ocorrência HSE',descricao:'Rever barreira de proteção',tipo:'corretiva',criticidade:'alta',responsavel_id:user,prazo:'2099-01-01'},relacoes:[{tipo:'incidente',id:incidentId}]}});assert.equal(response.status,201);const incidentAction=(await response.json()).id;
    response=await fetch(base+`/operacional/${project}/registros/${incidentAction}`,{headers:{Authorization:`Bearer ${validatorToken}`}});assert.equal(response.status,200);assert.equal((await response.json()).relacoes.some(l=>l.tipo==='incidente'),false);
    for(const estado of ['em_analise','acoes_em_andamento','aguardando_verificacao']){response=await call(`/operacional/${project}/registros/${incidentId}/transicao`,{method:'POST',body:{estado}});assert.equal(response.status,200);}
    response=await call(`/operacional/${project}/registros/${incidentId}/transicao`,{method:'POST',body:{estado:'encerrada',comentario:'Verificado'}});assert.equal(response.status,409);
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'ambiental',dados:{titulo:'Derramamento',data:today,local:'Frente 1',categoria:'Derramamento',descricao:'Contenção aplicada',medidas_imediatas:'Isolar',responsavel_id:user}}});assert.equal(response.status,201);const ambienteId=(await response.json()).id;
    for(const estado of ['em_tratamento','encerrada']){response=await call(`/operacional/${project}/registros/${ambienteId}/transicao`,{method:'POST',body:{estado,comentario:'Tratamento verificado'}});assert.equal(response.status,200);}
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'residuo',dados:{titulo:'Resíduo de montagem',quantidade:12,unidade:'kg',data:today,origem:'Frente 1',destinacao:'Reciclagem',empresa:'Destinadora'}}});assert.equal(response.status,201);
    response=await call(`/operacional/${project}/indicadores?inicio=${today}&fim=${today}`);{const result=await response.json();assert.equal(result.ocorrencias.total,1);assert.equal(result.ambiente.ocorrencias,1);assert.equal(result.ambiente.residuos,1);}
    response=await call(`/fundacao/${project}/configuracao`,{method:'PUT',body:{...settings,autorizados_incidentes:[user],funcionalidades_etapa3:{dds:true,pt:true,treinamentos:true,equipamentos:true,incidentes:true,ambiente:true,relatorio_semanal:true}}});assert.equal(response.status,200);
    const weekly=`http://127.0.0.1:${server.address().port}/api/relatorios-semanais/projeto/${project}`;
    response=await fetch(`${weekly}/fontes?inicio=${today}&fim=${today}`,{headers:{Authorization:`Bearer ${token}`}});assert.equal(response.status,200);const weeklyDraft=await response.json();assert.ok(weeklyDraft.hse,weeklyDraft.hse_aviso || 'Resumo HSE ausente');assert.equal(weeklyDraft.hse.dds,1);assert.equal(weeklyDraft.hse.incidentes,1);assert.equal(weeklyDraft.hse.ambientais,1);assert.equal(weeklyDraft.hse.horas_homem,8);
    for(const activity of weeklyDraft.atividades)activity.incluir=false;
    response=await fetch(weekly,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(weeklyDraft)});assert.equal(response.status,201);const weeklyId=(await response.json()).id;
    response=await fetch(`${weekly}/${weeklyId}/pdf`,{headers:{Authorization:`Bearer ${token}`}});assert.equal(response.status,200);{const pdf=Buffer.from(await response.arrayBuffer());assert.ok(pdf.byteLength>500);if(process.env.HSE_WEEKLY_PDF_OUTPUT)require('node:fs').writeFileSync(process.env.HSE_WEEKLY_PDF_OUTPUT,pdf);}
    const apiRoot=`http://127.0.0.1:${server.address().port}/api`;
    const rncId=(await db.runWithTenantContext(tenant,()=>db.runQuery('INSERT INTO rnc (tenant_id,projeto_id,titulo,descricao,gravidade,status,criado_por) VALUES (?,?,?,?,?,?,?)',[tenant,project,'RNC de teste','Registro de qualidade','Baixa','Aberta',user]),{userId:user,groupId:group,role:'Gestor Geral'})).lastID;
    for(const path of ['/projetos',`/rdos/projeto/${project}`,`/eap/projeto/${project}`,`/rnc/projeto/${project}`,`/requisicoes/projeto/${project}`,`/almoxarifado/ferramentas?projeto_id=${project}`,`/estoque/saldos?projeto_id=${project}`]){response=await fetch(apiRoot+path,{headers:{Authorization:`Bearer ${token}`}});assert.equal(response.status,200,`Regressão em ${path}`);}
    response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'acao',dados:{titulo:'Ação relacionada',descricao:'Tratar condição',tipo:'corretiva',criticidade:'normal',responsavel_id:user,prazo:'2099-01-01'},relacoes:[{tipo:'rnc',id:rncId}]}});assert.equal(response.status,201);const rncAction=(await response.json()).id;
    response=await call(`/operacional/${project}/relacionados/rnc/${rncId}`);assert.ok((await response.json()).some(row=>Number(row.id)===Number(rncAction)));
    response=await call(`/operacional/${project}/registros/${aprId}/pdf`);assert.equal(response.status,200);const aprPdf=Buffer.from(await response.arrayBuffer());assert.equal(aprPdf.byteLength>500,true);if(process.env.HSE_PDF_OUTPUT)require('node:fs').writeFileSync(process.env.HSE_PDF_OUTPUT,aprPdf);
    response=await call(`/operacional/${project}/indicadores?inicio=${today}&fim=${today}`);assert.equal(response.status,200);assert.equal((await response.json()).apr.aprovadas,1);
    response=await call(`/operacional/${project}/relatorios?tipo=aprs&inicio=${today}&fim=${today}&formato=csv`);assert.equal(response.status,200);assert.match(await response.text(),/APR de teste/);
    response=await call(`/riscos/${project}`,{method:'POST',body:{...risco,atividades_eap_ids:[],atividade:'Histórico de teste'}});assert.equal(response.status,201);const historicoId=(await response.json()).id;
    const ontem=new Date(`${today}T12:00:00Z`);ontem.setUTCDate(ontem.getUTCDate()-1);const ontemStr=ontem.toISOString().slice(0,10);
    await db.runWithTenantContext(tenant,()=>db.withClient(async c=>{await c.query("UPDATE hse_riscos SET criado_em=$1::date + interval '15 hours' WHERE tenant_id=$2 AND projeto_id=$3 AND id=$4",[ontemStr,tenant,project,historicoId]);await c.query("UPDATE hse_risco_revisoes SET criado_em=$1::date + interval '15 hours',atualizado_em=NOW() WHERE tenant_id=$2 AND projeto_id=$3 AND risco_id=$4",[ontemStr,tenant,project,historicoId]);}),{userId:user,groupId:group,role:'Gestor Geral'});
    response=await call(`/operacional/${project}/indicadores?inicio=${ontemStr}&fim=${ontemStr}`);assert.equal(response.status,200);assert.equal((await response.json()).riscos.historico_indisponivel,1);
    response=await call(`/operacional/${project}/relatorios?tipo=riscos&inicio=${ontemStr}&fim=${ontemStr}&formato=csv`);assert.equal(response.status,200);assert.equal(response.headers.get('x-hse-historico-indisponivel'),'1');assert.match(await response.text(),/Histórico completo indisponível/);
    response=await call(`/operacional/${project}/registros/${aprId}`,{method:'PUT',body:{dados:apr}});assert.equal(response.status,409);
    response=await fetch(base+`/operacional/${project}/registros/${aprId}`,{headers:{Authorization:`Bearer ${token2}`}});assert.equal(response.status,403);
    response=await fetch(base+`/operacional/${project2}/registros/${aprId}`,{headers:{Authorization:`Bearer ${token2}`}});assert.equal(response.status,404);
    await db.runWithTenantContext(tenant,()=>db.runQuery('DELETE FROM atividades_eap WHERE tenant_id=? AND projeto_id=? AND id=?',[tenant,project,atividadeId]),{userId:user,groupId:group,role:'Gestor Geral'});
    const eapHistory=await db.runWithTenantContext(tenant,()=>db.getQuery('SELECT atividade_id,atividade_snapshot FROM hse_risco_eap_links WHERE tenant_id=? AND projeto_id=? AND risco_id=?',[tenant,project,riscoId]),{userId:user,groupId:group,role:'Gestor Geral'});assert.equal(eapHistory.atividade_id,null);assert.equal(eapHistory.atividade_snapshot.codigo,'1.1');
    response=await fetch(base+`/fundacao/${project}/acesso`,{headers:{Authorization:`Bearer ${token2}`}});assert.equal(response.status,403);
    response=await fetch(base+`/fundacao/${project2}/documentos/${doc}`,{headers:{Authorization:`Bearer ${token2}`}});assert.equal(response.status,404);
    response=await call(`/fundacao/${project}/saude/aptidoes`,{method:'POST',body:{vinculo_id:link,situacao:'apto',validade:'2099-01-01'}});assert.equal(response.status,201);
    const healthToken=jwt.sign({id:healthUser,tenant_id:tenant},process.env.JWT_SECRET,{expiresIn:'5m'});
    response=await fetch(base+`/fundacao/${project}/acesso`,{headers:{Authorization:`Bearer ${validatorToken}`}});{const access=await response.json();assert.equal(access.view,true);assert.equal(access.manage,false);}
    response=await fetch(base+`/fundacao/${project}/avaliacoes`,{method:'POST',headers:{Authorization:`Bearer ${validatorToken}`,'Content-Type':'application/json'},body:JSON.stringify({vinculo_id:link,requisito_id:requirement,documento_id:doc,estado:'aprovado',validade:'2099-01-01'})});assert.equal(response.status,201);
    response=await fetch(base+`/fundacao/${project}/configuracao`,{method:'PUT',headers:{Authorization:`Bearer ${validatorToken}`,'Content-Type':'application/json'},body:JSON.stringify(settings)});assert.equal(response.status,403);
    response=await fetch(base+`/fundacao/${project}/acesso`,{headers:{Authorization:`Bearer ${healthToken}`}});{const access=await response.json();assert.equal(access.view,false);assert.equal(access.health,true);}
    response=await fetch(base+`/fundacao/${project}/configuracao`,{headers:{Authorization:`Bearer ${healthToken}`}});assert.equal(response.status,403);
    response=await fetch(base+`/fundacao/${project}/saude/aptidoes`,{headers:{Authorization:`Bearer ${healthToken}`}});assert.equal(response.status,200);
    response=await call(`/fundacao/${project}/configuracao`,{method:'PUT',body:{...settings,responsavel_id:validator}});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${incidentAction}`);const acaoRestrita=(await response.json()).registro.dados;
    response=await fetch(base+`/operacional/${project}/registros/${incidentAction}`,{method:'PUT',headers:{Authorization:`Bearer ${validatorToken}`,'Content-Type':'application/json'},body:JSON.stringify({dados:acaoRestrita,relacoes:[]})});assert.equal(response.status,200);
    response=await call(`/operacional/${project}/registros/${incidentAction}`);{const detail=await response.json();assert.ok(detail.relacoes.some(l=>l.tipo==='incidente' && Number(l.id)===Number(incidentId) && String(l.origem_versao_id)===String(detail.registro.versao_id)));}
    response=await fetch(base+`/projetos/${project}/previsoes`,{method:'POST',headers:{Authorization:`Bearer ${validatorToken}`,'Content-Type':'application/json'},body:JSON.stringify({funcao:'Montador',empresa:'Vetor',quantidade:1,inicio:today,fim:today})});assert.equal(response.status,201);
    response=await fetch(base+'/mao-de-obra',{headers:{Authorization:`Bearer ${validatorToken}`}});assert.equal(response.status,403);
    if(process.env.HSE_VISUAL_URL) {
      response=await call(`/operacional/${project}/registros`,{method:'POST',body:{tipo:'checklist',dados:{titulo:'Checklist de teste',itens:[{chave:'c1',pergunta:'Área organizada?',criticidade:'normal',evidencia_obrigatoria:false}]}}});assert.equal(response.status,201);const checklistId=(await response.json()).id;
      response=await call(`/operacional/${project}/registros/${checklistId}/transicao`,{method:'POST',body:{estado:'ativo'}});assert.equal(response.status,200);
      const puppeteer=require('puppeteer');
      const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',args:['--no-sandbox']});
      try {
        const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
        await page.evaluateOnNewDocument((initialToken,initialUser,initialTenant)=>{
          if(!localStorage.getItem('token')){localStorage.setItem('app_version','3');localStorage.setItem('token',initialToken);localStorage.setItem('usuario',JSON.stringify({id:initialUser,nome:'Teste',perfil:'Gestor Geral',tenant_id:initialTenant}));}
        },token,user,tenant);
        await page.setRequestInterception(true);
        page.on('request',async req=>{
          try {
            const url=new URL(req.url());if(!url.pathname.startsWith('/api/')) return req.continue();
            if(!url.pathname.startsWith('/api/hse') && !url.pathname.startsWith('/api/relatorios-semanais')) return req.respond({status:200,contentType:'application/json',body:'[]'});
            const target=url.pathname.startsWith('/api/hse')?base+url.pathname.slice('/api/hse'.length)+url.search:`http://127.0.0.1:${server.address().port}${url.pathname}${url.search}`;
            const result=await fetch(target,{method:req.method(),headers:{Authorization:req.headers().authorization || '',...(req.postData() ? {'Content-Type':'application/json'}:{})},body:req.postData() || undefined});
            return req.respond({status:result.status,contentType:result.headers.get('content-type') || 'application/json',headers:{'x-has-more':result.headers.get('x-has-more') || 'false'},body:Buffer.from(await result.arrayBuffer())});
          } catch(error) { return req.abort().catch(()=>{}); }
        });
        for(const [width,height] of [[1440,900],[390,844]]) {
          await page.setViewport({width,height,deviceScaleFactor:1});
          await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=visao`,{waitUntil:'networkidle2'});
          await page.waitForFunction(()=>document.body.innerText.includes('Detalhamento de pessoas e documentação'));
          await page.evaluate(()=>[...document.querySelectorAll('summary')].find(x=>x.textContent.includes('Detalhamento de pessoas e documentação'))?.click());
          await page.waitForFunction(()=>document.body.innerText.includes('Profissional de teste'));
          const content=await page.$eval('main',el=>el.innerText);assert.match(content,/Horas-homem/);assert.match(content,/100\.0%/);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth<=1));
        }
        await page.setViewport({width:1440,height:900,deviceScaleFactor:1});
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=apr`,{waitUntil:'networkidle2'});
        await page.waitForFunction(()=>document.body.innerText.includes('APR de teste'));
        if(process.env.HSE_VISUAL_SCREENSHOT)await page.screenshot({path:process.env.HSE_VISUAL_SCREENSHOT,fullPage:true});
        assert.match(await page.$eval('main',el=>el.innerText),/APR de teste/);
        await page.evaluate(()=>[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Criar APR')?.click());
        await page.waitForFunction(()=>document.body.innerText.includes('Etapas, perigos e medidas'));
        assert.ok(await page.$('input[required]'));
        await page.setViewport({width:390,height:844,deviceScaleFactor:1});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth<=1));await page.setViewport({width:1440,height:900,deviceScaleFactor:1});
        const campo=async nome=>{for(const label of await page.$$('main label')){const texto=await label.evaluate(el=>el.childNodes[0]?.textContent?.trim());if(texto===nome){const input=await label.$('input,textarea,select');if(input)return input;}}throw new Error(`Campo não encontrado: ${nome}`);};
        const preencher=async(nome,valor)=>{const input=await campo(nome);await input.click({clickCount:3});await input.type(valor);};
        const selecionar=async(nome,valor)=>{const select=await campo(nome);await select.select(String(valor));};
        const botao=async nome=>{await page.waitForFunction(text=>[...document.querySelectorAll('main button')].some(el=>((el.getAttribute('aria-label') || el.textContent.trim())===text || (text==='Salvar' && el.textContent.trim()==='Salvar registro')) && !el.disabled),{timeout:10000},nome);const ok=await page.evaluate(text=>{const b=[...document.querySelectorAll('main button')].find(el=>((el.getAttribute('aria-label') || el.textContent.trim())===text || (text==='Salvar' && el.textContent.trim()==='Salvar registro')) && !el.disabled);if(b){b.click();return true;}return false;},nome);assert.ok(ok,`Botão não encontrado: ${nome}`);};
        await preencher('Título','APR criada na interface');await preencher('Atividade','Montagem de teste');await preencher('Etapa de trabalho','Preparação');await preencher('Perigo','Borda');await preencher('Evento indesejado','Contato');await preencher('Consequência','Corte');await preencher('Medidas de controle','Proteção das mãos');await selecionar('Inicial — probabilidade',2);await selecionar('Inicial — severidade',3);await botao('Salvar');
        await page.waitForFunction(()=>document.body.innerText.includes('APR criada na interface'));
        await page.evaluate(()=>[...document.querySelectorAll('tr')].find(x=>x.innerText.includes('APR criada na interface'))?.querySelector('button')?.click());
        await page.waitForFunction(()=>document.body.innerText.includes('Enviar para revisão'));await botao('Enviar para revisão');await page.waitForFunction(()=>document.body.innerText.includes('Aguardando revisão'));
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=inspecoes`,{waitUntil:'networkidle2'});
        await page.waitForFunction(()=>document.body.innerText.includes('Checklists'));
        await botao('Planejar inspeção');await selecionar('Checklist',checklistId);await page.setViewport({width:390,height:844,deviceScaleFactor:1});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth<=1));await page.setViewport({width:1440,height:900,deviceScaleFactor:1});await preencher('Título','Inspeção na interface');await selecionar('Resposta','conforme');await botao('Salvar');
        await page.waitForFunction(()=>document.body.innerText.includes('Inspeção na interface'));await page.evaluate(()=>[...document.querySelectorAll('tr')].find(x=>x.innerText.includes('Inspeção na interface'))?.querySelector('button')?.click());
        await page.waitForFunction(()=>document.body.innerText.includes('Iniciar'));await botao('Iniciar');await page.waitForFunction(()=>document.body.innerText.includes('Enviar para conclusão'));await botao('Enviar para conclusão');await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(x=>x.textContent.trim()==='Concluir'));await botao('Concluir');await page.waitForFunction(()=>document.body.innerText.includes('Concluída'));
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=inspecoes`,{waitUntil:'networkidle2'});
        await botao('Checklists');await page.waitForFunction(()=>document.body.innerText.includes('Modelos por frente de serviço'));
        if(process.env.HSE_SCREENSHOT)await page.screenshot({path:process.env.HSE_SCREENSHOT,fullPage:false});
        assert.equal(await page.$$eval('.hse-template',elements=>elements.length),10);
        await page.$eval('.hse-template button',button=>button.click());
        assert.equal(await page.$$eval('input[value]',elements=>elements.filter(e=>e.value.includes('área') || e.value.includes('equipe')).length>0),true);
        await botao('Salvar');await page.waitForFunction(()=>[...document.querySelectorAll('tr')].some(row=>row.innerText.includes('Canteiro e frente de serviço')));
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=dds`,{waitUntil:'networkidle2'});
        await page.waitForFunction(()=>document.querySelector('main h1')?.textContent==='Diálogo diário de segurança');
        await botao('Registrar DDS');await preencher('Tema','DDS pela interface');await preencher('Descrição','Cuidados com a frente de serviço');await selecionar('Responsável',user);
        await page.waitForSelector(`.hse-people-picker input[value="${link}"]`);await page.click(`.hse-people-picker input[value="${link}"]`);await botao('Salvar');
        await page.waitForFunction(()=>[...document.querySelectorAll('tr')].some(row=>row.innerText.includes('DDS pela interface')));
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=pt`,{waitUntil:'networkidle2'});
        await page.waitForFunction(()=>document.querySelector('main h1')?.textContent==='Permissões de trabalho');await botao('Emitir permissão');
        await preencher('Atividade','PT pela interface');await preencher('Local','Frente de serviço');await selecionar('APR aprovada',aprId);await selecionar('Responsável',user);await preencher('Equipe envolvida','Montadores');await preencher('Requisitos de segurança','Isolamento');await preencher('Verificação','Área isolada');
        for(const [label,offset] of [['Início previsto',-60000],['Término previsto',3600000]]){const input=await campo(label);await input.evaluate((el,offset)=>{const d=new Date(Date.now()+offset);const value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},offset);}
        await botao('Salvar');await page.waitForFunction(()=>[...document.querySelectorAll('tr')].some(row=>row.innerText.includes('PT pela interface')));
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=treinamentos`,{waitUntil:'networkidle2'});
        await page.waitForFunction(()=>document.body.innerText.includes('Treinamento de teste'));await botao('Registrar treinamento');
        await selecionar('Colaborador',link);await selecionar('Treinamento ou habilitação',treinamentoId);await preencher('Instituição ou responsável','Outra instituição');
        {const input=await campo('Data de realização');await input.evaluate((el,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},today);}
        await botao('Salvar');await page.waitForFunction(()=>document.body.innerText.includes('Outra instituição'));
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=equipamentos`,{waitUntil:'networkidle2'});await page.waitForFunction(()=>document.querySelector('main h1')?.textContent==='EPI e EPC');
        await botao('Registrar entrega de EPI');await preencher('Equipamento','EPI pela interface');await selecionar('Responsável',user);await page.waitForFunction(id=>[...document.querySelectorAll('select option')].some(o=>o.value===String(id)),{},link);await selecionar('Colaborador',link);await selecionar('Insumo do estoque (opcional)',insumoId);await botao('Salvar');
        await page.waitForFunction(()=>[...document.querySelectorAll('tr')].some(row=>row.innerText.includes('EPI pela interface')));
        await botao('Verificações de EPC');await botao('Registrar verificação de EPC');await preencher('Tipo de EPC','EPC pela interface');await selecionar('Responsável',user);await preencher('Localização','Frente');await selecionar('Condição','adequada');await botao('Salvar');await page.waitForFunction(()=>[...document.querySelectorAll('tr')].some(row=>row.innerText.includes('EPC pela interface')));
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=incidentes`,{waitUntil:'networkidle2'});await page.waitForFunction(()=>document.querySelector('main h1')?.textContent==='Incidentes e acidentes');await botao('Registrar ocorrência');
        await preencher('Título','Ocorrência pela interface');await preencher('Local','Frente');await preencher('Descrição','Material caiu em área isolada');{const input=await campo('Hora');await input.evaluate(el=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'08:30');el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});}await botao('Salvar');await page.waitForFunction(()=>[...document.querySelectorAll('tr')].some(row=>row.innerText.includes('Ocorrência pela interface')));
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=ambiente`,{waitUntil:'networkidle2'});await page.waitForFunction(()=>document.querySelector('main h1')?.textContent==='Meio ambiente');await botao('Resíduos');await botao('Registrar resíduo');
        await preencher('Tipo de resíduo','Resíduo pela interface');await preencher('Quantidade','12');await preencher('Unidade','kg');await preencher('Origem','Frente');await preencher('Destinação','Reciclagem');await preencher('Empresa responsável','Destinadora');await botao('Salvar');await page.waitForFunction(()=>[...document.querySelectorAll('tr')].some(row=>row.innerText.includes('Resíduo pela interface')));
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse?aba=riscos`,{waitUntil:'networkidle2'});
        await page.waitForFunction(()=>[...document.querySelectorAll('main button')].some(x=>x.textContent.trim()==='Detalhes'));
        await botao('Detalhes');await page.waitForFunction(()=>document.body.innerText.includes('Criar ação vinculada'));await botao('Criar ação vinculada');
        await page.waitForFunction(()=>document.querySelector('.hse-operational-editor h2')?.textContent==='Ações');assert.equal(new URL(page.url()).searchParams.get('aba'),'acoes');assert.match(await page.$eval('.sidebar-sublink.active',el=>el.innerText),/Observações e ações/);await page.setViewport({width:390,height:844,deviceScaleFactor:1});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth<=1));
        await page.setViewport({width:1440,height:900,deviceScaleFactor:1});await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/planejamento?aba=relatorio-semanal`,{waitUntil:'networkidle2'});
        for(const label of ['Início','Fim']){const input=await campo(label);await input.evaluate((el,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},today);}
        await botao('Preparar relatório');await page.waitForFunction(()=>document.body.innerText.includes('HSE no período'));assert.match(await page.$eval('main',el=>el.innerText),/Incidentes registrados/);
        await botao('Pré-visualizar PDF');await page.waitForFunction(()=>document.body.innerText.includes('Prévia do relatório'));
        await page.evaluate((healthTokenValue,healthUserId,tenantId)=>{localStorage.setItem('token',healthTokenValue);localStorage.setItem('usuario',JSON.stringify({id:healthUserId,nome:'Saude',perfil:'Almoxarife',tenant_id:tenantId}));},healthToken,healthUser,tenant);
        await page.goto(`${process.env.HSE_VISUAL_URL}/projeto/${project}/hse`,{waitUntil:'networkidle2'});
        await page.waitForFunction(()=>document.body.innerText.includes('Aptidão ocupacional'));
        assert.doesNotMatch(await page.$eval('main',el=>el.innerText),/Conformidade documental/);
        assert.deepEqual(errors,[]);
      } finally {await browser.close();}
      console.log('Interface HSE validada com API autenticada e dados isolados em desktop e celular.');
    }
    console.log('Fluxo HSE completo passou com JWT, papel de aplicacao, RLS, documento e RDO em banco isolado.');
  } finally {if(server)await new Promise(resolve=>server.close(resolve));await db.pool.end();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
