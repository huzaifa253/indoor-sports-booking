const db = require('../config/db');
const booking = require('../services/booking');
const pricing = require('../services/pricing');
const availability = require('../services/availability');
const { httpError } = require('../utils/http');
async function list(req,res) { res.json({ bookings: await booking.listBookings(req.user) }); }
async function create(req,res) {
  const payload = { ...req.body };
  if(req.user.role !== 'admin') {
    payload.customerName = req.user.name;
    payload.customerEmail = req.user.email;
  }
  if(!payload.customerName || !payload.customerPhone) throw httpError(400,'Customer name and phone are required.');
  const created = await booking.createBooking(payload,req.user,req.user.role==='admin' && req.body.walkIn ? 'admin':'online');
  res.status(201).json({ booking:created });
}
async function detail(req,res) { res.json({ booking: await booking.getBookingById(req.params.id,req.user) }); }
async function status(req,res) { res.json({ booking: await booking.updateStatus(req.params.id,req.body.status,req.user) }); }
async function extend(req,res) { res.json({ booking: await booking.extendBooking(req.params.id,req.body.extraMinutes,req.user) }); }
async function quote(req,res) {
  const { courtId,date,startTime,durationMinutes } = req.query;
  if(!courtId || !date || !startTime || !durationMinutes) throw httpError(400,'courtId, date, startTime and durationMinutes are required.');
  availability.validateDateTime(date,startTime,Number(durationMinutes));
  await availability.assertFacilityHours(date,startTime,Number(durationMinutes));
  const [slots] = await db.query('SELECT slot_start FROM booking_slots WHERE court_id=? AND booking_date=?',[courtId,date]);
  const requested = availability.slotsFor(startTime,Number(durationMinutes));
  const busy = new Set(slots.map(s=>String(s.slot_start).slice(0,5)));
  const unavailableSlots = requested.filter(s=>busy.has(s.slice(0,5)));
  const price = await pricing.quote(courtId,date,startTime,Number(durationMinutes));
  res.json({ ...price,available:unavailableSlots.length===0,unavailableSlots });
}
async function availabilityForDate(req,res) {
  const { courtId,date } = req.query;
  if(!courtId || !date) throw httpError(400,'courtId and date are required.');
  const [rows] = await db.query('SELECT slot_start FROM booking_slots WHERE court_id=? AND booking_date=?',[courtId,date]);
  res.json({ bookedSlots:rows.map(row=>String(row.slot_start).slice(0,5)) });
}
module.exports = { list,create,detail,status,extend,quote,availabilityForDate };
