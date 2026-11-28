// All tables are TEMP and the transaction is rolled back; no application data is changed.
const assert=require('node:assert/strict');
require('dotenv').config({path:process.env.HSE_TEST_ENV || require('node:path').join(__dirname,'../.env')});
if (process.env.DB_HOST && !['localhost','127.0.0.1','::1'].includes(process.env.DB_HOST)) throw new Error('Este teste requer PostgreSQL local.');
const {pool}=require('../config/database');
const migration=require('../scripts/migrations/000039_hse_fundacao');
(async()=>{
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TEMP TABLE usuarios (id BIGINT PRIMARY KEY) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE projetos (id BIGINT NOT NULL,tenant_id BIGINT NOT NULL,UNIQUE(tenant_id,id)) ON COMMIT DROP');
    await client.query('CREATE TEMP TABLE hse_previsoes (id BIGINT) ON COMMIT DROP');
    await client.query('INSERT INTO usuarios VALUES (1)');
    await client.query('INSERT INTO projetos VALUES (10,1),(20,1)');
    await migration.up({run:sql=>client.query(sql.replace(/^CREATE TABLE /,'CREATE TEMP TABLE '))});
    await client.query("INSERT INTO hse_vinculos (tenant_id,projeto_id,origem,pessoa_id,funcao,inicio,criado_por) VALUES (1,10,'usuario',1,'Montador','2026-01-01',1)");
    await client.query('INSERT INTO hse_requisitos (tenant_id,projeto_id,criado_por) VALUES (1,20,1)');
    await client.query("INSERT INTO hse_requisito_versoes (tenant_id,projeto_id,requisito_id,dados,criado_por) VALUES (1,20,1,'{}',1)");
    await client.query('SAVEPOINT checagem');
    await assert.rejects(client.query("INSERT INTO hse_avaliacoes (tenant_id,projeto_id,vinculo_id,requisito_id,requisito_versao_id,estado,criado_por) VALUES (1,20,1,1,1,'pendente',1)"),error=>error.code==='23503');
    await client.query('ROLLBACK TO SAVEPOINT checagem');
    const policies=await client.query("SELECT COUNT(*)::int AS total FROM pg_policies WHERE schemaname LIKE 'pg_temp_%' AND tablename LIKE 'hse_%'");
    assert.equal(policies.rows[0].total,9);
    console.log('Migration HSE: SQL, politicas RLS e integridade entre obras verificados em tabelas temporarias.');
  } finally { await client.query('ROLLBACK'); client.release(); await pool.end(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
