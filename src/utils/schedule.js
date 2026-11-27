const dailySlots = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'];
const weekdays = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

function pad(value) {
  return String(value).padStart(2, '0');
}

function dateKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function timeKey(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function upcomingDates(now = new Date()) {
  const day = new Date(now);
  day.setHours(12, 0, 0, 0);
  const dates = [];
  for (let index = 0; index < 5; index += 1) {
    dates.push(dateKey(day));
    day.setDate(day.getDate() + 1);
  }
  return dates;
}

function dateLabel(date) {
  const day = new Date(`${date}T12:00:00`);
  return `${pad(day.getDate())}.${pad(day.getMonth() + 1)} (${weekdays[day.getDay()]})`;
}

function fullDate(date) {
  return date.split('-').reverse().join('.');
}

function slotStart(date, time) {
  // A timestamp without an offset is interpreted in the studio's local time zone.
  return new Date(`${date}T${time}:00`);
}

function availableSlots(date, bookedTimes, now = new Date()) {
  if (!upcomingDates(now).includes(date)) return [];
  return dailySlots.filter((time) => slotStart(date, time) > now && !bookedTimes.includes(time));
}

module.exports = { dateKey, timeKey, upcomingDates, dateLabel, fullDate, slotStart, availableSlots };
