const fs = require('fs');
const http = require('http');
const https = require('https');
const app = require('./app');
const config = require('./config/env');
const db = require('./config/db');
const logger = require('./utils/logger');
const { runSeed } = require('./db/seed');

const startServer = async () => {
  try {
    await db.checkConnection();
    logger.info('Conexión con PostgreSQL verificada correctamente.');

    if (config.autoSeed) {
      await runSeed();
    }
  } catch (err) {
    logger.error('No fue posible conectar a PostgreSQL al iniciar', {
      error: err.message,
    });
  }

  let server;
  if (config.tlsEnabled && config.tlsKeyPath && config.tlsCertPath) {
    const tlsOptions = {
      key: fs.readFileSync(config.tlsKeyPath),
      cert: fs.readFileSync(config.tlsCertPath),
    };
    server = https.createServer(tlsOptions, app);
    server.listen(config.port, () => {
      logger.info(`Servidor Cuidarte+ API escuchando en HTTPS puerto ${config.port}`);
    });
  } else {
    server = http.createServer(app);
    server.listen(config.port, () => {
      logger.info(`Servidor Cuidarte+ API escuchando en HTTP puerto ${config.port}`);
      logger.info(`Documentación Swagger disponible en http://localhost:${config.port}/api/docs`);
    });
  }

  const shutdown = async (signal) => {
    logger.info(`Señal ${signal} recibida. Cerrando servidor de forma segura...`);
    server.close(async () => {
      await db.pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer();
