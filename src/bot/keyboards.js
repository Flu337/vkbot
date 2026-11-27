const Markup = require('node-vk-bot-api/lib/markup');
const { dateLabel } = require('../utils/schedule');

function keyboard(rows) {
  return Markup.keyboard(rows.map((row) => row.map((label) => Markup.button(label))));
}

const menu = keyboard([['Записаться'], ['Моя запись', 'Отменить запись']]);
const confirm = keyboard([['Подтвердить', 'Отменить']]);
const cancel = keyboard([['Да, отменить', 'Нет']]);

function choices(labels, columns) {
  const rows = [];
  for (let index = 0; index < labels.length; index += columns) {
    rows.push(labels.slice(index, index + columns));
  }
  return keyboard([...rows, ['Назад', 'Отмена']]);
}

function services(items) {
  // A service number also works when a catalog name exceeds VK's button label limit.
  return choices(items.map((item, i) => item.name.length <= 40 ? item.name : String(i + 1)), 2);
}

module.exports = {
  menu, confirm, cancel, services,
  dates: (dates) => choices(dates.map(dateLabel), 3),
  times: (times) => choices(times, 3),
};
