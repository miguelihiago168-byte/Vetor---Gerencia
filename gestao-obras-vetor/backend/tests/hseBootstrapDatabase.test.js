// Banco e papel exclusivos, com nomes aleatorios; a limpeza atua somente neles.
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
require('dotenv').config({path:process.env.HSE_TEST_ENV || path.join(__dirname,'../.env')});
if (process.env.DB_HOST && !['localhost','127.0.0.1','::1'].includes(process.env.DB_HOST)) throw new Error('Este teste requer PostgreSQL local.');
const {pool}=require('../config/database');
const {Client}=require('pg');
(async()=>{
  const suffix=randomBytes(6).toString('hex'),dbName=`vetor_hse_test_${suffix}`,role=`vetor_hse_test_${suffix}`;
  const env={...process.env,DB_NAME:dbName,POSTGRES_DB:dbName,DB_APP_USER:role,DB_APP_PASSWORD:randomBytes(24).toString('hex'),NODE_ENV:'test'};
  let created=false,roleCreated=false,probe;
  try {
    await pool.query(`CREATE ROLE "${role}" NOLOGIN NOSUPERUSER NOBYPASSRLS`); roleCreated=true;
    await pool.query(`CREATE DATABASE "${dbName}"`); created=true;
    const result=spawnSync(process.execPath,[path.join(__dirname,'../scripts/bootstrapRlsDatabase.js')],{cwd:path.join(__dirname,'..'),env,encoding:'utf8',timeout:50000});
    if(result.error || result.status!==0) {
      let details=String(result.stderr || '').split(/\r?\n/).filter(Boolean).slice(-8).join(' | ');
      for(const secret of [env.DB_PASSWORD,env.DB_APP_PASSWORD,env.DB_MIGRATIONS_PASSWORD,env.POSTGRES_PASSWORD].filter(Boolean)) details=details.split(secret).join('[REDACTED]');
      const lastMigration=String(result.stdout || '').split(/\r?\n/).filter(line=>line.includes('[migrations]')).at(-1) || 'nenhuma migration registrada';
      throw new Error(`Bootstrap isolado falhou (status ${result.status ?? 'indisponivel'}; ${lastMigration}): ${details}`);
    }
    const status=spawnSync(process.execPath,[path.join(__dirname,'../scripts/runMigrations.js'),'--status'],{cwd:path.join(__dirname,'..'),env,encoding:'utf8',timeout:30000});
    if(status.error || status.status!==0) throw new Error(`Verificacao de migrations falhou (status ${status.status ?? 'indisponivel'}).`);
    probe=new Client({host:env.DB_HOST || 'localhost',port:Number(env.DB_PORT)||5432,database:dbName,user:env.DB_USER || 'gestao_user',password:env.DB_PASSWORD || ''});
    await probe.connect();
    const migration=await probe.query("SELECT id FROM schema_migrations WHERE id='000039_hse_fundacao'"); assert.equal(migration.rowCount,1);
    const tables=await probe.query("SELECT COUNT(*)::int AS n FROM pg_tables WHERE schemaname='public' AND tablename IN ('hse_documentos','hse_saude_aptidoes','hse_vinculo_perfis','hse_avaliacoes')"); assert.equal(tables.rows[0].n,4);
    const identity=await probe.query(`SELECT u.id AS usuario_id,t.id AS tenant_id,t.grupo_id FROM usuarios u
      JOIN usuario_tenants ut ON ut.usuario_id=u.id JOIN tenants t ON t.id=ut.tenant_id WHERE u.login='000001' LIMIT 1`);
    assert.equal(identity.rowCount,1);
    const info=identity.rows[0];
    const project=await probe.query(`INSERT INTO projetos (tenant_id,nome,empresa_responsavel,empresa_executante,data_inicio,prazo_termino,cidade,criado_por)
      VALUES ($1,'Obra de teste','Vetor','Vetor','2026-01-01','2099-01-01','Teste',$2) RETURNING id`,[info.tenant_id,info.usuario_id]);
    const delegated=await probe.query(`INSERT INTO usuarios (login,senha,nome,perfil,ativo) VALUES
      ('teste-validador','hash-teste','Validador','Almoxarife',1),('teste-saude','hash-teste','Profissional de saude','Almoxarife',1) RETURNING id,login`);
    await probe.query('UPDATE usuarios SET senha=$1 WHERE id=$2',[require('bcryptjs').hashSync('Senha-de-teste-isolado-42!',10),delegated.rows.find(r=>r.login==='teste-validador').id]);
    for(const row of delegated.rows) {
      await probe.query('INSERT INTO usuario_tenants (tenant_id,usuario_id,ativo,tenant_padrao) VALUES ($1,$2,1,true)',[info.tenant_id,row.id]);
      await probe.query('INSERT INTO projeto_usuarios (tenant_id,projeto_id,usuario_id) VALUES ($1,$2,$3)',[info.tenant_id,project.rows[0].id,row.id]);
    }
    const tenant2=await probe.query("INSERT INTO tenants (grupo_id,nome,slug,ativo) VALUES ($1,'Empresa de teste 2','teste-2',1) RETURNING id",[info.grupo_id]);
    const user2=await probe.query("INSERT INTO usuarios (login,senha,nome,perfil,ativo) VALUES ('teste-2','hash-teste','Usuario de teste 2','Gestor da Obra',1) RETURNING id");
    await probe.query('INSERT INTO usuario_tenants (tenant_id,usuario_id,ativo,tenant_padrao) VALUES ($1,$2,1,true)',[tenant2.rows[0].id,user2.rows[0].id]);
    const project2=await probe.query(`INSERT INTO projetos (tenant_id,nome,empresa_responsavel,empresa_executante,data_inicio,prazo_termino,cidade,criado_por)
      VALUES ($1,'Outra obra','Vetor','Vetor','2026-01-01','2099-01-01','Teste',$2) RETURNING id`,[tenant2.rows[0].id,user2.rows[0].id]);
    await probe.query('INSERT INTO projeto_usuarios (tenant_id,projeto_id,usuario_id) VALUES ($1,$2,$3)',[tenant2.rows[0].id,project2.rows[0].id,user2.rows[0].id]);
    const workerEnv={...env,DB_USER:role,DB_PASSWORD:env.DB_APP_PASSWORD,JWT_SECRET:randomBytes(32).toString('hex'),
      HSE_TEST_USER:String(info.usuario_id),HSE_TEST_TENANT:String(info.tenant_id),HSE_TEST_GROUP:String(info.grupo_id),HSE_TEST_PROJECT:String(project.rows[0].id),
      HSE_TEST_USER_2:String(user2.rows[0].id),HSE_TEST_TENANT_2:String(tenant2.rows[0].id),HSE_TEST_PROJECT_2:String(project2.rows[0].id),
      HSE_TEST_VALIDATOR:String(delegated.rows.find(r=>r.login==='teste-validador').id),HSE_TEST_HEALTH:String(delegated.rows.find(r=>r.login==='teste-saude').id)};
    const worker=spawnSync(process.execPath,[path.join(__dirname,'hseFullStackWorker.test.js')],{cwd:path.join(__dirname,'..'),env:workerEnv,encoding:'utf8',timeout:60000});
    if(worker.error || worker.status!==0) {
      let details=String(worker.stderr || '').split(/\r?\n/).filter(Boolean).slice(-8).join(' | ');
      for(const secret of [workerEnv.DB_PASSWORD,workerEnv.JWT_SECRET].filter(Boolean)) details=details.split(secret).join('[REDACTED]');
      throw new Error(`Fluxo autenticado isolado falhou: ${details}`);
    }
    console.log('Fluxo HSE completo passou com JWT, papel de aplicacao, RLS, documento e RDO em banco isolado.');
    if(workerEnv.HSE_VISUAL_URL) console.log('Interface HSE validada com API autenticada e dados isolados em desktop e celular.');
    await probe.end();probe=null;
    console.log('Bootstrap e todas as migrations passaram em banco PostgreSQL isolado.');
  } finally {
    if(probe) await probe.end().catch(()=>{});
    if(created) await pool.query(`DROP DATABASE "${dbName}"`);
    if(roleCreated) await pool.query(`DROP ROLE "${role}"`);
    await pool.end();
  }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
