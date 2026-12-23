const { Pool } = require('pg');

function visitCounter(pool) {
  return {
    async init() {
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS visits (
            id INTEGER PRIMARY KEY,
            count INTEGER NOT NULL
          )
        `);
      } catch (error) {
        if (error.code !== '23505') {
          throw error;
        }
      }
    },

    async hit() {
      const result = await pool.query(`
        INSERT INTO visits (id, count)
        VALUES (1, 1)
        ON CONFLICT (id)
        DO UPDATE SET count = visits.count + 1
        RETURNING count
      `);

      return result.rows[0].count;
    },

    async end() {
      await pool.end();
    },
  };
}

function createVisitCounter(dbUrl) {
  const counter = visitCounter(
    new Pool({ connectionString: dbUrl })
  );

  return {
    check: () => counter.init(),
    increment: () => counter.hit(),
    close: () => counter.end(),
  };
}

module.exports = { createVisitCounter, visitCounter };
