const pool = require('../config/db');

class User {
  static async findByEmail(email) {
    const result = await pool.query('SELECT * FROM app_users WHERE LOWER(email) = LOWER($1)', [email]);
    return result.rows[0] || null;
  }

  static async findById(id) {
    const result = await pool.query(
      'SELECT id, name, email, role, created_at FROM app_users WHERE id = $1',
      [id]
    );
    return result.rows[0] || null;
  }

  static async create({ name, email, passwordHash }) {
    const result = await pool.query(
      `INSERT INTO app_users (name, email, password_hash)
       VALUES ($1, LOWER($2), $3)
       RETURNING id, name, email, role, created_at`,
      [name, email, passwordHash]
    );
    return result.rows[0];
  }

  static async listAll() {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.created_at,
              COUNT(r.id)::int AS reservation_count
       FROM app_users u
       LEFT JOIN reservations r ON r.user_id = u.id
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    );
    return result.rows;
  }
}

module.exports = User;
