const dotenv = require('dotenv');

function loadConfig() {
  dotenv.config({ quiet: true });
  const { VK_TOKEN, DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;
  for (const [name, value] of Object.entries({ VK_TOKEN, DB_HOST, DB_PORT, DB_USER, DB_NAME })) {
    if (!value?.trim()) throw new Error(`Missing environment variable: ${name}`);
  }

  const port = Number(DB_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be an integer between 1 and 65535.');
  }

  return {
    token: VK_TOKEN.trim(),
    database: { host: DB_HOST, port, user: DB_USER, password: DB_PASSWORD ?? '', database: DB_NAME },
  };
}

module.exports = { loadConfig };
