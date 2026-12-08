const mysql = require('mysql2/promise');


const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'sports_user',
  password: process.env.DB_PASSWORD || 'change_me',
  database: process.env.DB_NAME || 'indoor_sports',
  waitForConnections: true,
  connectionLimit: 12,
  queueLimit: 0,
  timezone: '+05:00',
  dateStrings: ['DATE', 'TIME'],
  allowPublicKeyRetrieval: true
});


module.exports = pool;
