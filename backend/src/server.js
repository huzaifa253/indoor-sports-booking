require('dotenv').config({
  path: require('path').resolve(__dirname, '../../.env')
});
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const bcrypt = require('bcryptjs');
const db = require('./config/db');
const routes = require('./routes');
const app = express();
app.use(helmet({ crossOriginResourcePolicy:{ policy:'cross-origin' } }));
app.use(cors({ origin:process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true }));
app.use(express.json({ limit:'1mb' }));
app.use('/api',routes);
app.use((err,_req,res,_next)=>{
  const status = err.status || 500;
  if(status>=500) console.error(err);
  res.status(status).json({ message:status>=500 ? 'Something went wrong on the server.' : err.message });
});
async function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL || 'admin@indoorarena.local';
  const password = process.env.ADMIN_PASSWORD || 'ChangeMe123!';
  const [[existing]] = await db.query('SELECT id FROM users WHERE email=?',[email]);
  if(!existing) {
    const hash = await bcrypt.hash(password,12);
    await db.query("INSERT INTO users (name,email,password_hash,role) VALUES ('Facility Admin',?,?, 'admin')",[email,hash]);
    console.log(`Development admin created: ${email}`);
  }
}
const port = Number(process.env.PORT || 5000);
(async()=>{
  try { await db.query('SELECT 1'); await ensureAdmin(); app.listen(port,'0.0.0.0',()=>console.log(`API listening on ${port}`)); }
  catch(error) { console.error('Startup failed: database unavailable or schema not initialized.',error.message); process.exit(1); }
})();
