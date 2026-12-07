const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');

const config = require('./config/env');
const db = require('./config/db');
const swaggerSpec = require('./config/swagger');
const { sanitizeRequestBody } = require('./middlewares/validate');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');

const authRoutes = require('./routes/auth.routes');
const usuariosRoutes = require('./routes/usuarios.routes');
const rolesRoutes = require('./routes/roles.routes');
const pacientesRoutes = require('./routes/pacientes.routes');
const examenesRoutes = require('./routes/examenes.routes');
const documentosRoutes = require('./routes/documentos.routes');
const auditoriaRoutes = require('./routes/auditoria.routes');
const dashboardRoutes = require('./routes/dashboard.routes');

const app = express();

app.disable('x-powered-by');

// Confiar en proxy reverso (Nginx/Docker) para IP real y protocolo HTTPS
app.set('trust proxy', 1);

// Seguridad de cabeceras HTTP (NFR-SEG-1, NFR-SEG-5: XSS, Clickjacking, HSTS)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
      },
    },
    hsts: config.isProduction
      ? { maxAge: 31536000, includeSubDomains: true, preload: true }
      : false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const isSameOriginHost = (origin, req) => {
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = String(
      req.headers['x-forwarded-host'] || req.headers.host || ''
    )
      .split(',')[0]
      .trim()
      .toLowerCase();
    return Boolean(requestHost) && originHost === requestHost;
  } catch {
    return false;
  }
};

// Configuración estricta de CORS (Sec. 4.2): permite lista explícita o mismo origen detrás de proxy TLS/Nginx
app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const allowed =
      !origin ||
      config.corsOrigins.includes(origin) ||
      isSameOriginHost(origin, req);

    if (!allowed) {
      const err = new Error('Origen no permitido por la política CORS.');
      err.statusCode = 403;
      return callback(err);
    }

    return callback(null, {
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    });
  })
);

// Limitador global para prevenir abusos/DoS (NFR-PERF-3 / NFR-SEG-5)
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Límite de solicitudes excedido',
    message: 'Por favor espere unos segundos antes de volver a intentarlo.',
  },
});

app.use('/api', apiLimiter);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(sanitizeRequestBody);

// Endpoint de salud y estado del sistema (NFR-DIS-1)
app.get('/api/health', async (_req, res) => {
  try {
    const dbCheck = await db.checkConnection();
    res.json({
      status: 'ok',
      service: 'Cuidarte+ API',
      version: '2.0.0',
      database: 'connected',
      serverTime: dbCheck.server_time,
    });
  } catch (_err) {
    res.status(503).json({
      status: 'degraded',
      service: 'Cuidarte+ API',
      database: 'disconnected',
    });
  }
});

// Documentación Swagger / OpenAPI (Sec. 3.1.2)
app.get('/api/docs.json', (_req, res) => res.json(swaggerSpec));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Rutas RESTful principales (Sec. 3.1.2)
app.use('/api/auth', authRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/pacientes', pacientesRoutes);
app.use('/api/examenes', examenesRoutes);
app.use('/api/documentos', documentosRoutes);
app.use('/api/auditoria', auditoriaRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
