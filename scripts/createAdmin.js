require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../config/db');
const initializeDatabase = require('./initDb');

async function createAdmin() {
  await initializeDatabase();

  const email = String(process.argv[2] || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.argv[3] || process.env.ADMIN_PASSWORD || '');
  const name = String(process.argv[4] || process.env.ADMIN_NAME || 'Administrateur').trim();

  if (!email || password.length < 8) {
    throw new Error('Utilisation : npm run admin:create -- email@exemple.com MotDePasse123 "Nom Admin"');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO app_users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (email)
     DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = 'admin'`,
    [name, email, passwordHash]
  );
  console.log(`Administrateur créé ou mis à jour : ${email}`);
}

createAdmin()
  .then(() => pool.end())
  .catch(async (error) => {
    console.error(error.message);
    await pool.end();
    process.exit(1);
  });
