'use strict';
const Bunkro = (() => {
  const labels = {
    restored:'Утерянное досье',chief: 'Архитектор',
    original: 'Первоисточник',
    developer: 'Разработчик',
    enemy: 'Враг государства',
    alibi: 'Двойное алиби',
    witness: 'Свидетель истории',
    first: 'Первый свидетель',
    winter: 'Зимнее дело',
    informant: 'Информатор',
  };
  const jobs = { chief: 'Главный разработчик', original: 'Основатель', developer: 'Разработчик' };
  const seals = {
    restored:'IDENTITY RESTORED',chief: 'FOUNDER',
    original: 'ORIGINAL',
    developer: 'DEV',
    enemy: 'MOST WANTED',
    alibi: 'WANTED',
    witness: 'WITNESS',
    first: 'FIRST CASE',
    winter: 'WINTER',
    informant: 'INFORMANT',
  };
  const titles = [
    'Личная аудиенция',
    'Свержение власти',
    'Так было задумано',
    'Обмануть систему',
    'Он знает код',
    'У истоков',
    'Ученик превзошёл учителя',
    'Первоисточник',
    'Подмена оригинала',
    'Авторский надзор',
    'Свидетель истории',
    'Государственный переворот',
    'Двойное алиби',
    'Служебное расследование',
    'Коллегиальное решение',
    'Враг государства',
  ];
  const achievements = [
    'Завершить раунд с основателем',
    'Победить основателя за мирного',
    'Проиграть основателю за мирного',
    'Победить основателя за импостера',
    'Проиграть основателю за импостера',
    'Сыграть с автором оригинала',
    'Победить автора за мирного',
    'Проиграть автору за мирного',
    'Победить автора за импостера',
    'Проиграть автору за импостера',
    'Завершить матч с обоими',
    'Победить обоих за мирного',
    'Победить обоих за импостера',
    'Проиграть обоим за импостера',
    'Оба проголосовали за ваше изгнание',
    'Открыть первые 15 дел',
  ];
  const num = (n) => String(n).padStart(6, '0');
  const dialog = document.createElement('dialog');
  dialog.id = 'archive65';
  document.body.append(dialog);
  const btn65 = (v, t) => `<button class="alt" data-cmd="${v}">${t}</button>`;
  const tel = '<a href="https://t.me/bunkro">Показания разработчика ↗</a>';
  function about() {
    dialog.innerHTML = `<small>BUNKRO · 07</small><h2>Материалы дела</h2><p>10 декабря 2026 года @fexoz передал основу «Кто импостер?» будущему основателю Bunkro. Всё началось с одного HTML-файла.</p><p><b>@awukr</b> · основатель и главный разработчик<br><b>@fexoz</b> · разработчик и автор оригинала</p>${tel}<p><a href="https://github.com/Slavashirinyan/imposter-game">Исходный код игры ↗</a></p><p>Версия · ${esc(window.NativeLAN?.version?.() || '0.5.5-beta.6')}</p>${btn65('close', 'Закрыть')}`;
    dialog.showModal();
  }
  let pending = false,
    current = null;
  async function api(act, more = {}) {
    if (pending) return;
    if (!Identity.profile()?.linked) {
      toast('Сначала привяжите Google в досье');
      return;
    }
    pending = true;
    let key = Identity.token();
    if (!dialog.open) {
      dialog.innerHTML = '<h3>Открываем архив…</h3>' + btn65('close', 'Закрыть');
      dialog.showModal();
    }
    try {
      const response = await fetch(ONLINE_BASE + '/api/v6/social', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'archive', act, ...more }),
        signal: AbortSignal.timeout(12000),
      });
      const { data: a, msg, link } = await response.json();
      if (!dialog.open || key !== Identity.token()) return;
      if (!a) throw Error(msg || 'Архив недоступен. Проверьте подключение и версию сервера.');
      current = a;
      if (['promo', 'equip', 'list'].includes(act)) Identity.refresh().catch(() => {});
      const select = (k, v) => `<option value="${k}" ${k === a.selection ? 'selected' : ''}>${v}</option>`;
      dialog.innerHTML = `<div class="ch"><h2>Архив</h2>${btn65('close', '×')}</div>
 ${msg ? '<p class="receipt">' + esc(msg) + '</p>' : ''}
 <div class="collect65" data-style="${esc(a.frame || '')}">${Identity.portrait(Identity.profile())}<div><b translate="no">${esc(Identity.profile().nickname)}</b><br>${esc(Identity.profile().title || jobs[a.role] || labels[a.frame] || 'Детектив')}<br>${a.role === 'original' ? 'Разработчик · № 001' : a.role === 'chief' ? 'Основатель · № 000' : ''} ${esc(a.signature || '')}</div></div>
 <h3>Telegram</h3>
 ${a.linked ? 'Подключён · ' + tel + btn65('unlink', 'Отвязать') : a.pending ? '<p>Ваш Telegram? ' + esc(a.pending.name) + '</p>' + btn65('confirm', 'Подтвердить привязку') + btn65('unlink', 'Отклонить') : link ? '<a href="' + esc(link) + '">Открыть бота ↗</a><p>Нажмите «Запустить», подтвердите в боте, вернитесь и обновите архив. Ссылка действует пять минут.</p>' : btn65('link', 'Подключить Telegram')}
 ${btn65('list', 'Обновить архив')}
 <details open><summary>Коды допуска</summary><input id="code65" placeholder="Введите код" maxlength="32" autocomplete="off">${btn65('promo', 'Активировать')}</details>
 <details><summary>Оформление и приватность</summary>
 <p>В коллекции · ${
   a.items
     .filter((k) => !/^a\d+$/.test(k))
     .map((k) =>
       esc(
         labels[k] ||
           {
             title: 'Под подозрением',
             collector: 'Коллекционер',
             avatar: 'Портрет № 8',
             seal: 'Печать ARCHIVE',
           }[k] ||
           k,
       ),
     )
     .join(' · ') || 'Пока пусто'
 }</p>
 <label>Рамка<select id="equip65">${
   select('', 'Авто') +
   select('plain', 'Бумага') +
   Object.keys(labels)
     .filter((k) => a.items.includes(k))
     .map((k) => select(k, labels[k]))
     .join('')
 }</select></label>${btn65('equip', 'Применить к следующему входу')}
 ${a.role ? `<label>Игровая подпись<input maxlength="24" id="sig65" value="${esc(a.signature)}"></label><label><input type="checkbox" id="hide65" ${a.hidden ? 'checked' : ''}> Инкогнито до итогов партии</label>` : ''}
 <label><input id="notify65" type="checkbox" ${a.notify === 0 ? '' : 'checked'}> Уведомления бота</label>${btn65('privacy', 'Сохранить')}</details>
 <details><summary>Особые обстоятельства · ${titles.filter((_, i) => a.items.includes('a' + i)).length}/16</summary>
 ${titles.map((t, i) => (a.items.includes('a' + i) ? '<p>★ ' + t + '<br><small>' + achievements[i] + '</small></p>' : '<p>№ ' + (i + 1) + ' · Засекречено</p>')).join('')}</details>
 <details><summary>Совместные дела</summary>${a.cases.map((x) => '<p>№ ' + num(x.num) + ' · ' + new Date(x.at).toLocaleDateString() + '</p>').join('') || 'Записей пока нет'}</details>
 <details><summary>Почта и награды</summary>${a.items
   .filter((x) => !/^a\d+$/.test(x))
   .map((k) =>
     esc(
       labels[k] ||
         { collector: 'Коллекционер', seal: 'Печать отдела', avatar: 'Портрет', title: 'Под подозрением' }[k] ||
         k,
     ),
   )
   .join(' · ')}${a.log.map((x) => '<p>' + esc(x.reason) + ' · ' + x.delta + ' XP</p>').join('')}</details>
 <details><summary>Помощь следствию · ${a.bugs}</summary>${[1, 3, 5, 10, 25, 50].map((k, i) => '<p>' + (a.bugs >= k ? '★ ' : '') + k + ' · ' + ['Следствие благодарит', 'Острый глаз', 'Внештатный сотрудник', 'Бюро расследований', 'Отдел внутренних расследований', 'Вам зарплату не предлагали?'][i] + '</p>').join('')}
 <textarea id="bug65" rows="4" maxlength="850" placeholder="Что случилось? Как повторить? Не указывайте пароли или токены."></textarea>${btn65('bug', 'Сообщить об ошибке')}${a.tickets.map((t) => '<p>№ ' + t.id + ' · ' + esc(t.status) + '<br>' + esc(t.reply || '') + '</p>').join('')}</details>`;
      dialog.scrollTop = 0;
    } catch (e) {
      dialog.innerHTML =
        '<p>' + esc(e.message) + '</p>' + btn65('list', 'Повторить') + btn65('close', 'Закрыть');
    } finally {
      pending = false;
    }
  }
  dialog.onclick = (e) => {
    const act = e.target.dataset.cmd;
    if (!act) return;
    if (act === 'close') return dialog.close();
    if (act === 'unlink' && !confirm('Отменить привязку Telegram?')) return;
    const bug = $('#bug65')?.value?.trim();
    if (act === 'bug' && (!bug || bug.length < 8)) return $('#bug65').focus();
    api(act, {
      nonce: current?.pending?.nonce,
      code: $('#code65')?.value,
      frame: $('#equip65')?.value,
      hidden: $('#hide65')?.checked,
      notify: $('#notify65')?.checked,
      signature: $('#sig65')?.value,
      body:
        act === 'bug'
          ? 'Bunkro 7 · ' + (window.NativeLAN?.downloadApk ? 'Android' : 'Windows') + ' · ' + bug
          : undefined,
    });
  };
  const audio = Object.fromEntries(
    ['stamp', 'paper', 'click'].map((n) => [n, new Audio('case/' + n + '.ogg')]),
  );
  function play(k) {
    if (document.hidden) return;
    const a = audio[k];
    a.volume = Number($('#fxVolume').value) / 100;
    a.currentTime = 0;
    a.play().catch(() => {});
    if (k === 'stamp' && $('#vibe').checked) window.NativeLAN?.haptic?.();
  }
  function splash() {
    if (readCase('intro65', '1') !== '1' || motionOff()) return;
    const s = document.createElement('button');
    s.id = 'intro65';
    s.innerHTML =
      '<img src="case/mark.png" alt=""><strong>BUNKRO</strong><small>Нажмите, чтобы пропустить</small>';
    document.body.append(s);
    s.onclick = () => s.remove();
    setTimeout(() => {
      if (s.isConnected) play('stamp');
    }, 380);
    setTimeout(() => s.remove(), 1450);
  }
  const seen = new Set();
  let prev = new Map(),
    phase = '',
    active = null;
  const reduced = () =>
    !$('#motion65Setting').checked || motionOff() || ['off', 'eco'].includes($('#glow6').value);
  function cancel() {
    active?.abort();
    active = null;
  }
  function animate(entries, number, exit = false) {
    cancel();
    active = new AbortController();
    const sig = active.signal;
    const layer = document.createElement('div');
    layer.id = 'theatre65';
    document.body.append(layer);
    const pair = entries.length === 2,
      short = $('#glow6').value === 'dim',
      enemy = entries[0].k === 'enemy';
    const duration = exit ? 1310 : pair ? 4780 : enemy ? 1700 : 2040;
    const after = (ms, fn) =>
      setTimeout(() => {
        if (!sig.aborted) fn();
      }, ms);
    let returning = false;
    const hide = () =>
      !returning &&
      document.querySelectorAll('.roster [data-special]').forEach((e) => {
        if (entries.some((p) => p.id === e.dataset.player)) e.style.visibility = 'hidden';
      });
    sig.addEventListener('abort', () => {
      layer.remove();
      document.querySelectorAll('.roster [data-special]').forEach((e) => (e.style.visibility = ''));
    });
    const overlay = document.createElement('div');
    overlay.className = 'veil65';
    layer.append(overlay);
    overlay.animate(
      [
        { opacity: 0 },
        { opacity: short ? 0.35 : 0.8, offset: 0.18 },
        { opacity: short ? 0.35 : 0.8, offset: 0.77 },
        { opacity: 0 },
      ],
      { duration, fill: 'both' },
    );
    const W = innerWidth,
      H = innerHeight,
      center = H * 0.48;
    const flying = entries.map((p, i) => {
      let el = document.createElement('article');
      el.className = 'flight65';
      el.dataset.style = p.k;
      const w = pair ? Math.min(164, W * 0.42) : Math.min(406, W * 0.91),
        h = pair ? (H <= 430 ? 185 : 204) : 133;
      const x = pair ? W / 2 + (p.k === 'chief' ? -1 : 1) * w * 0.548 : W / 2;
      Object.assign(el.style, {
        width: w + 'px',
        height: h + 'px',
        left: x - w / 2 + 'px',
        top: center - h / 2 + 'px',
      });
      el.innerHTML = `${Identity.portrait(p.card)}<div><strong translate="no">${esc(p.name)}</strong><small>${esc(p.card?.title || jobs[p.k] || labels[p.k])}</small></div><b>${exit ? { chief: 'ДЕЛО ЗАКРЫТО', original: 'В АРХИВ', enemy: 'СКРЫЛСЯ' }[p.k] || 'ВЫХОД' : seals[p.k]}</b>`;
      el.classList.toggle('dual', pair);
      layer.append(el);
      const pos = (r) =>
        `translate(${r.left + r.width / 2 - x}px,${r.top + r.height / 2 - center}px) scale(${r.width / w},${r.height / h})`;
      const start = pos(p.rect),
        end = 'rotate(' + (pair ? (p.k === 'chief' ? -3 : 3) : p.k === 'original' ? 2 : -1) + 'deg)';
      if (pair) {
        const dest = entries[1].rect;
        el.animate(
          [
            { transform: start },
            {
              transform: pos({
                ...dest,
                left: dest.left + (i ? 12 : -12),
                top: dest.top - (i ? 0 : 22),
                width: dest.width,
                height: dest.height,
              }),
              offset: 0.48,
            },
            { transform: end },
          ],
          { duration: 1200, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'both' },
        );
      } else
        el.animate(
          [
            { transform: start, opacity: exit ? 1 : 0.45 },
            {
              transform:
                p.k === 'original'
                  ? 'translateX(-9%) rotate(-5deg)'
                  : p.k === 'enemy'
                    ? 'scale(1.06)'
                    : 'translateY(-7px)',
              offset: 0.75,
            },
            { transform: end, opacity: 1 },
          ],
          { duration: exit ? 260 : 460, easing: 'ease-out', fill: 'both' },
        );
      const impact = pair ? 1380 + i * 280 : exit ? 445 : 680;
      el.lastElementChild.style.opacity = 0;
      after(impact, () => strike(el.lastElementChild, el));
      after(duration - (pair ? 780 : 440), () => {
        el.getAnimations().forEach((a) => a.cancel());
        const target = document.querySelector('.roster [data-player="' + p.id + '"]');
        const dest = exit || !target ? 'translateX(-120vw) rotate(-8deg)' : pos(target.getBoundingClientRect());
        el.animate([{ transform: end }, { transform: dest }], {
          duration: pair ? 780 : 440,
          easing: 'cubic-bezier(.55,0,.18,1)',
          fill: 'both',
        });
        if (!exit)
          el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.68 }, { opacity: 0 }], {
            duration: pair ? 780 : 440,
            fill: 'both',
          });
      });
      return el;
    });
    function strike(seal, card) {
      play('stamp');
      seal.style.opacity = '1';
      seal.animate(
        [
          { transform: 'rotate(-11deg) scale(1.65)', opacity: 0 },
          { transform: 'rotate(-7deg) scale(.94)', opacity: 1, offset: 0.32 },
          { transform: 'rotate(-7deg)' },
        ],
        { duration: 160 },
      );
      card.animate(
        [
          { translate: '0 0' },
          { translate: '1px 7px' },
          { translate: '-2px -3px' },
          { translate: '0 2px' },
          { translate: '0 0' },
        ],
        { duration: 176 },
      );
    }
    play('paper');
    after(pair ? 1240 : exit ? 300 : 530, () => play('click'));
    if (pair) {
      const sign = document.createElement('div');
      sign.className = 'joint65';
      sign.innerHTML = `<strong>Два имени. Одно дело.</strong><i></i><b>ДЕЛО № <span>000000</span></b>`;
      layer.append(sign);
      sign.classList.toggle('jubilee', number % 100 === 0);
      after(1100, () => sign.classList.add('opened'));
      after(1920, () => {
        sign.classList.add('thread');
        play('click');
      });
      after(2490, () => {
        strike(sign.lastElementChild, layer);
        for (let i = 0; i < 14; i++)
          after(
            i * 47,
            () => (sign.querySelector('span').textContent = num(Math.round(number * (1 - (1 - i / 13) ** 3)))),
          );
      });
      after(3670, () => sign.classList.remove('opened'));
    }
    if (!exit) {
      hide();
      const ob = new MutationObserver(hide);
      ob.observe(app, { childList: true, subtree: true });
      sig.addEventListener('abort', () => ob.disconnect());
    }
    after(duration - 280, () => {
      returning = true;
      play('paper');
      if (!exit)
        for (const p of entries) {
          const target = document.querySelector('.roster [data-player="' + p.id + '"]');
          if (target) {
            target.style.visibility = '';
            target.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 265 });
          }
        }
    });
    after(duration, cancel);
  }
  function scene() {
    if (!online || V?.phase !== 'lobby' || Lesson.active) {
      cancel();
      prev.clear();
      phase = V?.phase || '';
      return;
    }
    const list = new Map();
    for (const p of V.players) {
      const el = document.querySelector('.roster [data-player="' + Number(p.id) + '"]'),
        card = p.card;
      if (!el || !p.on || !card) continue;
      const k = card.style || card.team;
      if (!Object.hasOwn(labels, k)) continue;
      el.dataset.style = k;
      el.dataset.special = k;
      el.querySelector('small').textContent = (card.title || jobs[k] || labels[k]) + ' · Ур. ' + card.level;
      if (!el.querySelector('.badge65')) {
        const b = document.createElement('b');
        b.className = 'badge65';
        b.textContent = seals[k];
        el.append(b);
      }
      list.set(String(p.id), { id: String(p.id), name: p.name, k, card, rect: el.getBoundingClientRect() });
    }
    const change = [...list.values()].filter((x) => !prev.has(x.id)),
      lost = [...prev.values()].filter((x) => !list.has(x.id));
    const both = [...list.values()]
      .filter((x) => ['chief', 'original'].includes(x.card.team))
      .map((x) => ({ ...x, k: x.card.team }))
      .sort(
        (a, b) =>
          Number(prev.has(b.id)) - Number(prev.has(a.id)) ||
          Number(a.id === String(V.latest)) - Number(b.id === String(V.latest)),
      );
    const n = +V.caseNo;
    if (!reduced() && !document.hidden && innerHeight > 320) {
      if (both.length === 2 && Number.isSafeInteger(n) && n > 0 && !seen.has(n)) {
        seen.add(n);
        animate(both, n);
      } else if (lost.length && phase === 'lobby') animate([lost[0]], 0, true);
      else if (change.length && phase !== 'end' && !active && !(both.length === 2 && seen.has(n)))
        animate([change[0]], 0);
    }
    prev = list;
    phase = 'lobby';
  }
  for (const key of ['intro65', 'motion65']) {
    const el = $('#' + key + 'Setting');
    el.checked = readCase(key, '1') === '1';
    el.onchange = () => saveCase(key, el.checked ? '1' : '0');
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && dialog.open && dialog.querySelector('a[href*="start=link_"]')) api('list');
  });
  window.addEventListener('resize', cancel);
  document.addEventListener('visibilitychange', cancel);
  setTimeout(splash, 0);
  return { about, open: () => api('list'), scene, labels, jobs };
})();
