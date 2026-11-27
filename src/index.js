const VkBot = require('node-vk-bot-api');
const { loadConfig } = require('./config');
const { createPool } = require('./db/pool');
const { createRepository } = require('./db/repository');
const { createMessageHandler } = require('./bot/handlers');

async function main() {
  const config = loadConfig();
  const pool = createPool(config.database);
  try {
    await pool.query('SELECT 1');
  } catch (error) {
    await pool.end();
    throw error;
  }

  const bot = new VkBot({ token: config.token, execute_timeout: 50 });
  bot.event('message_new', createMessageHandler(createRepository(pool)));
  bot.startPolling((error) => {
    if (error) {
      console.error('VK Long Poll error:', error.response?.error_msg || error.message);
    } else {
      console.log('VK Long Poll connected.');
    }
  });

  async function stop() {
    bot.stop();
    await pool.end();
    process.exit(0);
  }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Startup failed:', error.message);
    process.exitCode = 1;
  });
}
