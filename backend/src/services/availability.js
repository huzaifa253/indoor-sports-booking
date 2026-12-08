const db = require('../config/db');
const { getSettings } = require('./pricing');
const { toMinutes, addMinutes, slotsFor } = require('../utils/time');
const { httpError } = require('../utils/http');

function validateDateTime(date, startTime, duration) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || !/^\d{2}:\d{2}(:\d{2})?$/.test(String(startTime))) {
    throw httpError(400, 'Provide a valid date and start time.');
  }
  const [year, month, day] = date.split('-').map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw httpError(400, 'Invalid booking date.');
  }
  const start = toMinutes(startTime);
  if (start % 30 !== 0 || !Number.isInteger(duration) || duration < 30 || duration % 30 !== 0) {
    throw httpError(400, 'Start time and duration must use 30-minute increments.');
  }
  const requested = new Date(`${date}T${String(startTime).slice(0,5)}:00+05:00`);
  if (requested.getTime() < Date.now() - 30000) throw httpError(400, 'Past time slots cannot be booked.');
  if (start + duration > 1440) throw httpError(400, 'Bookings cannot cross midnight. Please split the booking into separate dates.');
  return true;
}
async function assertFacilityHours(date, startTime, duration, connection = db) {
  const settings = await getSettings(connection);
  const open = toMinutes(settings.facility_open || '08:00');
  const close = toMinutes(settings.facility_close || '00:00');
  const start = toMinutes(startTime);
  const end = start + duration;
  const within = close <= open ? start >= open && end <= 1440 + close : start >= open && end <= close;
  if (!within) throw httpError(400, 'The selected time is outside facility operating hours.');
}
async function checkAvailable(courtId, date, startTime, duration, connection = db, excludeBookingId = null) {
  const slots = slotsFor(startTime, duration);
  const [rows] = await connection.query(
    `SELECT slot_start FROM booking_slots WHERE court_id=? AND booking_date=? AND slot_start IN (${slots.map(() => '?').join(',')}) ${excludeBookingId ? 'AND booking_id<>?' : ''}`,
    [courtId, date, ...slots, ...(excludeBookingId ? [excludeBookingId] : [])]);
  return { available: rows.length === 0, unavailableSlots: rows.map(row => row.slot_start) };
}
module.exports = { addMinutes, slotsFor, validateDateTime, assertFacilityHours, checkAvailable };
