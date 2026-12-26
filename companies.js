/* Несколько компаний в аккаунте и сравнение их стратегий. */
(() => {
  'use strict';
  const MAX = 5, COLORS = ['#302d2d','#b5727e','#6e8b70','#6f6aa8','#b08a4a'];
  let stage = null;
  const sum = (a, k) => a.reduce((n, x) => n + (x[k] || 0), 0);
  const last = c => c.state.schoolRating?.periods || 0;
  const capAt = (c, n) => c.state.schoolRating?.snapshots?.find(x => x.period === n)?.capital;

  function companies(ctx) {
    const head = `<div class="section-head"><div><h2>Мои компании</h2><p>До ${MAX} компаний. У всех одинаковый рынок в каждом цикле, поэтому разница в результатах зависит от ваших решений.</p></div></div>`;
    const cards = ctx.list().map(c => `<div class="product-card"><h3>${ctx.esc(c.state.company)}</h3><p>${ctx.esc(c.state.plan || 'Стратегия не описана')}</p><div class="card-stats"><span>Цикл</span><b>${last(c)} / 12</b></div><div class="card-stats"><span>Капитал</span><b>${ctx.money(ctx.capital(c.state))}</b></div><div class="form-row">${c.active ? '<span class="status">Сейчас играете</span>' : `<button class="primary-btn" data-open="${c.id}">Открыть</button>`}${ctx.list().length > 1 ? `<button class="text-btn" data-remove="${c.id}">Удалить</button>` : ''}</div></div>`).join('');
    const form = ctx.list().length < MAX ? `<div class="panel">${ctx.panelHead('Новая компания', 'Старт с 100 000 ₽. Текущая компания сохранится.')}<form id="newCompany" class="form-row"><div class="field"><label for="ncName">Название</label><input id="ncName" maxlength="32" required minlength="2"></div><div class="field"><label for="ncPlan">Какую стратегию проверяете</label><input id="ncPlan" maxlength="80" placeholder="Например, дорого и мало"></div><button class="primary-btn" type="submit">Создать компанию</button></form></div>` : '';
    return head + `<div class="grid product-grid">${cards}</div>` + form;
  }

  function chart(ctx, list) {
    const values = list.flatMap(c => c.state.schoolRating.snapshots.map(s => s.capital));
    const lo = Math.min(...values), hi = Math.max(...values, lo + 1);
    const x = n => 70 + n * 52, y = v => 210 - (v - lo) / (hi - lo) * 190;
    const grid = [lo, (lo + hi) / 2, hi].map(v => `<line x1="70" x2="694" y1="${y(v)}" y2="${y(v)}" stroke="#4e423d22"/><text x="62" y="${y(v) + 4}" text-anchor="end">${Math.round(v / 1000)} тыс.</text>`).join('');
    const axis = Array.from({length: 13}, (_, n) => `<text x="${x(n)}" y="232" text-anchor="middle">${n}</text>`).join('');
    const lines = list.map((c, i) => {
      const pts = c.state.schoolRating.snapshots.map(s => [x(s.period), y(s.capital)]);
      return `<polyline fill="none" stroke="${COLORS[i]}" stroke-width="2.5" points="${pts.join(' ')}"/>` + pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${COLORS[i]}"/>`).join('');
    }).join('');
    return `<div class="table-wrap"><svg class="cmp-chart" viewBox="0 0 710 240" role="img" aria-label="Капитал компаний по циклам">${grid}${axis}${lines}</svg></div><div class="form-row">${list.map((c, i) => `<span><b style="color:${COLORS[i]}">●</b> ${ctx.esc(c.state.company)}</span>`).join('')}</div>`;
  }

  // Итоги за первые n циклов: все компании сравниваются на одном отрезке.
  function totals(c, n) {
    const log = (c.state.log || []).filter(x => x.cycle <= n);
    const revenue = sum(log, 'revenue');
    return {name: c.state.company, complete: log.length === n, capital: capAt(c, n), revenue,
      wages: sum(log, 'wages'), upkeep: sum(log, 'maintenance'), supply: sum(log, 'supply'),
      profit: sum(log, 'profit'), losses: log.filter(x => x.profit < 0).length,
      markup: revenue ? log.reduce((a, x) => a + x.markup * x.revenue, 0) / revenue : 0,
      margin: revenue ? sum(log, 'profit') / revenue * 100 : 0, stock: log.at(-1)?.stockValue || 0};
  }

  function verdict(ctx, me, best, all) {
    const avg = k => sum(all, k) / all.length, good = [], bad = [];
    const check = (k, higherIsBetter, yes, no) => {
      const base = avg(k), diff = me[k] - base;
      if (Math.abs(diff) <= Math.max(1, Math.abs(base) * .1)) return;
      ((diff > 0) === higherIsBetter ? good : bad).push(((diff > 0) === higherIsBetter ? yes : no) + ` (${ctx.money(me[k])} при среднем ${ctx.money(base)})`);
    };
    check('revenue', true, 'Сильные продажи', 'Слабые продажи');
    check('wages', false, 'Экономный штат', 'Дорогой штат');
    check('upkeep', false, 'Дешёвое содержание цехов', 'Дорогое содержание цехов');
    check('supply', false, 'Низкие расходы на сырьё и производство', 'Высокие расходы на сырьё и производство');
    check('stock', false, 'Мало денег заморожено на складе', 'Много денег заморожено на складе');
    if (me.losses) bad.push(`Убыточных циклов: ${me.losses}`); else good.push('Ни одного убыточного цикла');
    const gap = best.capital - me.capital;
    return `<div class="panel"><h3>${ctx.esc(me.name)}</h3><p class="muted">${gap > 0 ? `Отстаёт от лидера на ${ctx.money(gap)}` : 'Лидер по капиталу'}</p>${good.map(t => `<p><b class="positive">Работает:</b> ${t}</p>`).join('')}${bad.map(t => `<p><b class="negative">Мешает:</b> ${t}</p>`).join('')}</div>`;
  }

  function compare(ctx) {
    const list = ctx.list().filter(c => last(c) > 0);
    if (list.length < 2) return `<div class="panel empty"><p>Для сравнения нужны две компании, и в каждой хотя бы один завершённый цикл. Сейчас готово: ${list.length}.</p><button class="primary-btn" data-go="companies">Перейти к компаниям</button></div>`;
    const common = Math.min(...list.map(last));
    const n = stage && stage <= common ? stage : common;
    const all = list.map(c => totals(c, n)), full = all.filter(t => t.complete);
    const best = full.length ? full.reduce((a, b) => b.capital > a.capital ? b : a) : null;
    const rows = [['Капитал','capital',1,ctx.money],['Выручка','revenue',1,ctx.money],['Прибыль за всё время','profit',1,ctx.money],['Маржа','margin',1,v => v.toFixed(1) + '%'],['Убыточные циклы','losses',-1,ctx.num],['Зарплаты','wages',-1,ctx.money],['Содержание цехов','upkeep',-1,ctx.money],['Сырьё, производство, доставка','supply',-1,ctx.money],['Товар на складе','stock',-1,ctx.money],['Цена к рыночной','markup',0,v => v ? Math.round(v * 100) + '%' : 'нет продаж']];
    const body = rows.map(([label, k, dir, fmt]) => {
      const vals = full.map(t => t[k]), top = dir > 0 ? Math.max(...vals) : Math.min(...vals);
      const differs = new Set(vals).size > 1;
      return `<tr><td>${label}</td>${all.map(t => !t.complete && k !== 'capital' ? '<td>нет данных</td>' : `<td class="${dir && differs && t.complete && t[k] === top ? 'best' : ''}">${fmt(t[k] ?? 0)}</td>`).join('')}</tr>`;
    }).join('');
    return `<div class="section-head"><div><h2>Что работает, а что нет</h2><p>Все компании сравниваются за одинаковое число циклов на одном и том же рынке.</p></div><div class="field"><label for="cmpStage">Сравнить после цикла</label><select id="cmpStage">${Array.from({length: common}, (_, i) => `<option ${i + 1 === n ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></div></div>
      <div class="panel">${ctx.panelHead('Капитал по циклам')}${chart(ctx, list)}</div>
      <div class="panel">${ctx.panelHead('Показатели', 'Лучшее значение в строке подсвечено')}<div class="table-wrap"><table><thead><tr><th></th>${all.map(t => `<th>${ctx.esc(t.name)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div></div>
      ${full.length > 1 ? `<div class="grid two-col">${full.map(t => verdict(ctx, t, best, full)).join('')}</div>` : '<div class="notice">Выводы появятся, когда подробная статистика будет хотя бы у двух компаний. Она записывается только для циклов, сыгранных после обновления.</div>'}`;
  }

  function bind(ctx) {
    const root = document.querySelector('#pageContent');
    root.querySelector('#newCompany')?.addEventListener('submit', e => {
      e.preventDefault();
      ctx.create(root.querySelector('#ncName').value, root.querySelector('#ncPlan').value);
    });
    root.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => ctx.open(b.dataset.open)));
    root.querySelectorAll('[data-remove]').forEach(b => b.addEventListener('click', () => ctx.remove(b.dataset.remove)));
    root.querySelector('#cmpStage')?.addEventListener('change', e => { stage = Number(e.target.value); ctx.rerender(); });
  }
  window.FinCrashCompanies = {companies, compare, bind, MAX};
})();
