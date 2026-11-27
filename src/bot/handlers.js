const { randomInt } = require('node:crypto');
const keyboards = require('./keyboards');
const { upcomingDates, availableSlots, dateLabel, fullDate } = require('../utils/schedule');

const greeting = 'Здравствуйте! Вы можете записаться на услугу, посмотреть или отменить свою запись.';
const alreadyBooked = 'У вас уже есть запись. Выберите «Моя запись», чтобы посмотреть её, или «Отменить запись», чтобы освободить время.';
const noBooking = 'У вас нет предстоящей записи.';

function normalize(text) {
  return (text || '').trim().toLocaleLowerCase('ru').replace(/ё/g, 'е');
}

function details(service, date, time) {
  return [
    `Услуга: ${service.name}`,
    service.description,
    `Продолжительность: ${service.duration_minutes} мин.`,
    `Дата: ${fullDate(date)}`,
    `Время: ${time}`,
  ].join('\n');
}

function withNotice(notice, prompt) {
  return notice ? `${notice}\n\n${prompt}` : prompt;
}

function sendReply(ctx, text, keyboard) {
  // The SDK's timestamp-based default can repeat for simultaneous replies.
  return ctx.reply(text, null, keyboard, undefined, randomInt(1, 2 ** 31));
}

async function handleMessage(ctx, userId, repository, sessions) {
  const input = normalize(ctx.message.text);
  const state = sessions.get(userId);
  const reply = (text, keyboard) => sendReply(ctx, text, keyboard);

  function menu(text = greeting) {
    sessions.delete(userId);
    return reply(text, keyboards.menu);
  }

  async function selectService() {
    if (await repository.activeBooking(userId)) return menu(alreadyBooked);
    const services = await repository.listServices();
    if (!services.length) return menu('Пока нет услуг для записи. Загляните позже.');
    sessions.set(userId, { step: 'service', services });
    const catalog = services.map((service, i) =>
      `${i + 1}. ${service.name} — ${service.duration_minutes} мин.\n${service.description}`);
    return reply(`Выберите услугу: нажмите кнопку или введите номер либо название.\n\n${catalog.join('\n\n')}`,
      keyboards.services(services));
  }

  function selectDate(service, notice) {
    const dates = upcomingDates();
    sessions.set(userId, { step: 'date', service, dates });
    const list = dates.map((date, i) => `${i + 1}. ${dateLabel(date)}`).join('\n');
    return reply(withNotice(notice, `Выберите дату или введите её номер:\n${list}`), keyboards.dates(dates));
  }

  async function selectTime(service, date, requestedTime, notice) {
    const booked = await repository.bookedTimes(date);
    if (!upcomingDates().includes(date)) return selectDate(service, 'Эта дата уже прошла.');
    const times = availableSlots(date, booked);
    if (!times.length) {
      return selectDate(service, `На ${fullDate(date)} свободного времени нет. Выберите другой день.`);
    }
    if (times.includes(requestedTime)) {
      sessions.set(userId, { step: 'confirm', service, date, time: requestedTime });
      return reply(`Проверьте данные записи:\n${details(service, date, requestedTime)}\n\nПодтвердить запись?`,
        keyboards.confirm);
    }

    const prompt = `Свободное время на ${fullDate(date)}: ${times.join(', ')}.\nНажмите кнопку или введите время.`;
    sessions.set(userId, { step: 'time', service, date });
    return reply(withNotice(notice, prompt), keyboards.times(times));
  }

  if (input === '/start' || input === 'начать') return menu();
  if (input === 'записаться') return selectService();
  if (input === 'моя запись' || input === 'отменить запись') {
    const booking = await repository.activeBooking(userId);
    if (!booking) return menu(noBooking);
    const summary = details(booking, booking.booking_date, booking.booking_time);
    if (input === 'моя запись') {
      const created = new Date(booking.created_epoch * 1000).toLocaleString('ru-RU');
      return menu(`Ваша запись № ${booking.id}:\n${summary}\nСоздана: ${created}`);
    }
    sessions.set(userId, { step: 'cancel', bookingId: booking.id });
    return reply(`Отменить запись № ${booking.id}?\n${summary}`, keyboards.cancel);
  }

  if (!state) return menu();
  if (input === 'отмена' || input === 'отменить') {
    if (state.step === 'cancel') return menu('Отмена не выполнена.');
    return menu('Оформление прервано.');
  }

  switch (state.step) {
    case 'service': {
      if (input === 'назад') return menu();
      const service = state.services.find((item, i) => input === String(i + 1) || input === normalize(item.name));
      if (!service) {
        return reply('Введите номер или название услуги из списка либо нажмите «Отмена».',
          keyboards.services(state.services));
      }
      return selectDate(service);
    }
    case 'date': {
      if (input === 'назад') return selectService();
      const date = state.dates.find((day, i) => [
        String(i + 1), normalize(dateLabel(day)), fullDate(day), fullDate(day).slice(0, 5), day,
      ].includes(input));
      if (!date) return selectDate(state.service, 'Выберите дату из списка или нажмите «Отмена».');
      return selectTime(state.service, date);
    }
    case 'time': {
      if (input === 'назад') return selectDate(state.service);
      const time = /^\d{1,2}$/.test(input) ? `${input}:00` : input;
      return selectTime(state.service, state.date, time, 'Выберите свободное время из списка или нажмите «Отмена».');
    }
    case 'confirm': {
      if (input === 'назад') return selectTime(state.service, state.date);
      if (input !== 'подтвердить') return reply('Нажмите «Подтвердить» или «Отменить».', keyboards.confirm);
      const { service, date, time } = state;
      const result = await repository.createBooking(userId, service.id, date, time);
      if (result.status === 'already_booked') return menu(alreadyBooked);
      if (result.status === 'unavailable') {
        return selectTime(service, date, undefined, 'Это время уже недоступно.');
      }
      return menu(`Вы записаны! Номер записи: ${result.id}.\n${details(service, date, time)}`);
    }
    case 'cancel': {
      if (input === 'нет' || input === 'назад') return menu('Отмена не выполнена.');
      if (input !== 'да, отменить') return reply('Выберите «Да, отменить» или «Нет».', keyboards.cancel);
      const removed = await repository.cancelBooking(userId, state.bookingId);
      return menu(removed ? 'Запись отменена. Это время снова свободно.' : 'Эта запись уже не активна.');
    }
    default:
      return menu();
  }
}

function createMessageHandler(repository) {
  const sessions = new Map();
  const pending = new Map();

  return async function onMessage(ctx) {
    const userId = ctx.message.from_id;
    if (!(userId > 0) || ctx.message.peer_id !== userId) return;

    // Long Poll can dispatch several messages before the first database query finishes.
    const previous = pending.get(userId) || Promise.resolve();
    const next = previous.then(() => handleMessage(ctx, userId, repository, sessions)).catch(async (error) => {
      console.error('Message handling failed:', error.message);
      sessions.delete(userId);
      try {
        await sendReply(ctx, 'Не удалось выполнить запрос. Проверьте «Моя запись» или попробуйте ещё раз.',
          keyboards.menu);
      } catch (sendError) {
        console.error('Error reply failed:', sendError.message);
      }
    });
    pending.set(userId, next);
    await next;
    if (pending.get(userId) === next) pending.delete(userId);
  };
}

module.exports = { createMessageHandler };
