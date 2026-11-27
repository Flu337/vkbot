const { dateKey, timeKey, slotStart, availableSlots } = require('../utils/schedule');

function createRepository(pool) {
  async function listServices() {
    const [rows] = await pool.execute(
      'SELECT id, name, description, duration_minutes FROM services ORDER BY id',
    );
    return rows;
  }

  async function bookedTimes(date) {
    const [rows] = await pool.execute(
      'SELECT booking_time FROM bookings WHERE booking_date = ?', [date],
    );
    return rows.map((row) => row.booking_time);
  }

  async function activeBooking(userId) {
    const now = new Date();
    const [rows] = await pool.execute(`
      SELECT b.id, b.booking_date, b.booking_time, UNIX_TIMESTAMP(b.created_at) AS created_epoch,
             s.name, s.description, s.duration_minutes
      FROM bookings AS b
      JOIN services AS s ON s.id = b.service_id
      WHERE b.vk_user_id = ? AND (b.booking_date, b.booking_time) > (?, ?)`,
      [userId, dateKey(now), timeKey(now)],
    );
    return rows[0];
  }

  async function createBooking(userId, serviceId, date, time) {
    const now = new Date();
    if (!availableSlots(date, [], now).includes(time)) return { status: 'unavailable' };

    // An elapsed booking no longer counts against this user's unique key.
    await pool.execute(`
      DELETE FROM bookings WHERE vk_user_id = ? AND (booking_date, booking_time) <= (?, ?)`,
      [userId, dateKey(now), timeKey(now)],
    );
    try {
      // Compare instants so the MySQL session need not share the studio's time zone.
      const [result] = await pool.execute(`
        INSERT INTO bookings (vk_user_id, service_id, booking_date, booking_time)
        SELECT ?, ?, ?, ? WHERE UNIX_TIMESTAMP() < ?`,
        [userId, serviceId, date, time, slotStart(date, time).getTime() / 1000],
      );
      if (!result.affectedRows) return { status: 'unavailable' };
      return { status: 'created', id: result.insertId };
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY') throw error;
      if (await activeBooking(userId)) return { status: 'already_booked' };
      return { status: 'unavailable' };
    }
  }

  async function cancelBooking(userId, bookingId) {
    const now = new Date();
    const [result] = await pool.execute(`
      DELETE FROM bookings WHERE vk_user_id = ? AND id = ?
        AND (booking_date, booking_time) > (?, ?)`,
      [userId, bookingId, dateKey(now), timeKey(now)],
    );
    return result.affectedRows === 1;
  }

  return { listServices, bookedTimes, activeBooking, createBooking, cancelBooking };
}

module.exports = { createRepository };
