/* Integration against the local migrated database. All fixtures and edits are
 * rolled back; SMTP and IMAP are simulated. No message leaves this process. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config();
if (process.env.RUN_DATABASE_TESTS !== '1') {
  console.log('Set RUN_DATABASE_TESTS=1 to run the transactional personal email integration suite.');
  process.exit(0);
}
const express = require('express');
const original = require('../config/database');
const verifyLegacyMigrationOwnership = async client => {
  const schema = `fixture_email_personal_${process.pid}_${Date.now()}`;
  await client.query('SAVEPOINT personal_email_migration_fixture');
  try {
    // Every table and sequence used by the migration lives in this schema.
    // Rolling back the savepoint also restores the original search_path.
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET LOCAL search_path TO ${schema}, public`);
    await client.query(`
      CREATE TABLE tenants (id BIGINT PRIMARY KEY);
      CREATE TABLE usuarios (id BIGINT PRIMARY KEY);
      CREATE TABLE usuario_tenants (tenant_id BIGINT,usuario_id BIGINT,ativo INTEGER);
      CREATE TABLE email_config (
        id BIGINT PRIMARY KEY,tenant_id BIGINT NOT NULL UNIQUE,created_by_user_id BIGINT,
        provider TEXT NOT NULL DEFAULT 'custom',smtp_host TEXT NOT NULL,smtp_port INTEGER NOT NULL DEFAULT 587,
        smtp_user TEXT NOT NULL,smtp_pass_encrypted TEXT NOT NULL,from_name TEXT NOT NULL,from_email TEXT NOT NULL,
        imap_host TEXT DEFAULT '',imap_port INTEGER DEFAULT 993,imap_user TEXT DEFAULT '',
        imap_pass_encrypted TEXT DEFAULT '',imap_tls INTEGER DEFAULT 1,is_active INTEGER DEFAULT 1,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE received_emails (id BIGINT PRIMARY KEY,tenant_id BIGINT,imap_uid BIGINT,received_at TIMESTAMPTZ);
      CREATE UNIQUE INDEX idx_received_emails_uid ON received_emails (tenant_id,imap_uid);
      CREATE TABLE email_templates (
        id BIGINT PRIMARY KEY,tenant_id BIGINT,created_by_user_id BIGINT,name TEXT,UNIQUE(tenant_id,name)
      );
      CREATE UNIQUE INDEX idx_email_templates_tenant_name ON email_templates (tenant_id,name);
      CREATE TABLE email_history (id BIGINT PRIMARY KEY,tenant_id BIGINT,sender_user_id BIGINT);
      INSERT INTO tenants (id) VALUES (1);
      INSERT INTO usuarios (id) VALUES (101),(102);
      INSERT INTO usuario_tenants (tenant_id,usuario_id,ativo) VALUES (1,101,1),(1,102,1);
      INSERT INTO email_config (id,tenant_id,created_by_user_id,smtp_host,smtp_user,smtp_pass_encrypted,from_name,from_email,imap_host,imap_user,imap_pass_encrypted)
        VALUES (1,1,101,'smtp.example.invalid','a@example.invalid','fixture-a-smtp','User A','a@example.invalid','imap.example.invalid','a@example.invalid','fixture-a-imap');
      INSERT INTO received_emails (id,tenant_id,imap_uid,received_at) VALUES (1,1,100,NOW());
    `);
    // The legacy UPDATE changed credentials without recording the configurator:
    // B replaces A's mailbox, while created_by_user_id still points to A.
    await client.query(`UPDATE email_config SET smtp_user='b@example.invalid',smtp_pass_encrypted='fixture-b-smtp',
      from_name='User B',from_email='b@example.invalid',imap_user='b@example.invalid',imap_pass_encrypted='fixture-b-imap',updated_at=NOW()
      WHERE tenant_id=1`);
    const before = (await client.query('SELECT * FROM email_config')).rows;
    assert.equal(Number(before[0].created_by_user_id), 101);
    assert.equal(before[0].smtp_user, 'b@example.invalid');
    await require('../scripts/migrations/000052_email_pessoal').up({
      run: sql => client.query(sql)
    });
    // Inspect every fixture account, regardless of the caller's RLS context.
    // This changes only the disposable schema, never public.email_accounts.
    await client.query('ALTER TABLE email_accounts DISABLE ROW LEVEL SECURITY');
    assert.deepEqual((await client.query('SELECT owner_user_id,smtp_user FROM email_accounts')).rows, [],
      'the migration must not assign B\'s current mailbox to creator A or any unconfirmed owner');
    assert.deepEqual((await client.query('SELECT * FROM email_config')).rows, before,
      'the complete legacy configuration and credentials must remain intact');
    assert.equal((await client.query('SELECT owner_user_id FROM received_emails WHERE id=1')).rows[0].owner_user_id, null,
      'legacy received mail must remain unassigned');
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT personal_email_migration_fixture');
    await client.query('RELEASE SAVEPOINT personal_email_migration_fixture');
  }
  assert.equal((await client.query('SELECT to_regnamespace($1) AS schema', [schema])).rows[0].schema, null,
    'the migration fixture schema must be removed before testing application data');
};
const main = async () => {
  const client = await original.pool.connect();
  let server, privateFile;
  try {
    await client.query('BEGIN');
    await verifyLegacyMigrationOwnership(client);
    const {
      currentSheetsCte,
      currentSheetsParams
    } = require('../services/currentInspectionSheets');
    const fixture = `fixture_sheets AS (SELECT * FROM (VALUES
      (1::bigint,NULL::bigint,NULL::text,0,7,8),(2,1,NULL,1,7,8),(3,2,NULL,2,7,8),
      (4,NULL,'FIQ-1',0,7,8),(5,4,'FIQ-1',1,7,8),(6,NULL,NULL,0,7,9)
    ) AS f(id,folha_origem_id,fiq_numero,revisao,tenant_id,projeto_id)), `;
    const currentSql = currentSheetsCte.replaceAll('folhas_verificacao', 'fixture_sheets').replace('WITH RECURSIVE ', 'WITH RECURSIVE ' + fixture) + ' SELECT id FROM atuais ORDER BY id';
    const revisions = (await client.query(original.translateQuery(currentSql), currentSheetsParams(7, 8))).rows;
    assert.deepEqual(revisions.map(row => Number(row.id)), [3, 5], 'revision chains and FIQs each count once and stay in the project');
    const users = (await client.query(`SELECT ut.tenant_id,t.grupo_id,ARRAY_AGG(u.id ORDER BY u.id) AS users
      FROM usuario_tenants ut JOIN usuarios u ON u.id=ut.usuario_id JOIN tenants t ON t.id=ut.tenant_id
      WHERE ut.ativo=1 AND u.ativo=1 GROUP BY ut.tenant_id,t.grupo_id HAVING COUNT(*)>=2 ORDER BY ut.tenant_id LIMIT 1`)).rows[0];
    assert.ok(users, 'Two active users in one tenant are required.');
    const tenant = Number(users.tenant_id),
      group = Number(users.grupo_id),
      a = Number(users.users[0]),
      b = Number(users.users[1]);
    const {
      encrypt
    } = require('../services/emailService');
    // Reload the service after installing the transaction-bound database adapter.
    delete require.cache[require.resolve('../services/emailService')];
    delete require.cache[require.resolve('../services/personalEmailService')];
    const accounts = [];
    for (const user of [a, b]) {
      const row = (await client.query(`INSERT INTO email_accounts (tenant_id,owner_user_id,smtp_host,smtp_user,smtp_pass_encrypted,from_name,from_email,imap_host,imap_user)
        VALUES ($1,$2,'smtp.example.invalid',$3,$4,'Fixture',$3,'imap.example.invalid',$3)
        ON CONFLICT(tenant_id,owner_user_id) DO UPDATE SET smtp_host=EXCLUDED.smtp_host,smtp_user=EXCLUDED.smtp_user,
        smtp_pass_encrypted=EXCLUDED.smtp_pass_encrypted,from_email=EXCLUDED.from_email,imap_host=EXCLUDED.imap_host,imap_user=EXCLUDED.imap_user RETURNING id`, [tenant, user, `fixture-${user}@example.invalid`, encrypt('test-only-password')])).rows[0];
      accounts.push(Number(row.id));
    }
    const received = [],
      history = [],
      templates = [];
    await client.query(`INSERT INTO email_config (tenant_id,smtp_host,smtp_user,smtp_pass_encrypted,from_name,from_email,created_by_user_id)
      VALUES ($1,'smtp.example.invalid','legacy@example.invalid',$2,'Legacy','legacy@example.invalid',$3)
      ON CONFLICT(tenant_id) DO UPDATE SET smtp_host=EXCLUDED.smtp_host,smtp_user=EXCLUDED.smtp_user,smtp_pass_encrypted=EXCLUDED.smtp_pass_encrypted,from_email=EXCLUDED.from_email`, [tenant, encrypt('legacy-test-only'), a]);
    for (let index = 0; index < 2; index++) {
      const user = [a, b][index];
      received.push(Number((await client.query(`INSERT INTO received_emails (tenant_id,owner_user_id,email_account_id,imap_uid,subject,is_read,importante) VALUES ($1,$2,$3,900001,'Private fixture',0,1) RETURNING id`, [tenant, user, accounts[index]])).rows[0].id));
      history.push(Number((await client.query(`INSERT INTO email_history (tenant_id,sender_user_id,recipient_email,subject,status) VALUES ($1,$2,'receiver@example.invalid','Private fixture','ERRO') RETURNING id`, [tenant, user])).rows[0].id));
      templates.push(Number((await client.query(`INSERT INTO email_templates (tenant_id,created_by_user_id,name,subject,body_html) VALUES ($1,$2,$3,'Private','<p>Fixture</p>') RETURNING id`, [tenant, user, `fixture-${Date.now()}-${index}`])).rows[0].id));
    }
    const legacy = Number((await client.query(`INSERT INTO received_emails (tenant_id,subject) VALUES ($1,'Unassigned legacy fixture') RETURNING id`, [tenant])).rows[0].id);
    const relative = `email-images/${tenant}/${a}/private-test-${Date.now()}.txt`;
    privateFile = path.resolve(__dirname, '../uploads', relative);
    fs.mkdirSync(path.dirname(privateFile), {
      recursive: true
    });
    fs.writeFileSync(privateFile, 'private-fixture');
    await client.query('INSERT INTO email_private_files (tenant_id,owner_user_id,stored_path) VALUES ($1,$2,$3)', [tenant, a, relative]);
    const synchronizeContext = async () => {
      const context = original.getRequestContext();
      for (const [key, value] of [['app.user_id', context.userId], ['app.tenant_id', context.tenantId], ['app.group_id', context.groupId], ['app.role', context.role]]) await client.query('SELECT set_config($1,$2,true)', [key, value == null ? '' : String(value)]);
    };
    let queued = Promise.resolve();
    const serialized = operation => {
      const result = queued.then(operation);
      queued = result.catch(() => {});
      return result;
    };
    const allQuery = (sql, params = []) => serialized(async () => {
      await synchronizeContext();
      return (await client.query(original.translateQuery(sql), params)).rows;
    });
    const getQuery = async (sql, params) => (await allQuery(sql, params))[0] || null;
    const runQuery = (sql, params = []) => serialized(async () => {
      await synchronizeContext();
      return original.execWithClient(client, sql, params);
    });
    const callbackDb = {
      get(sql, params, callback) {
        getQuery(sql, params).then(value => callback(null, value), callback);
      },
      all(sql, params, callback) {
        allQuery(sql, params).then(value => callback(null, value), callback);
      },
      run(sql, params, callback) {
        runQuery(sql, params).then(value => callback.call(value, null), callback);
      }
    };
    require.cache[require.resolve('../config/database')].exports = {
      ...original,
      getQuery,
      allQuery,
      runQuery,
      db: callbackDb
    };
    const auth = (req, res, next) => {
      const user = Number(req.headers['x-test-user']);
      if (![a, b].includes(user)) return res.sendStatus(401);
      req.tenantId = Number(req.headers['x-test-tenant'] || tenant);
      req.usuario = {
        id: user,
        perfil: 'ADM'
      };
      original.runWithRequestContext({
        userId: user,
        tenantId: req.tenantId,
        groupId: group,
        role: 'ADM'
      }, () => next());
    };
    require.cache[require.resolve('../middleware/auth')] = {
      id: require.resolve('../middleware/auth'),
      filename: require.resolve('../middleware/auth'),
      loaded: true,
      exports: {
        auth
      }
    };
    let lastTransport;
    const nodemailer = require('nodemailer');
    nodemailer.createTransport = config => {
      lastTransport = config;
      return {
        verify: async () => true,
        sendMail: async () => ({
          messageId: 'simulated'
        })
      };
    };
    let validity = '11';
    class FakeImap {
      constructor() {
        this.mailbox = {
          uidValidity: validity,
          uidNext: 2
        };
      }
      async connect() {}
      async getMailboxLock() {
        return {
          release() {}
        };
      }
      async logout() {}
      async *fetch() {
        yield {
          uid: 1,
          envelope: {
            from: [{
              address: 'sender@example.invalid'
            }],
            to: []
          },
          source: Buffer.from('From: sender@example.invalid\r\nSubject: IMAP fixture\r\n\r\nTest')
        };
      }
    }
    require('imapflow').ImapFlow = FakeImap;
    const app = express();
    app.use(express.json());
    app.use('/api/email', require('../routes/emailPersonal'));
    app.use('/api/uploads', require('../routes/uploads'));
    server = await new Promise(resolve => {
      const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    const request = async (user, route, method = 'GET', body, otherTenant) => {
      const response = await fetch(base + route, {
        method,
        headers: {
          'x-test-user': String(user),
          ...(otherTenant ? {
            'x-test-tenant': String(otherTenant)
          } : {}),
          ...(body ? {
            'content-type': 'application/json'
          } : {})
        },
        ...(body ? {
          body: JSON.stringify(body)
        } : {})
      });
      const text = await response.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
      return {
        status: response.status,
        data
      };
    };
    // The application role is deliberately non-superuser: RLS must enforce the
    // same ownership even if an endpoint accidentally omits its owner filter.
    await client.query('SET LOCAL ROLE gestao_app');
    for (const [user, index] of [[a, 0], [b, 1]]) {
      const other = index ? 0 : 1;
      const config = await request(user, '/api/email/config');
      assert.equal(config.status, 200);
      assert.equal(config.data.data.smtp_user, `fixture-${user}@example.invalid`);
      assert.ok(!('smtp_pass_encrypted' in config.data.data));
      const inbox = await request(user, '/api/email/received');
      assert.equal(inbox.status, 200);
      assert.ok(inbox.data.data.some(row => Number(row.id) === received[index]));
      assert.ok(!inbox.data.data.some(row => [legacy, received[other]].includes(Number(row.id))));
      assert.equal((await request(user, `/api/email/history/${history[other]}`)).status, 404);
      assert.equal((await request(user, `/api/email/templates/${templates[other]}`)).status, 404);
      assert.equal((await request(user, `/api/email/received/${received[other]}/read`, 'PATCH', {
        is_read: 1
      })).status, 404);
      assert.equal((await request(user, `/api/email/received/${received[other]}`, 'DELETE')).status, 404);
      assert.equal((await request(user, `/api/email/history/${history[other]}/favorito`, 'PATCH', {})).status, 404);
      const summary = await request(user, '/api/email/summary');
      assert.equal(summary.status, 200);
      assert.ok(summary.data.unread >= 1);
      const raw = await original.runWithRequestContext({
        userId: user,
        tenantId: tenant,
        groupId: group,
        role: 'ADM'
      }, () => allQuery('SELECT id FROM received_emails WHERE id IN (?,?)', [...received]));
      assert.deepEqual(raw.map(row => Number(row.id)), [received[index]]);
      const legacyConfig = await original.runWithRequestContext({
        userId: user,
        tenantId: tenant,
        groupId: group,
        role: 'ADM'
      }, () => allQuery('SELECT id FROM email_config WHERE tenant_id=?', [tenant]));
      assert.deepEqual(legacyConfig, []);
    }
    assert.equal((await request(a, `/api/uploads/${relative}`)).status, 200);
    assert.equal((await request(b, `/api/uploads/${relative}`)).status, 404);
    assert.equal((await request(a, `/api/email/history/${history[0]}`, 'GET', undefined, 999999)).status, 404);
    const save = await request(a, '/api/email/config', 'POST', {
      provider: 'custom',
      smtp_host: 'smtp.example.invalid',
      smtp_port: 587,
      smtp_user: `fixture-${a}@example.invalid`,
      from_name: 'Changed personal name',
      from_email: `fixture-${a}@example.invalid`,
      imap_host: 'imap.example.invalid',
      imap_user: `fixture-${a}@example.invalid`
    });
    assert.equal(save.status, 200);
    assert.equal((await request(b, '/api/email/config')).data.data.from_name, 'Fixture', 'saving one account cannot alter another');
    const sent = await request(a, '/api/email/send', 'POST', {
      to_email: 'receiver@example.invalid',
      subject: 'Simulated',
      html_body: '<p>Test</p>'
    });
    assert.equal(sent.status, 200);
    assert.equal(lastTransport.auth.user, `fixture-${a}@example.invalid`);
    const system = await original.runWithRequestContext({
      userId: a,
      tenantId: tenant,
      groupId: group,
      role: 'ADM'
    }, () => require('../services/emailService').sendEmail(tenant, null, 'receiver@example.invalid', 'System fixture', '<p>Test</p>', null, {
      includeSignature: false
    }));
    assert.equal(system.success, true);
    assert.equal(lastTransport.auth.user, 'legacy@example.invalid', 'existing internal transport stays separate from personal accounts');
    for (const user of [a, b]) assert.equal((await request(user, '/api/email/imap/sync', 'POST', {})).status, 200);
    const before = await request(a, '/api/email/received');
    validity = '12';
    assert.equal((await request(a, '/api/email/imap/sync', 'POST', {})).status, 200);
    const after = await request(a, '/api/email/received');
    assert.equal(after.data.data.length, before.data.data.length + 1, 'UIDVALIDITY change preserves the old generation');
    assert.ok(after.data.data.some(row => Number(row.id) === received[0]));
    console.log(JSON.stringify({
      ok: true,
      suite: 'personalEmailDatabase',
      checks: 'migration ownership regression, ownership, same-role users, tenant isolation, files, settings, templates, SMTP, IMAP, legacy preservation, RLS'
    }));
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await client.query('ROLLBACK').catch(() => {});
    client.release();
    if (privateFile && fs.existsSync(privateFile)) fs.unlinkSync(privateFile);
    await original.pool.end();
  }
};
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
