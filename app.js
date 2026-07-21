const express = require('express');
const session = require('express-session');
const path = require('path');
const pool = require('./config/db');
const PgSessionStore = require('./config/sessionStore');

const authRoutes = require('./routes/authRoutes');
const publicRoutes = require('./routes/publicRoutes');
const userRoutes = require('./routes/userRoutes');
const adminRoutes = require('./routes/adminRoutes');
const pageRoutes = require('./routes/pageRoutes');

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const sessionMaxAge = 1000 * 60 * 60 * 8;

app.disable('x-powered-by');
if (isProduction) app.set('trust proxy', 1);

app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(
  session({
    store: new PgSessionStore(pool, { ttlMs: sessionMaxAge }),
    name: 'voyageflow.sid',
    secret: process.env.SESSION_SECRET || 'development-secret-change-me',
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: sessionMaxAge,
    },
  })
);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api', publicRoutes);
app.use('/api/user', userRoutes);
app.use('/api/admin', adminRoutes);
app.get('/api/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (error) {
    next(error);
  }
});

app.use(express.static(path.join(__dirname, 'public')));
app.use(pageRoutes);

app.use('/api', (req, res) => res.status(404).json({ message: 'Route API introuvable.' }));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

app.use((error, req, res, next) => {
  console.error(error);
  const status = error.status || 500;
  res.status(status).json({
    message: status === 500 ? 'Une erreur interne est survenue.' : error.message,
  });
});

module.exports = app;
