const session = require('express-session');

class PgSessionStore extends session.Store {
  constructor(pool, options = {}) {
    super();
    this.pool = pool;
    this.ttlMs = options.ttlMs || 1000 * 60 * 60 * 8;

    this.cleanupTimer = setInterval(() => {
      this.pool.query('DELETE FROM app_sessions WHERE expire < NOW()').catch((error) => {
        console.error('Nettoyage des sessions impossible :', error.message);
      });
    }, 1000 * 60 * 15);

    this.cleanupTimer.unref();
  }

  get(sid, callback) {
    this.pool
      .query('SELECT sess FROM app_sessions WHERE sid = $1 AND expire > NOW()', [sid])
      .then((result) => callback(null, result.rows[0]?.sess || null))
      .catch(callback);
  }

  set(sid, sessionData, callback = () => {}) {
    const expiresAt = sessionData.cookie?.expires
      ? new Date(sessionData.cookie.expires)
      : new Date(Date.now() + this.ttlMs);

    this.pool
      .query(
        `INSERT INTO app_sessions (sid, sess, expire)
         VALUES ($1, $2::jsonb, $3)
         ON CONFLICT (sid)
         DO UPDATE SET sess = EXCLUDED.sess, expire = EXCLUDED.expire`,
        [sid, JSON.stringify(sessionData), expiresAt]
      )
      .then(() => callback(null))
      .catch(callback);
  }

  destroy(sid, callback = () => {}) {
    this.pool
      .query('DELETE FROM app_sessions WHERE sid = $1', [sid])
      .then(() => callback(null))
      .catch(callback);
  }

  touch(sid, sessionData, callback = () => {}) {
    const expiresAt = sessionData.cookie?.expires
      ? new Date(sessionData.cookie.expires)
      : new Date(Date.now() + this.ttlMs);

    this.pool
      .query('UPDATE app_sessions SET expire = $2 WHERE sid = $1', [sid, expiresAt])
      .then(() => callback(null))
      .catch(callback);
  }
}

module.exports = PgSessionStore;
