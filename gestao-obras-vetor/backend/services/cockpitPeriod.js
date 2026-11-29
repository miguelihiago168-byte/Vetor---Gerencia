const TIME_ZONE = process.env.APP_TIME_ZONE || 'America/Sao_Paulo';
const dayKey = (value = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(value);
  const fields = Object.fromEntries(parts.map(({
    type,
    value: part
  }) => [type, part]));
  return `${fields.year}-${fields.month}-${fields.day}`;
};
const shiftDay = (key, days) => {
  const value = new Date(`${key}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};
const validDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
const cockpitPeriod = (query = {}, now = new Date()) => {
  const to = query.fim === undefined ? dayKey(now) : query.fim;
  const from = query.inicio === undefined ? shiftDay(dayKey(now), -6) : query.inicio;
  const days = (Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000 + 1;
  if (!validDay(from) || !validDay(to) || days < 1 || days > 366 || query.inicio === undefined !== (query.fim === undefined)) {
    throw Object.assign(new Error('Informe início e fim válidos, em um período de até 366 dias.'), {
      status: 400
    });
  }
  return {
    from,
    to,
    days
  };
};
module.exports = {
  cockpitPeriod,
  dayKey,
  shiftDay,
  TIME_ZONE
};
