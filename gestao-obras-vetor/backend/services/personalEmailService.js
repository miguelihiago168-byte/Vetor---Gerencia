const {
  getQuery,
  allQuery,
  runQuery
} = require('../config/database');
const {
  cockpitPeriod,
  TIME_ZONE
} = require('./cockpitPeriod');
const scope = (tenantId, userId) => {
  if (!Number.isSafeInteger(Number(tenantId)) || Number(tenantId) < 1 || !Number.isSafeInteger(Number(userId)) || Number(userId) < 1) throw new Error('Caixa pessoal requer empresa e usuário autenticados.');
  return [Number(tenantId), Number(userId)];
};
const getAccount = (tenantId, userId) => getQuery('SELECT * FROM email_accounts WHERE tenant_id=? AND owner_user_id=? AND is_active=1', scope(tenantId, userId));
const safeAccount = account => {
  if (!account) return null;
  const {
    smtp_pass_encrypted,
    imap_pass_encrypted,
    ...safe
  } = account;
  return {
    ...safe,
    has_smtp_password: Boolean(smtp_pass_encrypted),
    has_imap_password: Boolean(imap_pass_encrypted)
  };
};
const getSummary = async (tenantId, userId, query) => {
  const params = scope(tenantId, userId),
    period = cockpitPeriod(query);
  const [account, received, sent] = await Promise.all([getAccount(...params), getQuery(`SELECT COUNT(*) FILTER (WHERE COALESCE(is_read,0)=0)::int AS unread,
      COUNT(*) FILTER (WHERE COALESCE(is_read,0)=0 AND COALESCE(importante,0)=1)::int AS important_unread
      FROM received_emails WHERE tenant_id=? AND owner_user_id=? AND COALESCE(excluido,0)=0`, params), getQuery(`SELECT COUNT(*) FILTER (WHERE status='ERRO')::int AS failed,COUNT(*) FILTER (WHERE status='ENVIADO')::int AS sent
      FROM email_history WHERE tenant_id=? AND sender_user_id=? AND COALESCE(excluido,0)=0
      AND (created_at AT TIME ZONE ?)::date BETWEEN ?::date AND ?::date`, [...params, TIME_ZONE, period.from, period.to])]);
  return {
    configured: Boolean(account),
    unread: Number(received?.unread || 0),
    important_unread: Number(received?.important_unread || 0),
    failed: Number(sent?.failed || 0),
    sent: Number(sent?.sent || 0),
    last_sync_at: account?.last_sync_at || null,
    last_sync_error: account?.last_sync_error || null,
    period
  };
};
module.exports = {
  scope,
  getAccount,
  safeAccount,
  getSummary,
  getQuery,
  allQuery,
  runQuery
};
