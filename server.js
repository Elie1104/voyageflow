require('dotenv').config();
const app = require('./app');
const initializeDatabase = require('./scripts/initDb');

const port = Number(process.env.PORT) || 3000;

async function start() {
  if (!process.env.DATABASE_URL) {
    throw new Error('La variable DATABASE_URL est obligatoire.');
  }
  if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
    throw new Error('La variable SESSION_SECRET est obligatoire en production.');
  }

  await initializeDatabase();
  app.listen(port, '0.0.0.0', () => {
    console.log(`VoyageFlow démarré sur le port ${port}`);
  });
}

start().catch((error) => {
  console.error('Démarrage impossible :', error.message);
  process.exit(1);
});
