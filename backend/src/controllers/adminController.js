const db = require('../config/db');
const { httpError } = require('../utils/http');
const { getSettings } = require('../services/pricing');
async function dashboard(_req,res) {
  const [[counts]] = await db.query(`SELECT COUNT(*) total,
    SUM(status='Pending') pending,SUM(status='Confirmed') confirmed,
    SUM(status='In Progress') inProgress,SUM(status='Completed') completed,
    COALESCE(SUM(CASE WHEN status<>'Cancelled' THEN total_amount ELSE 0 END),0) bookedRevenue FROM bookings`);
  const [[payments]] = await db.query("SELECT COALESCE(SUM(amount),0) collected FROM payments WHERE status='Paid'");
  res.json({ stats:{...counts,collected:payments.collected} });
}
async function publicResources(_req,res) {
  const [rows] = await db.query(`SELECT c.id,c.name,c.resource_key,c.description,c.is_active,s.name sport_name,p.daytime_rate,p.lights_rate FROM courts c JOIN sports s ON s.id=c.sport_id JOIN pricing_rules p ON p.court_id=c.id WHERE c.is_active=1 ORDER BY c.id`);
  res.json({ courts:rows,settings:await getSettings() });
}
async function resources(_req,res) {
  const [rows] = await db.query(`SELECT c.id,c.name,c.resource_key,c.description,c.is_active,s.name sport_name,
    p.daytime_rate,p.lights_rate FROM courts c JOIN sports s ON s.id=c.sport_id JOIN pricing_rules p ON p.court_id=c.id ORDER BY c.id`);
  res.json({ courts:rows,settings:await getSettings() });
}
async function updatePricing(req,res) {
  const { courtId,daytimeRate,lightsRate } = req.body;
  if(!Number.isFinite(Number(daytimeRate)) || !Number.isFinite(Number(lightsRate)) || Number(daytimeRate)<0 || Number(lightsRate)<0) throw httpError(400,'Enter valid non-negative prices.');
  const [[existing]] = await db.query('SELECT id FROM pricing_rules WHERE court_id=?',[courtId]);
  if(!existing) throw httpError(404,'Court pricing not found.');
  await db.query('UPDATE pricing_rules SET daytime_rate=?,lights_rate=? WHERE court_id=?',[daytimeRate,lightsRate,courtId]);
  res.json({ success:true });
}
async function updateSettings(req,res) {
  const allowed = ['daytime_start','lights_start','lights_end','facility_open','facility_close','advance_percent'];
  const entries = Object.entries(req.body).filter(([key])=>allowed.includes(key));
  if(!entries.length) throw httpError(400,'No supported settings supplied.');
  for(const [key,value] of entries) {
    if(key==='advance_percent' && (!Number.isFinite(Number(value)) || Number(value)<0 || Number(value)>100)) throw httpError(400,'Advance percentage must be between 0 and 100.');
    if(key!=='advance_percent' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value))) throw httpError(400,`${key} must use HH:MM format.`);
    await db.query('INSERT INTO facility_settings (setting_key,setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)',[key,String(value)]);
  }
  res.json({ settings:await getSettings() });
}
async function setCourtActive(req,res) {
  const { isActive } = req.body;
  if (typeof isActive !== 'boolean') throw httpError(400,'isActive must be true or false.');
  const [[existing]] = await db.query('SELECT id FROM courts WHERE id=?',[req.params.id]);
  if (!existing) throw httpError(404,'Court not found.');
  await db.query('UPDATE courts SET is_active=? WHERE id=?',[isActive,req.params.id]);
  res.json({ success:true });
}
async function allPayments(_req,res) {
  const [rows] = await db.query(`SELECT p.*,b.booking_code,b.customer_name FROM payments p JOIN bookings b ON b.id=p.booking_id ORDER BY p.created_at DESC LIMIT 200`);
  res.json({ payments:rows });
}
module.exports = { dashboard,publicResources,resources,updatePricing,updateSettings,setCourtActive,allPayments };
