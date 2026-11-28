// Schema e role sao criados dentro de uma transacao e removidos por ROLLBACK.
// Nunca usa tabelas da aplicacao nem executa bootstrap no cluster existente.
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
require('dotenv').config({path:process.env.HSE_TEST_ENV || require('node:path').join(__dirname,'../.env')});
if (process.env.DB_HOST && !['localhost','127.0.0.1','::1'].includes(process.env.DB_HOST)) throw new Error('Este teste requer PostgreSQL local.');
const {pool}=require('../config/database');
const migration=require('../scripts/migrations/000039_hse_fundacao');
(async()=>{
  const client=await pool.connect(),suffix=randomBytes(6).toString('hex'),schema=`hse_test_${suffix}`,role=`hse_test_${suffix}`;
  try {
    await client.query('BEGIN');
    await client.query(`CREATE SCHEMA "${schema}"`);
    await client.query(`CREATE ROLE "${role}" NOLOGIN NOSUPERUSER NOBYPASSRLS`);
    await client.query(`SET LOCAL search_path TO "${schema}", public`);
    await client.query(`CREATE FUNCTION app_current_tenant_id() RETURNS BIGINT LANGUAGE SQL STABLE AS $$ SELECT NULLIF(current_setting('app.tenant_id',true),'')::BIGINT $$`);
    await client.query(`CREATE FUNCTION app_has_tenant_access(required_tenant_id BIGINT) RETURNS BOOLEAN LANGUAGE SQL STABLE AS $$ SELECT required_tenant_id = app_current_tenant_id() $$`);
    await client.query('CREATE TABLE usuarios (id BIGINT PRIMARY KEY)');
    await client.query('CREATE TABLE projetos (id BIGINT NOT NULL,tenant_id BIGINT NOT NULL,UNIQUE(tenant_id,id))');
    await client.query('CREATE TABLE hse_previsoes (id BIGINT)');
    await client.query('INSERT INTO usuarios VALUES (1)');
    await client.query('INSERT INTO projetos VALUES (10,1),(20,2)');
    await migration.up({run:sql=>client.query(sql)});
    await client.query(`GRANT USAGE ON SCHEMA "${schema}" TO "${role}"`);
    await client.query(`GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA "${schema}" TO "${role}"`);
    await client.query(`GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA "${schema}" TO "${role}"`);
    await client.query(`SET LOCAL ROLE "${role}"`);
    await client.query("SELECT set_config('app.tenant_id','1',true)");
    await client.query("INSERT INTO hse_configuracoes_versoes (tenant_id,projeto_id,dados,criado_por) VALUES (1,10,'{}',1)");
    await client.query('SAVEPOINT tentativa');
    await assert.rejects(client.query("INSERT INTO hse_configuracoes_versoes (tenant_id,projeto_id,dados,criado_por) VALUES (2,20,'{}',1)"),e=>e.code==='42501');
    await client.query('ROLLBACK TO SAVEPOINT tentativa');
    await client.query("SELECT set_config('app.tenant_id','2',true)");
    assert.equal((await client.query('SELECT COUNT(*)::int AS n FROM hse_configuracoes_versoes')).rows[0].n,0);
    await client.query("INSERT INTO hse_configuracoes_versoes (tenant_id,projeto_id,dados,criado_por) VALUES (2,20,'{}',1)");
    assert.equal((await client.query('SELECT COUNT(*)::int AS n FROM hse_configuracoes_versoes')).rows[0].n,1);
    await client.query('ROLLBACK');
    const cleanup=await client.query('SELECT (SELECT COUNT(*) FROM pg_namespace WHERE nspname=$1)::int AS schemas,(SELECT COUNT(*) FROM pg_roles WHERE rolname=$2)::int AS roles',[schema,role]);
    assert.deepEqual(cleanup.rows[0],{schemas:0,roles:0});
    console.log('RLS HSE: papel sem bypass isolou leituras e escritas entre tenants; schema e role revertidos.');
  } catch(error) { await client.query('ROLLBACK').catch(()=>{}); throw error; }
  finally {client.release();await pool.end();}
})().catch(e=>{console.error(e);process.exitCode=1;});
