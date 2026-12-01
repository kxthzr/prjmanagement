// Shared MySQL connection pool. Settings come from Azure "Environment variables" (never from code):
//   MPS_DB_HOST, MPS_DB_USER, MPS_DB_PASSWORD, MPS_DB_PORT (optional), MPS_DB_NAME (optional)
const mysql = require('mysql2/promise');

let pool;
module.exports.getPool = function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.MPS_DB_HOST,
      user: process.env.MPS_DB_USER,
      password: process.env.MPS_DB_PASSWORD,
      port: Number(process.env.MPS_DB_PORT || 3306),
      database: process.env.MPS_DB_NAME || 'mps_information_tree',
      ssl: process.env.MPS_DB_SSL === 'off' ? undefined : { minVersion: 'TLSv1.2', rejectUnauthorized: true },
      connectionLimit: 5,
      connectTimeout: 10000,
      timezone: 'Z',
    });
    pool.pool.on('connection', (c) => c.query("SET time_zone = '+00:00'"));
  }
  return pool;
};
