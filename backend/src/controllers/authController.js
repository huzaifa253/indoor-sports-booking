const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { httpError } = require('../utils/http');
function tokenFor(user) { return jwt.sign({ id:user.id,name:user.name,email:user.email,role:user.role }, process.env.JWT_SECRET || 'development_only_change_this_secret', { expiresIn:'7d' }); }
async function register(req,res) {
  const { name,email,password,phone } = req.body;
  if (!name || !email || !password || password.length < 8) throw httpError(400,'Name, valid email and password (at least 8 characters) are required.');
  const hash = await bcrypt.hash(password,12);
  try {
    const [result] = await db.query('INSERT INTO users (name,email,phone,password_hash) VALUES (?,?,?,?)',[name.trim(),email.toLowerCase().trim(),phone || null,hash]);
    const user = { id:result.insertId,name:name.trim(),email:email.toLowerCase().trim(),phone:phone || null,role:'customer' };
    res.status(201).json({ token:tokenFor(user),user });
  } catch(error) { if(error.code==='ER_DUP_ENTRY') throw httpError(409,'An account with this email already exists.'); throw error; }
}
async function login(req,res) {
  const { email,password } = req.body;
  const [[user]] = await db.query('SELECT * FROM users WHERE email=? AND is_active=1',[String(email || '').toLowerCase().trim()]);
  if(!user || !(await bcrypt.compare(password || '',user.password_hash))) throw httpError(401,'Incorrect email or password.');
  const safe = { id:user.id,name:user.name,email:user.email,phone:user.phone,role:user.role };
  res.json({ token:tokenFor(safe),user:safe });
}
async function me(req,res) {
  const [[user]] = await db.query('SELECT id,name,email,phone,role FROM users WHERE id=?',[req.user.id]);
  if(!user) throw httpError(404,'Account not found.');
  res.json({ user });
}
module.exports = { register,login,me };
