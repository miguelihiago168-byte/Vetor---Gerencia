const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  ImapFlow
} = require('imapflow');
const {
  simpleParser
} = require('mailparser');
const {
  auth
} = require('../middleware/auth');
const email = require('../services/emailService');
const personal = require('../services/personalEmailService');
const {
  getQuery,
  allQuery,
  runQuery
} = personal;
const {
  ensureSchemaReady,
  sendSchemaOutdated
} = require('../utils/schemaGuard');
const router = express.Router();
router.use(auth);
router.use(async (req, res, next) => {
  try {
    await ensureSchemaReady({
      getQuery,
      allQuery
    }, {
      tables: ['email_accounts', 'email_private_files'],
      columns: {
        received_emails: ['owner_user_id', 'email_account_id', 'mailbox_key', 'imap_uidvalidity']
      }
    });
    next();
  } catch (error) {
    if (!sendSchemaOutdated(res, error, 'Execute a migration 000052_email_pessoal.')) res.status(503).json({
      error: 'Módulo de e-mail temporariamente indisponível.'
    });
  }
});
const who = req => personal.scope(req.tenantId, req.usuario.id);
const problem = (status, message) => Object.assign(new Error(message), {
  status
});
const handle = fn => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (!error.status) console.error('[email pessoal]', error.code || error.message);
    res.status(error.status || 500).json({
      error: error.status ? error.message : 'Não foi possível concluir a operação de e-mail.'
    });
  }
};
const cleanHost = value => String(value || '').trim().replace(/^(?:imaps?|https?):\/\//i, '').replace(/\/.*$/, '');
const defaultHost = provider => /gmail|google/i.test(provider || '') ? 'imap.gmail.com' : /microsoft|outlook|office365/i.test(provider || '') ? 'outlook.office365.com' : '';
const address = value => typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const owned = async (req, table, id) => {
  const column = table === 'received_emails' ? 'owner_user_id' : table === 'email_history' ? 'sender_user_id' : 'created_by_user_id';
  if (!/^\d+$/.test(String(id))) throw problem(404, 'E-mail não encontrado.');
  const row = await getQuery(`SELECT * FROM ${table} WHERE id=? AND tenant_id=? AND ${column}=?`, [id, ...who(req)]);
  if (!row) throw problem(404, 'E-mail não encontrado.');
  return row;
};
router.get('/config', handle(async (req, res) => res.json({
  data: personal.safeAccount(await personal.getAccount(...who(req)))
})));
router.post('/config', handle(async (req, res) => {
  const b = req.body || {},
    [tenant, user] = who(req),
    existing = await personal.getAccount(tenant, user);
  if (!String(b.provider || '').trim() || !cleanHost(b.smtp_host) || !String(b.smtp_user || '').trim() || !String(b.from_name || '').trim() || !address(b.from_email) || !Number.isInteger(Number(b.smtp_port)) || Number(b.smtp_port) < 1 || Number(b.smtp_port) > 65535) throw problem(400, 'Preencha os dados SMTP e um remetente válido.');
  if (b.imap_port != null && (!Number.isInteger(Number(b.imap_port)) || Number(b.imap_port) < 1 || Number(b.imap_port) > 65535)) throw problem(400, 'Porta IMAP inválida.');
  const changed = existing && (existing.smtp_user !== String(b.smtp_user).trim() || existing.smtp_host !== cleanHost(b.smtp_host));
  const smtpPass = String(b.smtp_pass || '').trim() ? email.encrypt(b.smtp_pass) : changed ? null : existing?.smtp_pass_encrypted;
  if (!smtpPass) throw problem(400, 'Informe a senha SMTP da sua caixa.');
  const imapUser = String(b.imap_user || b.smtp_user).trim(),
    imapHost = cleanHost(b.imap_host) || defaultHost(b.provider);
  const imapChanged = existing && (existing.imap_user !== imapUser || existing.imap_host !== imapHost);
  const imapPass = String(b.imap_pass || '').trim() ? email.encrypt(b.imap_pass) : imapChanged ? '' : existing?.imap_pass_encrypted || '';
  const params = [tenant, user, String(b.provider).trim(), cleanHost(b.smtp_host), Number(b.smtp_port), String(b.smtp_user).trim(), smtpPass, String(b.from_name).trim(), b.from_email.trim(), imapHost, Number(b.imap_port) || 993, imapUser, imapPass, b.imap_tls === false || Number(b.imap_tls) === 0 ? 0 : 1];
  await runQuery(`INSERT INTO email_accounts (tenant_id,owner_user_id,provider,smtp_host,smtp_port,smtp_user,smtp_pass_encrypted,from_name,from_email,imap_host,imap_port,imap_user,imap_pass_encrypted,imap_tls)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (tenant_id,owner_user_id) DO UPDATE SET
    provider=EXCLUDED.provider,smtp_host=EXCLUDED.smtp_host,smtp_port=EXCLUDED.smtp_port,smtp_user=EXCLUDED.smtp_user,smtp_pass_encrypted=EXCLUDED.smtp_pass_encrypted,from_name=EXCLUDED.from_name,from_email=EXCLUDED.from_email,
    imap_host=EXCLUDED.imap_host,imap_port=EXCLUDED.imap_port,imap_user=EXCLUDED.imap_user,imap_pass_encrypted=EXCLUDED.imap_pass_encrypted,imap_tls=EXCLUDED.imap_tls,is_active=1,updated_at=NOW()`, params);
  res.json({
    success: true,
    message: 'Sua configuração de e-mail foi salva.',
    data: personal.safeAccount(await personal.getAccount(tenant, user))
  });
}));
router.post('/config/test', handle(async (req, res) => {
  const b = req.body || {},
    saved = await personal.getAccount(...who(req));
  if (!cleanHost(b.smtp_host) || !String(b.smtp_user || '').trim() || !Number.isInteger(Number(b.smtp_port)) || Number(b.smtp_port) < 1 || Number(b.smtp_port) > 65535) throw problem(400, 'Informe servidor, porta e usuário SMTP válidos.');
  const same = saved?.smtp_user === String(b.smtp_user).trim() && saved?.smtp_host === cleanHost(b.smtp_host);
  const password = String(b.smtp_pass || '').trim() ? b.smtp_pass : same && saved?.smtp_pass_encrypted ? email.decrypt(saved.smtp_pass_encrypted) : null;
  if (!password) throw problem(400, 'Informe a senha SMTP da sua caixa.');
  res.json(await email.validateSmtpConfig({
    smtp_host: cleanHost(b.smtp_host),
    smtp_port: Number(b.smtp_port),
    smtp_user: String(b.smtp_user).trim(),
    smtp_pass: password
  }));
}));
const uploadsRoot = path.resolve(__dirname, '../uploads');
const storage = kind => multer.diskStorage({
  destination(req, file, callback) {
    const directory = path.join(uploadsRoot, kind, String(req.tenantId), String(req.usuario.id));
    fs.mkdirSync(directory, {
      recursive: true
    });
    callback(null, directory);
  },
  filename(req, file, callback) {
    callback(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  }
});
const attachments = multer({
  storage: storage('email-attachments'),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5
  },
  fileFilter(req, file, callback) {
    callback(null, /\.(pdf|docx?|xlsx?|png|jpe?g)$/i.test(file.originalname));
  }
}).array('attachments', 5);
const images = multer({
  storage: storage('email-images'),
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1
  },
  fileFilter(req, file, callback) {
    callback(null, /^image\/(png|jpeg|gif|webp)$/.test(file.mimetype));
  }
}).single('image');
const upload = middleware => (req, res, next) => middleware(req, res, error => error ? res.status(400).json({
  error: 'Arquivo inválido ou maior que o limite permitido.'
}) : next());
const registerFiles = async (req, files) => {
  for (const file of files) await runQuery('INSERT INTO email_private_files (tenant_id,owner_user_id,stored_path) VALUES (?,?,?)', [...who(req), path.relative(uploadsRoot, file.path).replace(/\\/g, '/')]);
};
router.post('/upload-image', upload(images), handle(async (req, res) => {
  if (!req.file) throw problem(400, 'Selecione uma imagem PNG, JPEG, GIF ou WebP.');
  await registerFiles(req, [req.file]);
  res.status(201).json({
    data: {
      url: `data:${req.file.mimetype};base64,${fs.readFileSync(req.file.path).toString('base64')}`,
      stored_path: path.relative(uploadsRoot, req.file.path).replace(/\\/g, '/'),
      filename: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype
    }
  });
}));
router.post('/send', upload(attachments), handle(async (req, res) => {
  const b = req.body || {};
  if (!address(b.to_email) || !String(b.subject || '').trim() || !String(b.html_body || '').trim()) throw problem(400, 'Informe destinatário, assunto e mensagem.');
  await registerFiles(req, req.files || []);
  if (b.template_name) {
    const template = await email.getTemplate(req.tenantId, b.template_name, req.usuario.id);
    if (!template) throw problem(404, 'Modelo pessoal não encontrado.');
  }
  const result = await email.sendEmail(...who(req), b.to_email, b.subject, b.html_body, b.template_name || null, {
    includeSignature: String(b.include_signature || '1') !== '0',
    attachments: (req.files || []).map(file => ({
      filename: file.originalname,
      path: file.path,
      contentType: file.mimetype
    }))
  });
  res.status(result.success ? 200 : 500).json(result);
}));
router.get('/summary', handle(async (req, res) => res.json(await personal.getSummary(...who(req), req.query))));
router.get('/history', handle(async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 50)),
    offset = Math.max(0, Number(req.query.offset) || 0);
  if (!Number.isInteger(limit) || !Number.isInteger(offset)) throw problem(400, 'Paginação inválida.');
  const filter = req.query.status ? ' AND status=?' : '',
    params = [...who(req), ...(req.query.status ? [String(req.query.status).toUpperCase()] : [])];
  const [data, total] = await Promise.all([allQuery(`SELECT * FROM email_history WHERE tenant_id=? AND sender_user_id=?${filter} ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]), getQuery(`SELECT COUNT(*)::int AS total FROM email_history WHERE tenant_id=? AND sender_user_id=?${filter}`, params)]);
  res.json({
    data,
    total: Number(total?.total || 0),
    limit,
    offset
  });
}));
router.get('/history/:id', handle(async (req, res) => res.json({
  data: await owned(req, 'email_history', req.params.id)
})));
router.get('/received', handle(async (req, res) => {
  const data = await allQuery('SELECT * FROM received_emails WHERE tenant_id=? AND owner_user_id=? ORDER BY received_at DESC,id DESC LIMIT 200', who(req));
  res.json({
    data
  });
}));
for (const [resource, table, owner] of [['history', 'email_history', 'sender_user_id'], ['received', 'received_emails', 'owner_user_id']]) {
  for (const flag of resource === 'received' ? ['favorito', 'importante', 'read'] : ['favorito']) router.patch(`/${resource}/:id/${flag}`, handle(async (req, res) => {
    const row = await owned(req, table, req.params.id),
      column = flag === 'read' ? 'is_read' : flag,
      value = flag === 'read' ? req.body.is_read ? 1 : 0 : row[column] ? 0 : 1;
    await runQuery(`UPDATE ${table} SET ${column}=? WHERE id=? AND tenant_id=? AND ${owner}=?`, [value, row.id, ...who(req)]);
    res.json({
      success: true,
      [column]: value
    });
  }));
  router.delete(`/${resource}/:id`, handle(async (req, res) => {
    const row = await owned(req, table, req.params.id);
    if (row.excluido) await runQuery(`DELETE FROM ${table} WHERE id=? AND tenant_id=? AND ${owner}=?`, [row.id, ...who(req)]);else await runQuery(`UPDATE ${table} SET excluido=1 WHERE id=? AND tenant_id=? AND ${owner}=?`, [row.id, ...who(req)]);
    res.json({
      success: true
    });
  }));
}
router.get('/templates', handle(async (req, res) => res.json({
  data: await allQuery('SELECT id,name,subject,description,created_at,updated_at FROM email_templates WHERE tenant_id=? AND created_by_user_id=? ORDER BY name', who(req))
})));
router.get('/templates/:id', handle(async (req, res) => res.json({
  data: await owned(req, 'email_templates', req.params.id)
})));
router.post('/templates', handle(async (req, res) => {
  const b = req.body || {};
  if (!String(b.name || '').trim() || !String(b.subject || '').trim() || !String(b.body_html || '').trim()) throw problem(400, 'Informe nome, assunto e conteúdo do modelo.');
  const result = await email.saveTemplate(req.tenantId, b.name.trim(), b.subject, b.body_html, b.description || '', req.usuario.id);
  res.json({
    message: 'Modelo pessoal salvo.',
    data: result
  });
}));
router.delete('/templates/:id', handle(async (req, res) => {
  const row = await owned(req, 'email_templates', req.params.id);
  await runQuery('DELETE FROM email_templates WHERE id=? AND tenant_id=? AND created_by_user_id=?', [row.id, ...who(req)]);
  res.json({
    success: true
  });
}));
router.get('/signature', handle(async (req, res) => {
  const row = await getQuery('SELECT email_signature_html,email_signature_auto FROM usuarios WHERE id=?', [req.usuario.id]);
  res.json({
    data: {
      email_signature_html: row?.email_signature_html || '',
      email_signature_auto: row?.email_signature_auto === 0 ? 0 : 1
    }
  });
}));
router.put('/signature', handle(async (req, res) => {
  const html = String(req.body.email_signature_html || '');
  if (html.length > 100000) throw problem(400, 'Assinatura muito extensa.');
  await runQuery('UPDATE usuarios SET email_signature_html=?,email_signature_auto=? WHERE id=?', [html, Number(req.body.email_signature_auto) === 0 ? 0 : 1, req.usuario.id]);
  res.json({
    success: true
  });
}));
const syncing = new Set();
router.post('/imap/sync', handle(async (req, res) => {
  const [tenant, user] = who(req),
    key = `${tenant}:${user}`;
  if (syncing.has(key)) throw problem(409, 'Sua caixa já está sendo sincronizada.');
  const account = await personal.getAccount(tenant, user);
  if (!account) throw problem(400, 'Configure sua caixa pessoal antes de sincronizar.');
  const host = cleanHost(account.imap_host) || defaultHost(account.provider),
    login = account.imap_user || account.smtp_user;
  if (!host || !login) throw problem(400, 'Preencha os dados IMAP da sua caixa.');
  const client = new ImapFlow({
    host,
    port: account.imap_port || 993,
    secure: account.imap_tls !== 0,
    auth: {
      user: login,
      pass: email.decrypt(account.imap_pass_encrypted || account.smtp_pass_encrypted)
    },
    authTimeout: 20000,
    socketTimeout: 30000,
    logger: false
  });
  syncing.add(key);
  let lock;
  try {
    await client.connect();
    lock = await client.getMailboxLock('INBOX');
    const mailboxKey = crypto.createHash('sha256').update(JSON.stringify([host, login, 'INBOX'])).digest('hex'),
      validity = String(client.mailbox?.uidValidity || '0');
    const scope = [tenant, user, account.id, mailboxKey, validity];
    const last = await getQuery('SELECT MAX(imap_uid) AS uid FROM received_emails WHERE tenant_id=? AND owner_user_id=? AND email_account_id=? AND mailbox_key=? AND imap_uidvalidity=?', scope);
    const start = Number(last?.uid || 0) + 1,
      first = Math.max(1, Number(client.mailbox?.uidNext || 1) - 200),
      range = `${last?.uid ? start : first}:*`;
    let scanned = 0,
      synced = 0;
    if (Number(client.mailbox?.uidNext || 1) > 1) for await (const message of client.fetch({
      uid: range
    }, {
      uid: true,
      envelope: true,
      source: true
    }, {
      uid: true
    })) {
      if (message.uid < start || !message.source) continue;
      scanned++;
      const parsed = await simpleParser(message.source),
        from = message.envelope?.from?.[0] || {},
        subject = parsed.subject || '(sem assunto)',
        text = parsed.text || '';
      const important = /urgente|prazo|segurança|alerta|vencimento/i.test(`${subject} ${text.slice(0, 6000)}`) ? 1 : 0;
      const result = await runQuery(`INSERT INTO received_emails (tenant_id,owner_user_id,email_account_id,mailbox_key,imap_uidvalidity,imap_uid,from_email,from_name,to_email,subject,body_html,body_text,received_at,importante,importante_auto)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`, [...scope, message.uid, from.address || '', from.name || '', (message.envelope?.to || []).map(item => item.address).join(', '), subject, parsed.html || '', text, (parsed.date || new Date()).toISOString(), important, important]);
      synced += result.changes;
    }
    await runQuery('UPDATE email_accounts SET last_sync_at=NOW(),last_sync_error=NULL WHERE tenant_id=? AND owner_user_id=?', [tenant, user]);
    res.json({
      success: true,
      scanned,
      synced,
      resetPerformed: false
    });
  } catch (error) {
    await runQuery('UPDATE email_accounts SET last_sync_error=? WHERE tenant_id=? AND owner_user_id=?', ['Não foi possível sincronizar. Confira sua configuração IMAP.', tenant, user]);
    throw problem(502, 'Não foi possível sincronizar sua caixa. Confira a configuração IMAP.');
  } finally {
    lock?.release();
    await client.logout().catch(() => {});
    syncing.delete(key);
  }
}));
module.exports = router;
