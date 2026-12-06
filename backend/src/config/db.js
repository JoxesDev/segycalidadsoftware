const { Pool } = require('pg');
const config = require('./env');
const logger = require('../utils/logger');

const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 25, // Soporta concurrencia NFR-PERF-3
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  ssl: config.dbSsl ? { rejectUnauthorized: true } : false,
});

pool.on('error', (err) => {
  logger.error('Error inesperado en el pool de PostgreSQL', {
    message: err.message,
  });
});

const query = (text, params) => pool.query(text, params);

const getClient = () => pool.connect();

const checkConnection = async () => {
  const result = await pool.query('SELECT NOW() AS server_time');
  return result.rows[0];
};

module.exports = {
  pool,
  query,
  getClient,
  checkConnection,
};
