const crypto = require('crypto');
const db = require('../config/db');
const { quote } = require('./pricing');
const { validateDateTime, assertFacilityHours, checkAvailable, slotsFor, addMinutes } = require('./availability');
const { httpError } = require('../utils/http');

function bookingCode() { return `ISA-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`; }
async function createBooking(input, actor, source = 'online') {
  const { courtId, bookingDate, startTime, durationMinutes, customerName, customerEmail, customerPhone, sportLabel, notes } = input;
  validateDateTime(bookingDate, startTime, Number(durationMinutes));
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await assertFacilityHours(bookingDate, startTime, Number(durationMinutes), connection);
    const availability = await checkAvailable(courtId, bookingDate, startTime, Number(durationMinutes), connection);
    if (!availability.available) throw httpError(409, 'This court has already been booked for one or more selected slots.');
    const pricing = await quote(courtId, bookingDate, startTime, Number(durationMinutes), connection);
    const [result] = await connection.query(
      `INSERT INTO bookings (booking_code,user_id,customer_name,customer_email,customer_phone,court_id,sport_label,booking_date,start_time,end_time,duration_minutes,total_amount,advance_amount,balance_amount,status,source,notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'Pending',?,?)`,
      [bookingCode(), actor?.id || null, customerName, customerEmail || null, customerPhone, courtId, sportLabel || pricing.courtName,
       bookingDate, startTime, addMinutes(startTime, Number(durationMinutes)), durationMinutes, pricing.total, pricing.advance, pricing.balance, source, notes || null]);
    const bookingId = result.insertId;
    for (const slot of slotsFor(startTime, Number(durationMinutes))) {
      await connection.query('INSERT INTO booking_slots (booking_id,court_id,booking_date,slot_start) VALUES (?,?,?,?)', [bookingId,courtId,bookingDate,slot]);
    }
    await connection.query('INSERT INTO payments (booking_id,payment_type,method,amount,status) VALUES (?,?,?,?,?)', [bookingId,'advance','sandbox',pricing.advance,'Pending']);
    await connection.query('INSERT INTO booking_status_history (booking_id,old_status,new_status,changed_by,note) VALUES (?,NULL,?,?,?)', [bookingId,'Pending',actor?.id || null,`Created via ${source}`]);
    await connection.commit();
    return getBookingById(bookingId, actor, true);
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') throw httpError(409, 'That slot was just booked by someone else. Please choose another time.');
    throw error;
  } finally { connection.release(); }
}
async function getBookingById(id, actor, bypassOwner = false) {
  const [rows] = await db.query(
    `SELECT b.*,c.name AS court_name FROM bookings b JOIN courts c ON c.id=b.court_id WHERE b.id=?`, [id]);
  const booking = rows[0];
  if (!booking) throw httpError(404, 'Booking not found.');
  if (!bypassOwner && actor?.role !== 'admin' && Number(booking.user_id) !== Number(actor?.id)) throw httpError(403, 'You cannot access this booking.');
  const [payments] = await db.query('SELECT * FROM payments WHERE booking_id=? ORDER BY created_at', [id]);
  return { ...booking, payments };
}
async function listBookings(actor) {
  const admin = actor.role === 'admin';
  const [rows] = await db.query(
    `SELECT b.*,c.name AS court_name,
      (SELECT COUNT(*) FROM payments p WHERE p.booking_id=b.id AND p.payment_type='advance' AND p.status='Pending') AS advance_pending,
      (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.booking_id=b.id AND p.payment_type='cash_balance' AND p.status='Paid') AS cash_collected
     FROM bookings b JOIN courts c ON c.id=b.court_id ${admin ? '' : 'WHERE b.user_id=?'} ORDER BY b.booking_date DESC,b.start_time DESC`,
    admin ? [] : [actor.id]);
  return rows;
}
async function updateStatus(id, status, actor) {
  const allowed = ['Pending','Confirmed','In Progress','Completed','Cancelled'];
  if (!allowed.includes(status)) throw httpError(400, 'Invalid booking status.');
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.query('SELECT * FROM bookings WHERE id=? FOR UPDATE', [id]);
    if (!booking) throw httpError(404, 'Booking not found.');
    const old = booking.status;
    await connection.query('UPDATE bookings SET status=? WHERE id=?', [status,id]);
    if (status === 'Cancelled' && old !== 'Cancelled') await connection.query('DELETE FROM booking_slots WHERE booking_id=?', [id]);
    if (old === 'Cancelled' && status !== 'Cancelled') throw httpError(400, 'A cancelled booking cannot be reactivated. Create a new booking instead.');
    await connection.query('INSERT INTO booking_status_history (booking_id,old_status,new_status,changed_by) VALUES (?,?,?,?)', [id,old,status,actor.id]);
    await connection.commit();
    return getBookingById(id, actor, true);
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}
async function extendBooking(id, extraMinutes, actor) {
  extraMinutes = Number(extraMinutes);
  if (!Number.isInteger(extraMinutes) || extraMinutes < 30 || extraMinutes % 30) throw httpError(400, 'Extension must be in 30-minute increments.');
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.query('SELECT * FROM bookings WHERE id=? FOR UPDATE', [id]);
    if (!booking) throw httpError(404, 'Booking not found.');
    if (actor.role !== 'admin' && Number(booking.user_id) !== Number(actor.id)) throw httpError(403, 'You cannot extend this booking.');
    if (booking.status === 'Cancelled' || booking.status === 'Completed') throw httpError(400, 'This booking can no longer be extended.');
    const extraStart = String(booking.end_time).slice(0,5);
    validateDateTime(booking.booking_date, extraStart, extraMinutes);
    const availability = await checkAvailable(booking.court_id, booking.booking_date, extraStart, extraMinutes, connection, id);
    if (!availability.available) throw httpError(409, 'The next slot is not available on this court.');
    await assertFacilityHours(booking.booking_date, extraStart, extraMinutes, connection);
    const extraQuote = await quote(booking.court_id, booking.booking_date, extraStart, extraMinutes, connection);
    const newTotal = Number(booking.total_amount) + extraQuote.total;
    const newAdvance = Number(booking.advance_amount) + extraQuote.advance;
    const newBalance = Number(booking.balance_amount) + extraQuote.balance;
    await connection.query('UPDATE bookings SET end_time=?,duration_minutes=?,total_amount=?,advance_amount=?,balance_amount=? WHERE id=?',
      [addMinutes(extraStart, extraMinutes),Number(booking.duration_minutes)+extraMinutes,newTotal,newAdvance,newBalance,id]);
    for (const slot of slotsFor(extraStart, extraMinutes)) {
      await connection.query('INSERT INTO booking_slots (booking_id,court_id,booking_date,slot_start) VALUES (?,?,?,?)', [id,booking.court_id,booking.booking_date,slot]);
    }
    await connection.query('INSERT INTO payments (booking_id,payment_type,method,amount,status) VALUES (?,?,?,?,?)', [id,'advance','sandbox',extraQuote.advance,'Pending']);
    await connection.commit();
    return getBookingById(id, actor, true);
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') throw httpError(409, 'That extension slot was just booked by someone else.');
    throw error;
  } finally { connection.release(); }
}
module.exports = { createBooking, getBookingById, listBookings, updateStatus, extendBooking };
