const { Pool } = require('pg');

function createVisitCounter(dbUrl) {
  const pool = new Pool({
    connectionString: dbUrl,
  });

  return {
    async check() {
      await pool.query('SELECT 1');

      await pool.query(`
        CREATE TABLE IF NOT EXISTS visits (
          id INTEGER PRIMARY KEY,
          count INTEGER NOT NULL
        )
      `);
    },

    async increment() {
      const result = await pool.query(`
        INSERT INTO visits (id, count)
        VALUES (1, 1)
        ON CONFLICT (id)
        DO UPDATE SET count = visits.count + 1
        RETURNING count
      `);

      return result.rows[0].count;
    },

    async close() {
      await pool.end();
    },
  };
}

module.exports = { createVisitCounter };
