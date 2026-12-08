const db = require('../config/db');
const { httpError } = require('../utils/http');
async function markSandboxAdvancePaid(bookingId, actor) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.query('SELECT * FROM bookings WHERE id=? FOR UPDATE', [bookingId]);
    if (!booking) throw httpError(404, 'Booking not found.');
    if (booking.status === 'Cancelled') throw httpError(400, 'Cancelled bookings cannot accept payments.');
    if (actor.role !== 'admin' && Number(booking.user_id) !== Number(actor.id)) throw httpError(403, 'You cannot pay for this booking.');
    const [pending] = await connection.query("SELECT * FROM payments WHERE booking_id=? AND payment_type='advance' AND status='Pending'", [bookingId]);
    if (!pending.length) throw httpError(400, 'There is no pending advance payment.');
    await connection.query("UPDATE payments SET status='Paid',reference=? WHERE booking_id=? AND payment_type='advance' AND status='Pending'", [`SANDBOX-${Date.now()}`,bookingId]);
    await connection.query("UPDATE bookings SET status=IF(status='Pending','Confirmed',status) WHERE id=?", [bookingId]);
    await connection.query("INSERT INTO booking_status_history (booking_id,old_status,new_status,changed_by,note) VALUES (?,?,?,?,?)", [bookingId,booking.status,booking.status === 'Pending' ? 'Confirmed' : booking.status,actor.id,'Sandbox advance payment recorded']);
    await connection.commit();
    return { success: true, message: 'Sandbox payment recorded. No real money was charged.' };
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}
async function recordCashBalance(bookingId, actor) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[booking]] = await connection.query('SELECT * FROM bookings WHERE id=? FOR UPDATE', [bookingId]);
    if (!booking) throw httpError(404, 'Booking not found.');
    if (booking.status === 'Cancelled') throw httpError(400, 'Cancelled bookings cannot accept payments.');
    const [[advancePaid]] = await connection.query("SELECT COALESCE(SUM(amount),0) AS amount FROM payments WHERE booking_id=? AND payment_type='advance' AND status='Paid'", [bookingId]);
    if (Number(advancePaid.amount) < Number(booking.advance_amount)) throw httpError(400, 'Record the full advance payment before collecting the cash balance.');
    const [[paid]] = await connection.query("SELECT COALESCE(SUM(amount),0) AS amount FROM payments WHERE booking_id=? AND payment_type='cash_balance' AND status='Paid'", [bookingId]);
    const amount = Number(booking.balance_amount) - Number(paid.amount);
    if (amount <= 0) throw httpError(400, 'The cash balance is already settled.');
    await connection.query("INSERT INTO payments (booking_id,payment_type,method,amount,status,recorded_by) VALUES (?,?,?,?, 'Paid',?)", [bookingId,'cash_balance','cash',amount,actor.id]);
    await connection.commit();
    return { success: true, amount };
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}
module.exports = { markSandboxAdvancePaid, recordCashBalance };
