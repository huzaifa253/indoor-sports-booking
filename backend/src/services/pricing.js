const db = require('../config/db');
const { httpError } = require('../utils/http');
const { toMinutes, isInPeriod } = require('../utils/time');
async function getSettings(connection = db) {
  const [rows] = await connection.query('SELECT setting_key, setting_value FROM facility_settings');
  return Object.fromEntries(rows.map(row => [row.setting_key, row.setting_value]));
}
async function quote(courtId, date, startTime, durationMinutes, connection = db) {
  if (!Number.isInteger(durationMinutes) || durationMinutes < 30 || durationMinutes % 30 !== 0) {
    throw httpError(400, 'Duration must be a multiple of 30 minutes.');
  }
  const [[court]] = await connection.query(
    `SELECT c.id,c.name,c.is_active,p.daytime_rate,p.lights_rate
     FROM courts c JOIN pricing_rules p ON p.court_id=c.id WHERE c.id=?`, [courtId]);
  if (!court || !court.is_active) throw httpError(404, 'This court is unavailable.');
  const settings = await getSettings(connection);
  const daytimeStart = toMinutes(settings.daytime_start || settings.facility_open || '08:00');
  const lightsStart = toMinutes(settings.lights_start || '18:00');
  const lightsEnd = toMinutes(settings.lights_end || '00:00');
  const start = toMinutes(startTime);
  const parts = [];
  let total = 0;
  for (let offset = 0; offset < durationMinutes; offset += 30) {
    const minute = (start + offset) % 1440;
    const lights = isInPeriod(minute, lightsStart, lightsEnd);
    const daytime = isInPeriod(minute, daytimeStart, lightsStart);
    if (!lights && !daytime) throw httpError(400, 'The selected time is outside configured pricing periods.');
    const rate = Number(daytime ? court.daytime_rate : court.lights_rate);
    total += rate;
    parts.push({ startMinute: minute, period: daytime ? 'daytime' : 'lights-on', rate });
  }
  const advancePercent = Number(settings.advance_percent ?? 10);
  const advance = Number((total * advancePercent / 100).toFixed(2));
  return { courtId: Number(courtId), courtName: court.name, total: Number(total.toFixed(2)),
    advance, balance: Number((total - advance).toFixed(2)), parts };
}
module.exports = { quote, getSettings, toMinutes, isInPeriod };
