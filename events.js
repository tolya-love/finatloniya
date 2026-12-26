/* Случайные экономические события. Одинаковы для всех компаний аккаунта. */
(() => {
  'use strict';
  const RAW = [['grain','зерна'],['fabric','ткани'],['timber','древесины']];
  const HOT = [['bread','хлеб'],['shirts','футболки'],['furniture','мебель'],['flour','муку']];
  const pick = (list, r) => list[Math.floor(r * list.length)];
  function at(cycle, roll) {
    const r = roll('event', cycle);
    if (r < .2) return {icon:'◌', title:'Спокойный период', text:'Без потрясений: рынок работает как обычно.'};
    const type = Math.min(5, Math.floor((r - .2) / .8 * 6));
    if (type === 0) return {icon:'📉', title:'Экономический кризис', text:'Спрос на все товары ниже на 35%. Дорогие товары рискуют остаться на складе.', demand:.65};
    if (type === 1) return {icon:'💸', title:'Рост инфляции', text:'Сырьё, труд, зарплаты и содержание дорожают на 8% до конца игры. Покупатели тоже привыкают к ценам на 8% выше.', inflation:true};
    if (type === 2) return {icon:'🚀', title:'Технологический прорыв', text:'В этом периоде выпуск на 25% больше, а затраты труда на 30% ниже.', output:1.25, labour:.7};
    if (type === 3) return {icon:'🏛', title:'Увеличение налогов', text:'В этом периоде 15% выручки уходит в налог.', tax:.15};
    if (type === 4) { const [id, name] = pick(RAW, roll('raw', cycle)); return {icon:'⚠️', title:`Дефицит ${name}`, text:`Цена ${name} выше на 60%, собственная добыча вдвое меньше.`, raw:id}; }
    const [id, name] = pick(HOT, roll('hot', cycle)); return {icon:'🔥', title:`Бум спроса на ${name}`, text:`Спрос на ${name} в этом периоде в 2,5 раза выше.`, hot:id};
  }
  function current(cycle, roll) {
    const e = at(cycle, roll);
    let index = 1;
    for (let c = 0; c <= cycle; c++) if (at(c, roll).inflation) index *= 1.08;
    return {demand:1, output:1, labour:1, tax:0, ...e, index,
      demandFor: id => (e.demand || 1) * (e.hot === id ? 2.5 : 1),
      costFor: id => index * (e.raw === id ? 1.6 : 1)};
  }
  function banner(e) {
    return `<div class="notice event-banner"><b>${e.icon} Событие периода: ${e.title}</b><br>${e.text}${e.index > 1 ? `<br><small>Накопленная инфляция: +${Math.round((e.index - 1) * 100)}%</small>` : ''}</div>`;
  }
  window.FinCrashEvents = {current, banner};
})();
