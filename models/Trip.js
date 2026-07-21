const pool = require('../config/db');

const tripSelect = `
  SELECT t.*,
         cover.id AS cover_image_id,
         GREATEST(
           t.capacity - (
             SELECT COUNT(*)::int
             FROM reservations r
             WHERE r.trip_id = t.id AND r.status IN ('pending', 'confirmed')
           ), 0
         ) AS available_seats
  FROM trips t
  LEFT JOIN LATERAL (
    SELECT ti.id
    FROM trip_images ti
    WHERE ti.trip_id = t.id
    ORDER BY ti.id ASC
    LIMIT 1
  ) cover ON TRUE
`;

class Trip {
  static async listActive() {
    const result = await pool.query(
      `${tripSelect}
       WHERE t.status = 'active'
       ORDER BY t.departure_date ASC, t.created_at DESC`
    );
    return result.rows;
  }

  static async listAll() {
    const result = await pool.query(`${tripSelect} ORDER BY t.created_at DESC`);
    return result.rows;
  }

  static async findById(id) {
    const result = await pool.query(`${tripSelect} WHERE t.id = $1`, [id]);
    if (!result.rows[0]) return null;

    const imageResult = await pool.query(
      'SELECT id, file_name, mime_type FROM trip_images WHERE trip_id = $1 ORDER BY id ASC',
      [id]
    );
    return { ...result.rows[0], images: imageResult.rows };
  }

  static async create(tripData, images, adminId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        `INSERT INTO trips
          (title, destination, description, departure_date, return_date, price, capacity, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          tripData.title,
          tripData.destination,
          tripData.description,
          tripData.departureDate,
          tripData.returnDate,
          tripData.price,
          tripData.capacity,
          adminId,
        ]
      );

      const trip = result.rows[0];
      for (const image of images) {
        await client.query(
          `INSERT INTO trip_images (trip_id, file_name, mime_type, image_data)
           VALUES ($1, $2, $3, $4)`,
          [trip.id, image.fileName, image.mimeType, image.buffer]
        );
      }

      await client.query('COMMIT');
      return trip;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async update(id, tripData, newImages, keptImageIds = null) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const tripResult = await client.query('SELECT id FROM trips WHERE id = $1 FOR UPDATE', [id]);
      if (!tripResult.rows[0]) {
        await client.query('ROLLBACK');
        return null;
      }

      const seatResult = await client.query(
        `SELECT COALESCE(MAX(seat_number), 0)::int AS highest_reserved_seat
         FROM reservations
         WHERE trip_id = $1 AND status IN ('pending', 'confirmed')`,
        [id]
      );
      const highestReservedSeat = seatResult.rows[0].highest_reserved_seat;
      if (tripData.capacity < highestReservedSeat) {
        const error = new Error(
          `La capacité ne peut pas être inférieure au siège déjà réservé n°${highestReservedSeat}.`
        );
        error.status = 400;
        throw error;
      }

      const imageResult = await client.query(
        'SELECT id FROM trip_images WHERE trip_id = $1 ORDER BY id ASC',
        [id]
      );
      const existingIds = imageResult.rows.map((image) => image.id);
      const idsToKeep = keptImageIds === null ? existingIds : keptImageIds;
      if (idsToKeep.some((imageId) => !existingIds.includes(imageId))) {
        const error = new Error('Une photo à conserver ne correspond pas à ce voyage.');
        error.status = 400;
        throw error;
      }
      if (idsToKeep.length + newImages.length > 4) {
        const error = new Error('Un voyage peut contenir au maximum 4 photos.');
        error.status = 400;
        throw error;
      }

      await client.query(
        `UPDATE trips
         SET title = $2,
             destination = $3,
             description = $4,
             departure_date = $5,
             return_date = $6,
             price = $7,
             capacity = $8,
             updated_at = NOW()
         WHERE id = $1`,
        [
          id,
          tripData.title,
          tripData.destination,
          tripData.description,
          tripData.departureDate,
          tripData.returnDate,
          tripData.price,
          tripData.capacity,
        ]
      );

      await client.query(
        'DELETE FROM trip_images WHERE trip_id = $1 AND NOT (id = ANY($2::int[]))',
        [id, idsToKeep]
      );

      for (const image of newImages) {
        await client.query(
          `INSERT INTO trip_images (trip_id, file_name, mime_type, image_data)
           VALUES ($1, $2, $3, $4)`,
          [id, image.fileName, image.mimeType, image.buffer]
        );
      }

      await client.query('COMMIT');
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback impossible :', rollbackError);
      }
      throw error;
    } finally {
      client.release();
    }
    return this.findById(id);
  }

  static async deactivate(id) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        `UPDATE trips
         SET status = 'cancelled', updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [id]
      );
      if (result.rows[0]) {
        await client.query(
          `UPDATE reservations
           SET status = 'rejected',
               admin_note = COALESCE(admin_note, 'Voyage désactivé par l’administrateur.'),
               updated_at = NOW()
           WHERE trip_id = $1 AND status = 'pending'`,
          [id]
        );
      }
      await client.query('COMMIT');
      return result.rows[0] || null;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async getImage(imageId) {
    const result = await pool.query(
      'SELECT image_data, mime_type, file_name FROM trip_images WHERE id = $1',
      [imageId]
    );
    return result.rows[0] || null;
  }
}

module.exports = Trip;
