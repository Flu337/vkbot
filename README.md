# VK appointment bot

A Russian-language appointment bot for a studio with one shared schedule. Customers can book a service, view their upcoming appointment, or cancel it in a private conversation with the VK community. The bot runs locally using Bots Long Poll; it needs outbound internet access but no public URL or webhook.

## Requirements

- Node.js LTS (22 or newer) with npm
- MySQL 8 with a running server and the `mysql` client
- A VK community you manage

## 1. Enable VK community messaging

1. Open the community's management settings and enable **Community messages**. In the messaging settings, enable **Bot capabilities** so VK clients can display reply keyboards.
2. Under **API usage → Access tokens**, create a **community** token with permission to access community messages. Copy the token for `VK_TOKEN`.
3. Under **API usage → Long Poll API**, enable the **Bots Long Poll API**. In its event types, enable **Incoming messages** (`message_new`) and save the settings.

The library obtains the community ID from the token. The customer must open a private conversation with the community and send the first message.

## 2. Initialize MySQL

From the project root, sign in with a MySQL account allowed to create the database, tables, and bot account:

```sh
mysql --default-character-set=utf8mb4 -u root -p
```

At the `mysql>` prompt, run the following. Replace the example password with your own:

```sql
CREATE DATABASE IF NOT EXISTS vk_booking CHARACTER SET utf8mb4;
USE vk_booking;
SOURCE sql/init.sql

CREATE USER 'vk_bot'@'127.0.0.1' IDENTIFIED BY 'replace-with-your-password';
GRANT SELECT ON vk_booking.services TO 'vk_bot'@'127.0.0.1';
GRANT SELECT, INSERT, DELETE ON vk_booking.bookings TO 'vk_bot'@'127.0.0.1';
```

`SOURCE` reads the file relative to the directory where you started the client. The script creates both tables and seeds four salon services. Running the script again preserves existing bookings and avoids duplicating the sample services. The `CREATE USER` command is only needed once; if you use an existing account, grant permissions to that account instead.

## 3. Configure and run

Copy `.env.example` to `.env` in the project root:

```powershell
Copy-Item .env.example .env
```

On macOS or Linux, use `cp .env.example .env`. Fill in `VK_TOKEN`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`. The example host, port, user, and database match the SQL setup above.

```sh
npm install
npm start
```

After the console reports `VK Long Poll connected.`, send `/start` in the community conversation. Use the reply keyboard or enter a service name or list number, a displayed date or date number, and a time such as `14:00`. Confirm the summary to save the appointment. Stop the process with Ctrl+C.

## Booking rules

- The calendar uses the **bot process's local time zone**. Set the host to the studio's time zone or set `TZ` (for example, `TZ=Europe/Moscow`) in `.env`. Keep the application and database clocks accurate.
- Today and the next four calendar days are selectable. Appointments start on the hour from `10:00` through `18:00` inclusive. Slots disappear at their start time. Each service takes one slot, independent of its displayed duration.
- Browsing a time does not reserve it. At confirmation, the database checks the start time and enforces unique keys on the slot and the VK user. If someone else has just booked that time, the bot offers the remaining slots.
- Each user can have one upcoming appointment. Once its start time passes, it no longer appears as active and its row is removed when that user next attempts to save a booking. Confirming a cancellation deletes the selected row immediately.
- Only drafts live in memory. Restarting the bot clears unfinished conversations; confirmed bookings remain in MySQL.

## Project layout

| Path | Responsibility |
| --- | --- |
| `src/index.js`, `src/config.js` | Load configuration, check database connectivity, and start Long Poll. |
| `src/db/` | Create the MySQL connection pool and run parameterized booking queries. |
| `src/bot/handlers.js`, `src/bot/keyboards.js` | Handle private messages, track conversation steps, and build reply keyboards. |
| `src/utils/schedule.js` | Calculate calendar dates and available start times. |
| `sql/init.sql` | Define the schema, uniqueness constraints, and sample services. |
