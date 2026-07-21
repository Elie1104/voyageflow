const pool = require('../config/db');

class Reservation {
  static async occupiedSeats(tripId) {
    const result = await pool.query(
      `SELECT seat_number, status
       FROM reservations
       WHERE trip_id = $1 AND status IN ('pending', 'confirmed')
       ORDER BY seat_number`,
      [tripId]
    );
    return result.rows;
  }

  static async create({ userId, tripId, seatNumber }) {
    const result = await pool.query(
      `INSERT INTO reservations (user_id, trip_id, seat_number)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [userId, tripId, seatNumber]
    );
    return result.rows[0];
  }

  static async listByUser(userId) {
    const result = await pool.query(
      `SELECT r.*, t.title, t.destination, t.departure_date, t.return_date, t.price,
              cover.id AS cover_image_id
       FROM reservations r
       JOIN trips t ON t.id = r.trip_id
       LEFT JOIN LATERAL (
         SELECT ti.id FROM trip_images ti
         WHERE ti.trip_id = t.id ORDER BY ti.id ASC LIMIT 1
       ) cover ON TRUE
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC`,
      [userId]
    );
    return result.rows;
  }

  static async listForAdmin(status = null) {
    const params = [];
    let condition = '';
    if (status) {
      params.push(status);
      condition = 'WHERE r.status = $1';
    }

    const result = await pool.query(
      `SELECT r.*, u.name AS user_name, u.email AS user_email,
              t.title, t.destination, t.departure_date, t.price
       FROM reservations r
       JOIN app_users u ON u.id = r.user_id
       JOIN trips t ON t.id = r.trip_id
       ${condition}
       ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC`,
      params
    );
    return result.rows;
  }

  static async updateStatus(id, status, adminNote = null) {
    const result = await pool.query(
      `UPDATE reservations r
       SET status = $2, admin_note = $3, updated_at = NOW()
       FROM trips t
       WHERE r.id = $1
         AND r.trip_id = t.id
         AND r.status = 'pending'
         AND ($2 = 'rejected' OR t.status = 'active')
       RETURNING r.*`,
      [id, status, adminNote]
    );
    return result.rows[0] || null;
  }

  static async cancelByUser(id, userId) {
    const result = await pool.query(
      `UPDATE reservations
       SET status = 'cancelled', updated_at = NOW()
       WHERE id = $1 AND user_id = $2 AND status = 'pending'
       RETURNING *`,
      [id, userId]
    );
    return result.rows[0] || null;
  }

  static async stats() {
    const result = await pool.query(
      `SELECT
        (SELECT COUNT(*)::int FROM app_users WHERE role = 'user') AS users,
        (SELECT COUNT(*)::int FROM trips WHERE status = 'active') AS active_trips,
        (SELECT COUNT(*)::int FROM reservations WHERE status = 'pending') AS pending,
        (SELECT COUNT(*)::int FROM reservations WHERE status = 'confirmed') AS confirmed,
        COALESCE((
          SELECT SUM(t.price)
          FROM reservations r
          JOIN trips t ON t.id = r.trip_id
          WHERE r.status = 'confirmed'
        ), 0) AS revenue`
    );
    return result.rows[0];
  }
}

module.exports = Reservation;
