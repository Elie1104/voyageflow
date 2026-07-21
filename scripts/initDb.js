require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const pool = require('../config/db');

async function initializeDatabase() {
  const schema = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8');
  await pool.query(schema);

  const adminEmail = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = String(process.env.ADMIN_PASSWORD || '');
  const adminName = String(process.env.ADMIN_NAME || 'Administrateur').trim();

  if (adminEmail && adminPassword) {
    if (adminPassword.length < 8) {
      throw new Error('ADMIN_PASSWORD doit contenir au moins 8 caractères.');
    }
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await pool.query(
      `INSERT INTO app_users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       ON CONFLICT (email)
       DO UPDATE SET name = EXCLUDED.name,
                     password_hash = EXCLUDED.password_hash,
                     role = 'admin'`,
      [adminName, adminEmail, passwordHash]
    );
    console.log(`Compte administrateur prêt : ${adminEmail}`);
  } else {
    console.warn('ADMIN_EMAIL ou ADMIN_PASSWORD absent : aucun administrateur automatique créé.');
  }

  console.log('Tables PostgreSQL vérifiées avec succès.');
}

if (require.main === module) {
  initializeDatabase()
    .then(() => pool.end())
    .catch(async (error) => {
      console.error('Initialisation impossible :', error.message);
      await pool.end();
      process.exit(1);
    });
}

module.exports = initializeDatabase;
