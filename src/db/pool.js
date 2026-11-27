const mysql = require('mysql2/promise');

function createPool(database) {
  return mysql.createPool({
    ...database,
    charset: 'utf8mb4',
    dateStrings: true,
    connectionLimit: 5,
  });
}

module.exports = { createPool };
