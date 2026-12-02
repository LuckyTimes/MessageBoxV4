const { document, window, location } = globalThis;
const stages = [
  [
    'Навигация и роли',
    'Кабинет, с которого понятно начать',
    'Один обзор, задачи по роли и прямые переходы к работе.',
    'Роль меняет доступные задачи. Все переходы имеют понятный возврат; неизвестный адрес не оставляет пользователя в техническом экране.',
  ],
  [
    'Поиск и выдача',
    'Нужное пространство — без лишних шагов',
    'Город и время на первом плане. Дополнительные условия раскрываются по запросу.',
    'Первая карточка видна на 1280×900. Запрос сохраняется после reload; фильтры сбрасываются явно; гость не видит стоимость аренды.',
  ],
  [
    'Комната и бронирование',
    'От выбора комнаты к подтверждению',
    'Интервал и часовой пояс переходят из поиска. Стоимость требует явного подтверждения.',
    'Дата и длительность сохранены. При изменении цены требуется новое согласие; ошибка связи допускает безопасный повтор с тем же ключом на настоящем API.',
  ],
  [
    'Календарь и действия',
    'Весь день перед глазами',
    'Брони, обслуживание и ручные блокировки различимы. Детали открываются рядом.',
    'Выбранное событие видно сразу. Панель получает фокус, закрывается Escape и возвращает фокус. Пустая ячейка не обещает доступность.',
  ],
  [
    'Редактор и публикация',
    'Готовность к публикации без догадок',
    'Сохранение и публикация — разные действия. Каждая недостающая настройка объяснена.',
    'Ошибка сохранения не стирает ввод. Черновик заметен; чек-лист ведёт к нужному полю. Несохранённые изменения защищены при переходе.',
  ],
  [
    'Администрирование',
    'Точный контроль, безопасные действия',
    'Список и редактор связаны; изменение видно в контексте выбранного пользователя.',
    'Список фильтруется, выбранный пользователь назван в подтверждении. Причина обязательна; отказ и Escape не меняют данные.',
  ],
];
const $ = (s) => document.querySelector(s);
let step = 1,
  role = 'practitioner',
  dirty = false,
  price = 1200;
const search = JSON.parse(
  sessionStorage.getItem('takeroom-audit-search') ||
    '{"city":"Москва","date":"2026-11-05T10:00","duration":"60","equipment":false}',
);
function button(text, action, cls = '') {
  return (
    '<button type="button" class="' + cls + '" data-action="' + action + '">' + text + '</button>'
  );
}
function notify(text) {
  $('#toast').textContent = text;
  $('#toast').style.display = 'block';
  setTimeout(() => ($('#toast').style.display = 'none'), 3500);
}
function dialog(html) {
  $('#dialog-content').innerHTML = html;
  $('#dialog').showModal();
}
function storeSearch() {
  sessionStorage.setItem('takeroom-audit-search', JSON.stringify(search));
}
function render() {
  const s = stages[step - 1];
  $('#step').textContent = 'ЭТАП ' + String(step).padStart(2, '0') + ' / 06';
  $('#title').textContent = s[1];
  $('#subtitle').textContent = s[2];
  $('#acceptance').textContent = s[3];
  $('#stages').innerHTML = stages
    .map(
      (s, i) =>
        '<a ' +
        (i + 1 === step ? 'class="active" aria-current="step"' : '') +
        ' href="#stage-' +
        (i + 1) +
        '"><span>0' +
        (i + 1) +
        '</span>' +
        s[0] +
        '</a>',
    )
    .join('');
  $('#view').innerHTML = [home, results, booking, calendar, editor, admin][step - 1]();
  renderGallery();
  if (step === 3) {
    paintRange();
    $('#title').textContent =
      publicView === 'location'
        ? 'Локация: комнаты и свободное время'
        : 'Комната: выберите время аренды';
  }
}
function home() {
  const labels =
    role === 'owner'
      ? ['Локации', 'Заявки на связь', 'Брони сегодня']
      : role === 'admin'
        ? ['Аккаунты', 'Справочники', 'Вопросы доступа']
        : role === 'guest'
          ? ['Площадки', 'Мастера', 'Как арендовать']
          : ['Ближайшая аренда', 'Мой профиль', 'Связи с площадками'];
  return (
    '<div class="grid">' +
    labels
      .map(
        (x, i) =>
          '<article class="card"><span class="badge neutral">Демо · ' +
          { guest: 'Гость', owner: 'Хозяин', admin: 'Администратор', practitioner: 'Мастер' }[
            role
          ] +
          '</span><h3 style="margin-top:20px">' +
          x +
          '</h3><p class="metric">' +
          (role === 'guest' ? ['03', '03', '→'][i] : ['05 ноября', 'Готов к работе', '2'][i]) +
          '</p><p class="muted">' +
          [
            'Север · Тверская, Москва',
            'Все обязательные сведения заполнены',
            'Перейдите к нужному рабочему сценарию',
          ][i] +
          '</p>' +
          button(
            'Открыть →',
            'go-' + (i === 0 ? (role === 'owner' ? 4 : role === 'admin' ? 6 : 2) : i === 1 ? 5 : 6),
          ) +
          '</article>',
      )
      .join('') +
    '</div><div class="panel"><h2>Быстрые действия</h2><div class="row">' +
    button('Найти комнату', 'go-2') +
    button('Открыть календарь', 'go-4', 'secondary') +
    button('Проверить 404', 'notfound', 'secondary') +
    '</div></div>'
  );
}
function results() {
  return (
    '<form id="search" class="panel searchbar"><label>Город<select name="city"><option>Москва</option><option>Казань</option></select></label><label>Начало аренды<input type="datetime-local" name="date" required value="' +
    search.date +
    '"></label><label>Длительность<select name="duration"><option value="60">1 час</option><option value="90">1 час 30 минут</option><option value="120">2 часа</option></select></label><button>Найти комнату</button></form><div class="resultbar"><div class="row"><span class="chip" id="search-summary">' +
    search.city +
    ' · ' +
    search.duration +
    ' мин · Europe/Moscow</span>' +
    button('Оборудование' + (search.equipment ? ' · 1' : ''), 'filters', 'secondary') +
    '</div>' +
    button('Сбросить', 'reset', 'secondary') +
    '</div><div class="resultbar"><h2 id="result-count">' +
    (search.city === 'Казань' ? '0' : search.equipment ? '2' : '3') +
    ' подходящих пространства</h2><span class="muted">Порядок по дате создания</span></div><div class="grid" id="cards">' +
    (search.city === 'Казань'
      ? '<div class="panel"><h3>Пока нет подходящих комнат</h3><p>Попробуйте другой город или снимите условия.</p>' +
        button('Сбросить фильтры', 'reset') +
        '</div>'
      : ['Кабинет массажа', 'Универсальный кабинет', 'Светлый кабинет']
          .slice(0, search.equipment ? 2 : 3)
          .map(
            (x, i) =>
              '<article class="card"><div class="roomicon" aria-hidden="true">▧</div><span class="badge">Демо: доступно в выбранное время</span><h3 style="margin-top:14px">' +
              x +
              '</h3><p>' +
              ['Север · Тверская', 'Север · Арбат', 'Баланс · Покровка'][i] +
              '</p><p class="muted">Москва · ' +
              ['Тверская, 8', 'Арбат, 12', 'Покровка, 10'][i] +
              '<br>Массажный стол · рабочий свет</p><footer><span class="price">' +
              (role === 'guest'
                ? 'Вход для аренды'
                : ((1200 + i * 100) * Number(search.duration)) / 60 +
                  ' ₽ <small>/ весь период</small>') +
              '</span>' +
              button('Подробнее', 'room-' + i) +
              '</footer></article>',
          )
          .join('')) +
    '</div><p>' +
    button('Смотреть календарь локации', 'location-calendar', 'secondary') +
    '</p><p class="muted">Доступность и цены здесь — иллюстрация. В продукте их подтверждает сервер.</p>'
  );
}

const demoRooms = ['Кабинет массажа', 'Кабинет косметологии', 'Универсальный кабинет'];
let publicView = 'room';
let selectedRoom = Number(search.room || 0);
let calendarDate = search.date.slice(0, 10);
let selectionAnchor = null;
let dragStart = null;
let suppressSlotClick = false;
function clockTime(minutes) {
  return (
    String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
  );
}
function offsetDate(date, days) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
function roomEvents(room, date) {
  const shift = Number(date.slice(-2)) % 2 ? 0 : 60;
  const start = [600, 720, 840][room] + shift;
  return [
    { start, end: start + 60, type: 'busy', label: 'Занято' },
    { start: start + 60, end: start + 90, type: 'service', label: 'Обслуживание' },
    {
      start: [900, 1020, 540][room],
      end: [960, 1080, 630][room],
      type: 'blocked',
      label: 'Недоступно',
    },
  ];
}
function slotState(room, date, minute) {
  return roomEvents(room, date).find((e) => minute >= e.start && minute < e.end);
}
function currentRange() {
  const [date, time] = search.date.split('T');
  const [h, m] = time.split(':').map(Number);
  return { room: selectedRoom, date, start: h * 60 + m, end: h * 60 + m + Number(search.duration) };
}
function rangeIssue(range) {
  if (range.end - range.start < 60)
    return 'Минимальная аренда — 60 минут. Выберите более длинный интервал.';
  if (range.start < 540 || range.end > 1260) return 'Выберите время в пределах 09:00–21:00.';
  if (roomEvents(range.room, range.date).some((e) => range.start < e.end && range.end > e.start))
    return 'В выбранный интервал попадает занятое или недоступное время. Выберите свободный участок.';
  if (roomEvents(range.room, range.date).some((e) => range.end < e.end && range.end + 30 > e.start))
    return 'После аренды нужно 30 минут обслуживания. Выберите более раннее окончание.';
  return '';
}
function bookingSummary() {
  const range = currentRange(),
    issue = rangeIssue(range);
  return (
    '<h2>Ваша аренда</h2><strong>' +
    demoRooms[selectedRoom] +
    '</strong><dl><dt>Начало</dt><dd>' +
    search.date.replace('T', ' · ') +
    '</dd><dt>Окончание</dt><dd>' +
    clockTime(range.end) +
    '</dd><dt>Длительность</dt><dd>' +
    search.duration +
    ' минут</dd><dt>Часовой пояс</dt><dd>Москва (UTC+3)</dd></dl>' +
    '<div class="total"><span id="quote">' +
    (role === 'guest' ? 'Войдите для просмотра цены' : (price * Number(search.duration)) / 60) +
    '</span>' +
    (role === 'guest' ? '' : ' ₽ <small class="muted">за весь период</small>') +
    '</div>' +
    '<div id="booking-state" role="status">' +
    (issue
      ? '<div class="alert">' + issue + '</div>'
      : '<p class="selection-ready">✓ Интервал свободен в демо</p>') +
    '</div>' +
    '<button type="button" data-action="confirm" class="fullwidth" ' +
    (issue ? 'disabled' : '') +
    '>' +
    (role === 'guest' ? 'Войти и продолжить' : 'Подтвердить аренду') +
    '</button>' +
    '<p class="muted">Оплата через TakeRoom не производится. Доступность повторно проверяется при подтверждении.</p>' +
    '<details class="scenario-tools"><summary>Проверить особые состояния</summary><div class="row">' +
    button('Цена изменилась', 'price', 'secondary') +
    button('Интервал занят', 'busy', 'secondary') +
    button('Ошибка связи', 'network', 'secondary') +
    '</div></details>'
  );
}
function publicCalendar() {
  const columns =
    publicView === 'location'
      ? demoRooms.map((name, room) => ({ name, room, date: calendarDate }))
      : Array.from({ length: 7 }, (_, i) => ({
          name: new Intl.DateTimeFormat('ru-RU', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            timeZone: 'UTC',
          }).format(new Date(offsetDate(calendarDate, i) + 'T12:00:00Z')),
          room: selectedRoom,
          date: offsetDate(calendarDate, i),
        }));
  let cells =
    '<div class="time-axis column-title">Время</div>' +
    columns
      .map(
        (c) =>
          '<div class="column-title">' +
          c.name +
          (publicView === 'location'
            ? '<button type="button" data-action="room-' +
              c.room +
              '" class="room-link">Открыть комнату ↗</button>'
            : '') +
          '</div>',
      )
      .join('');
  for (let minute = 540; minute < 1260; minute += 15) {
    cells +=
      '<div class="time-axis ' +
      (minute % 60 === 0 ? 'hour-mark' : '') +
      '">' +
      clockTime(minute) +
      '</div>';
    for (const c of columns) {
      const event = slotState(c.room, c.date, minute),
        kind = event?.type || 'free';
      const label = event
        ? minute === event.start
          ? event.label
          : ''
        : minute % 60 === 0
          ? 'Свободно'
          : '';
      cells +=
        '<button type="button" class="time-slot ' +
        kind +
        '" data-room="' +
        c.room +
        '" data-date="' +
        c.date +
        '" data-minute="' +
        minute +
        '" data-kind="' +
        kind +
        '" aria-label="' +
        c.name +
        ', ' +
        c.date +
        ', ' +
        clockTime(minute) +
        '–' +
        clockTime(minute + 15) +
        ', ' +
        (event?.label || 'свободно') +
        '" aria-pressed="false" ' +
        (event ? 'aria-disabled="true"' : '') +
        '>' +
        label +
        '</button>';
    }
  }
  return (
    '<div class="availability-controls"><div class="row">' +
    button('←', 'calendar-prev', 'secondary') +
    '<label>Дата<input id="availability-date" type="date" value="' +
    calendarDate +
    '"></label>' +
    button('→', 'calendar-next', 'secondary') +
    '</div><span class="muted">' +
    (publicView === 'location' ? 'День · комнаты по колонкам' : 'Неделя · один кабинет') +
    ' · Москва (UTC+3)</span></div>' +
    '<div class="availability-legend"><span class="free">Свободно</span><span class="busy">Занято</span><span class="service">Обслуживание</span><span class="blocked">Недоступно</span><span class="chosen">Ваш выбор</span></div>' +
    '<p class="selection-help" id="selection-help" role="status">Нажмите на начало, затем на последнюю четверть часа — или протяните мышью. Шаг 15 минут, минимум 1 час.</p>' +
    '<div class="availability-scroll" tabindex="0" aria-label="Расписание — прокрутка времени"><div class="availability-grid ' +
    (publicView === 'room' ? 'week-grid' : '') +
    '" style="--columns:' +
    columns.length +
    '">' +
    cells +
    '</div></div>'
  );
}
function booking() {
  return (
    '<p class="muted"><a href="#stage-2">← К результатам поиска</a> / <a href="#stage-3-location">Север · Тверская</a>' +
    (publicView === 'room' ? ' / ' + demoRooms[selectedRoom] : '') +
    '</p>' +
    '<div class="public-page-tabs"><a href="#stage-3-location" class="' +
    (publicView === 'location' ? 'active' : '') +
    '">Страница локации</a><a href="#stage-3-room" class="' +
    (publicView === 'room' ? 'active' : '') +
    '">Страница комнаты</a></div>' +
    '<div class="public-calendar-heading"><div><span class="eyebrow">ВЫБЕРИТЕ ВРЕМЯ ПРЯМО В КАЛЕНДАРЕ</span><h2>' +
    (publicView === 'location' ? 'Север · Тверская' : demoRooms[selectedRoom]) +
    '</h2><p class="muted">Тверская, 8 · Демо-расписание · часы 09:00–21:00</p></div>' +
    (publicView === 'room'
      ? '<label>Комната<select id="calendar-room">' +
        demoRooms
          .map(
            (r, i) =>
              '<option value="' +
              i +
              '" ' +
              (i === selectedRoom ? 'selected' : '') +
              '>' +
              r +
              '</option>',
          )
          .join('') +
        '</select>'
      : '') +
    '</div>' +
    '<div class="availability-layout"><section class="panel availability-panel">' +
    publicCalendar() +
    '</section><section class="panel summary" id="booking-panel">' +
    bookingSummary() +
    '</section></div>' +
    '<details class="panel"><summary>О площадке и условиях аренды</summary><p>Массажный стол · рабочий свет · тихое пространство. Минимум 1 час, максимум 24 часа. После аренды — 30 минут обслуживания.</p><p>В этом макете свободные интервалы демонстрационные. Реальных броней и запросов к API нет.</p></details>'
  );
}
function paintRange(range = currentRange(), preview = false) {
  document.querySelectorAll('.time-slot').forEach((el) => {
    const included =
      Number(el.dataset.room) === range.room &&
      el.dataset.date === range.date &&
      Number(el.dataset.minute) >= range.start &&
      Number(el.dataset.minute) < range.end;
    if (!el.hasAttribute('data-label')) el.dataset.label = el.textContent;
    el.textContent = el.dataset.label;
    const active = included && !rangeIssue(range);
    el.classList.toggle('chosen', active);
    el.classList.toggle('range-preview', active && preview);
    el.setAttribute('aria-pressed', String(active));
    if (active)
      el.textContent =
        Number(el.dataset.minute) === range.start
          ? clockTime(range.start) + '–' + clockTime(range.end)
          : '';
  });
}
function chooseRange(range) {
  const issue = rangeIssue(range);
  if (issue) {
    $('#selection-help').textContent = issue;
    notify(issue);
    $('#booking-state').innerHTML = '<div class="alert">' + issue + '</div>';
    $('#booking-panel [data-action=confirm]').disabled = true;
    paintRange();
    return false;
  }
  selectedRoom = range.room;
  price = 1200 + 100 * selectedRoom;
  search.room = range.room;
  search.date = range.date + 'T' + clockTime(range.start);
  search.duration = String(range.end - range.start);
  storeSearch();
  const scroll = $('.availability-scroll')?.scrollTop || 0;
  render();
  $('.availability-scroll').scrollTop = scroll;
  document
    .querySelector(
      '.time-slot[data-room="' +
        range.room +
        '"][data-date="' +
        range.date +
        '"][data-minute="' +
        range.start +
        '"]',
    )
    ?.focus({ preventScroll: true });
  $('#selection-help').textContent =
    'Выбрано: ' +
    demoRooms[range.room] +
    ' · ' +
    range.date +
    ' · ' +
    clockTime(range.start) +
    '–' +
    clockTime(range.end) +
    '. Нажмите ещё раз для изменения конца или начните новый выбор.';
  return true;
}
function slotRange(el) {
  return {
    room: Number(el.dataset.room),
    date: el.dataset.date,
    start: Number(el.dataset.minute),
    end: Number(el.dataset.minute) + 15,
  };
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('.time-slot');
  if (!el) return;
  if (suppressSlotClick) {
    suppressSlotClick = false;
    return;
  }
  const next = slotRange(el);
  if (el.dataset.kind !== 'free') {
    selectionAnchor = null;
    $('#selection-help').textContent = 'Это время недоступно: ' + el.getAttribute('aria-label');
    return;
  }
  if (selectionAnchor && selectionAnchor.room === next.room && selectionAnchor.date === next.date) {
    const range = {
      ...next,
      start: Math.min(selectionAnchor.start, next.start),
      end: Math.max(selectionAnchor.start, next.start) + 15,
    };
    chooseRange(range);
    selectionAnchor = null;
  } else {
    selectionAnchor = next;
    chooseRange({ ...next, end: next.start + 60 });
  }
});
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.time-slot');
  if (!el || e.pointerType !== 'mouse' || e.button !== 0 || el.dataset.kind !== 'free') return;
  dragStart = slotRange(el);
});
document.addEventListener('pointerover', (e) => {
  const el = e.target.closest('.time-slot');
  if (!dragStart || !el) return;
  const next = slotRange(el);
  if (next.room !== dragStart.room || next.date !== dragStart.date) return;
  paintRange(
    {
      ...next,
      start: Math.min(dragStart.start, next.start),
      end: Math.max(dragStart.start, next.start) + 15,
    },
    true,
  );
});
document.addEventListener('pointerup', (e) => {
  const el = e.target.closest('.time-slot'),
    start = dragStart;
  dragStart = null;
  if (!start || !el) return;
  const next = slotRange(el);
  if (next.room !== start.room || next.date !== start.date || next.start === start.start) {
    paintRange();
    return;
  }
  suppressSlotClick = true;
  selectionAnchor = null;
  chooseRange({
    ...next,
    start: Math.min(start.start, next.start),
    end: Math.max(start.start, next.start) + 15,
  });
  setTimeout(() => {
    suppressSlotClick = false;
  }, 0);
});
document.addEventListener('pointercancel', () => {
  dragStart = null;
  paintRange();
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'availability-date' && e.target.value) {
    calendarDate = e.target.value;
    selectionAnchor = null;
    render();
  }
  if (e.target.id === 'calendar-room') {
    selectedRoom = Number(e.target.value);
    price = 1200 + 100 * selectedRoom;
    search.room = selectedRoom;
    selectionAnchor = null;
    storeSearch();
    render();
  }
});

function calendar() {
  let cells = '';
  for (let h = 9; h < 14; h++) {
    cells += '<div>' + h + ':00</div>';
    for (let r = 0; r < 3; r++)
      cells +=
        '<div>' +
        (h === 10 && r === 0
          ? button('10:00 · Аренда Анны', 'event')
          : h === 11 && r === 0
            ? button('11:00 · Обслуживание', 'service', 'servicing')
            : h === 12 && r === 1
              ? button('12:00 · Ручной блок', 'block', 'blocked')
              : '<span class="muted">—</span>') +
        '</div>';
  }
  return (
    '<div class="panel"><div class="resultbar" style="margin-top:0"><div><h2>Север · Тверская</h2><span class="muted">05 ноября · время площадки: Москва (UTC+3)</span></div><div class="tabs">' +
    ['День', 'Неделя', 'Месяц']
      .map(
        (x, i) =>
          '<button class="secondary" data-action="calendar-mode" aria-pressed="' +
          (i === 0) +
          '">' +
          x +
          '</button>',
      )
      .join('') +
    '</div></div><p id="calendar-mode-description">День: комнаты по колонкам, время по вертикали.</p><div class="calendar"><div class="calhead">Время</div>' +
    ['Массаж', 'Косметология', 'Универсальный']
      .map((x) => '<div class="calhead">' + x + '</div>')
      .join('') +
    cells +
    '</div><p class="muted">Пустая ячейка означает отсутствие показанных событий. Доступность проверяется отдельно с учётом часов и ограничений.</p>' +
    button('Создать ручную блокировку', 'new-block', 'secondary') +
    '</div>'
  );
}
function editor() {
  return (
    '<div class="two"><form class="panel" id="editor"><div class="row"><h2>Кабинет массажа</h2><span class="badge neutral" id="save-state">Сохранено</span></div><div class="formgrid"><label class="full">Название<input id="room-name" name="name" required value="Кабинет массажа"></label><label class="full">Описание<textarea name="description">Тихий кабинет для индивидуальной практики.</textarea></label><label>Минимум, минут<input type="number" min="15" step="15" value="60"></label><label>Максимум, минут<input type="number" min="15" max="1440" step="15" value="1440"></label></div><div id="save-error"></div><div class="row" style="margin-top:24px"><button>Сохранить изменения</button>' +
    button('Имитировать ошибку', 'save-error', 'secondary') +
    '</div></form><section class="panel summary"><h2>Готовность к публикации</h2><ul class="checklist"><li>Название и описание</li><li>Локация опубликована</li><li>Оборудование выбрано</li><li>Расписание настроено</li><li>Условия аренды заполнены</li></ul><p class="muted">В рабочем продукте пункты рассчитываются сервером. Фото не требуется в текущем объёме.</p>' +
    button('Проверить название', 'focus-name', 'secondary') +
    '<div style="margin-top:14px">' +
    button('Опубликовать', 'publish', 'fullwidth') +
    '</div><p id="publication" role="status"></p></section></div>'
  );
}
function admin() {
  return (
    '<section class="panel"><div class="resultbar" style="margin-top:0"><h2>Аккаунты</h2><label>Поиск в демо-списке<input id="account-filter" placeholder="Имя или роль"></label></div><div id="account-list">' +
    ['Анна Морозова|Мастер', 'Студии Север|Хозяин', 'Мария Соколова|Мастер']
      .map((x) => {
        const [n, r] = x.split('|');
        return (
          '<div class="account-row" data-name="' +
          x.toLowerCase() +
          '"><strong>' +
          n +
          '</strong><span>' +
          r +
          '</span><span class="badge">Активен</span><button class="secondary" data-action="account" data-name="' +
          n +
          '">Открыть</button></div>'
        );
      })
      .join('') +
    '</div><p class="muted">3 демонстрационных аккаунта · Серверный поиск не подключён.</p></section>'
  );
}
function renderGallery() {
  const names = [
    [
      ['owner-_account.png', 'owner · /account'],
      ['practitioner-_account.png', 'practitioner · /account'],
      ['admin-_account.png', 'admin · /account'],
    ],
    [
      ['guest-_public_locations.png', 'guest · /public/locations'],
      ['guest-_public_practitioners.png', 'guest · /public/practitioners'],
    ],
    [
      [
        'practitioner-_rooms_9c48adda_0035_4c3a_a7f9_8e43ec5e7783_book.png',
        'practitioner · /rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/book',
      ],
      [
        'practitioner-_public_rooms_9c48adda_0035_4c3a_a7f9_8e43ec5e7783.png',
        'practitioner · /public/rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783',
      ],
    ],
    [
      [
        'owner-_locations_859d88b2_ad29_4b4c_943b_66151317e12f_calendar.png',
        'owner · /locations/859d88b2-ad29-4b4c-943b-66151317e12f/calendar',
      ],
      ['practitioner-_account_calendar.png', 'practitioner · /account/calendar'],
      [
        'practitioner-_rooms_9c48adda_0035_4c3a_a7f9_8e43ec5e7783_calendar.png',
        'practitioner · /rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/calendar',
      ],
    ],
    [
      [
        'owner-_rooms_9c48adda_0035_4c3a_a7f9_8e43ec5e7783_edit.png',
        'owner · /rooms/9c48adda-0035-4c3a-a7f9-8e43ec5e7783/edit',
      ],
      ['owner-_account_holding_edit.png', 'owner · /account/holding/edit'],
    ],
    [
      ['admin-_admin_catalogs_services.png', 'admin · /admin/catalogs/services'],
      ['admin-_admin_catalogs_equipment.png', 'admin · /admin/catalogs/equipment'],
      ['admin-_admin_accounts.png', 'admin · /admin/accounts'],
    ],
  ][step - 1];
  $('#gallery').innerHTML = names
    .map(
      ([p, n]) =>
        '<a href="/evidence/' +
        p +
        '" target="_blank" rel="noopener"><img loading="lazy" src="/evidence/' +
        p +
        '" alt="Исходный интерфейс: ' +
        n +
        '"><span>' +
        n +
        ' ↗</span></a>',
    )
    .join('');
}
function syncSearch() {
  if (step === 2) {
    $('#search [name=city]').value = search.city;
    $('#search [name=duration]').value = search.duration;
  }
}
function go() {
  const n = Number(location.hash.match(/stage-(\d)/)?.[1] || 1);
  step = n >= 1 && n <= 6 ? n : 1;
  if (location.hash.includes('-location')) publicView = 'location';
  else if (location.hash.includes('-room')) publicView = 'room';
  render();
  syncSearch();
}
window.addEventListener('hashchange', go);
$('#role').onchange = (e) => {
  role = e.target.value;
  render();
  syncSearch();
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action;
  if (a === 'location-calendar') {
    publicView = 'location';
    calendarDate = search.date.slice(0, 10);
    location.hash = 'stage-3-location';
    return;
  }
  if (a.startsWith('room-')) {
    selectedRoom = Number(a.slice(5));
    price = 1200 + 100 * selectedRoom;
    search.room = selectedRoom;
    storeSearch();
    publicView = 'room';
    calendarDate = search.date.slice(0, 10);
    selectionAnchor = null;
    if (location.hash === '#stage-3-room') render();
    else location.hash = 'stage-3-room';
    return;
  }
  if (a === 'calendar-prev' || a === 'calendar-next') {
    calendarDate = offsetDate(
      calendarDate,
      (a === 'calendar-prev' ? -1 : 1) * (publicView === 'room' ? 7 : 1),
    );
    selectionAnchor = null;
    render();
    return;
  }
  if (a.startsWith('go-')) {
    location.hash = 'stage-' + a.slice(3);
    return;
  }
  if (a === 'filters')
    dialog(
      '<h2>Оборудование</h2><p>Выберите всё, что нужно для работы.</p><label class="row"><input id="equipment" type="checkbox" ' +
        (search.equipment ? 'checked' : '') +
        '>Массажный стол</label><p class="muted">Условия применяются совместно.</p>' +
        button('Применить', 'apply-filters'),
    );
  if (a === 'apply-filters') {
    search.equipment = $('#equipment').checked;
    storeSearch();
    $('#dialog').close();
    render();
    syncSearch();
  }
  if (a === 'reset') {
    Object.assign(search, {
      city: 'Москва',
      date: '2026-11-05T10:00',
      duration: '60',
      equipment: false,
    });
    storeSearch();
    render();
    syncSearch();
  }
  if (a === 'notfound')
    dialog(
      '<h2>Страница не найдена</h2><p>Возможно, адрес изменился. Вернитесь к поиску, чтобы продолжить.</p>' +
        button('В каталог', 'close-search'),
    );
  if (a === 'close-search') {
    $('#dialog').close();
    location.hash = 'stage-2';
  }
  if (a === 'price') {
    price = 1500;
    $('#quote').textContent = (price * Number(search.duration)) / 60;
    $('#booking-state').innerHTML =
      '<div class="alert">Стоимость изменилась. Проверьте новую сумму и подтвердите её повторно.</div>';
    el.closest('section').querySelector('[data-action=confirm]').textContent =
      'Подтвердить новую сумму';
  }
  if (a === 'busy') {
    $('#booking-state').innerHTML =
      '<div class="alert error">Этот интервал уже занят. Бронь не создана.</div>';
    el.closest('section').querySelector('[data-action=confirm]').disabled = true;
    $('#booking-state').innerHTML += button('Выбрать другое время', 'go-2', 'secondary');
  }
  if (a === 'network') {
    $('#booking-state').innerHTML =
      '<div class="alert">Ответ не получен. Повтор проверит результат той же операции; вторую бронь создавать не нужно.</div>';
    el.closest('section').querySelector('[data-action=confirm]').textContent =
      'Проверить результат';
  }
  if (a === 'confirm') {
    const issue = rangeIssue(currentRange());
    if (issue) {
      notify(issue);
      return;
    }
    if (role !== 'practitioner' && role !== 'guest') {
      dialog(
        '<h2>Аренда доступна мастерам</h2><p>Хозяин и администратор не могут бронировать от своего имени.</p>',
      );
      return;
    }
    if (role === 'guest') {
      dialog(
        '<h2>Вход для аренды</h2><p>В прототипе выберите роль «Мастер». Интервал сохранён. Реальная авторизация не выполняется.</p>',
      );
      return;
    }
    $('#booking-panel').innerHTML =
      '<div class="success"><h2>Демо-бронь подтверждена</h2><strong>' +
      demoRooms[selectedRoom] +
      '</strong><p>' +
      search.date.replace('T', ' · ') +
      ' · ' +
      search.duration +
      ' минут</p><strong>' +
      (price * Number(search.duration)) / 60 +
      ' ₽</strong><p>Реальная бронь не создана.</p>' +
      button('В календарь', 'go-4') +
      '</div>';
  }
  if (['event', 'service', 'block'].includes(a))
    dialog(
      '<span class="badge">05 ноября · Москва</span><h2 style="margin-top:16px">' +
        {
          event: 'Аренда Анны · 10:00–11:00',
          service: 'Обслуживание · 11:00–11:30',
          block: 'Ручная блокировка · 12:00–13:00',
        }[a] +
        '</h2><p>Кабинет массажа · Север · Тверская</p><p>Детали видны сразу, без прокрутки под сетку.</p>' +
        button('Закрыть детали', 'close', 'secondary'),
    );
  if (a === 'calendar-mode') {
    document
      .querySelectorAll('.tabs button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
    $('#calendar-mode-description').textContent =
      el.textContent +
      ': демонстрация переключения представления; сетка событий дана для одного дня.';
  }
  if (a === 'new-block')
    dialog(
      '<h2>Ручная блокировка</h2><form id="block-form"><label>Начало<input type="datetime-local" required value="2026-11-05T14:00"></label><label>Конец<input type="datetime-local" required value="2026-11-05T15:00"></label><label>Внутренний комментарий<textarea required></textarea></label><p class="muted">Не отменяет существующие брони.</p><button>Добавить в демо</button></form>',
    );
  if (a === 'close') $('#dialog').close();
  if (a === 'save-error') {
    $('#save-error').innerHTML =
      '<div class="alert error">Не удалось сохранить. Ваш текст остался в форме. Повторите сохранение.</div>';
    $('#save-state').textContent = 'Не сохранено';
    dirty = true;
  }
  if (a === 'focus-name') $('#room-name').focus();
  if (a === 'publish') {
    if (dirty) {
      $('#publication').textContent = 'Сначала сохраните изменения.';
    } else {
      $('#publication').textContent = 'Опубликовано в демо. Реальная публикация не выполнялась.';
    }
  }
  if (a === 'account')
    dialog(
      '<span class="badge">Активен</span><h2 style="margin-top:14px">' +
        el.dataset.name +
        '</h2><p>Роль изменить нельзя. История сохраняется.</p><label>Имя<input value="' +
        el.dataset.name +
        '"></label><p class="muted">Изменения здесь не отправляются на сервер.</p>' +
        button('Сохранить демо', 'account-save') +
        ' ' +
        button('Блокировать', 'block-account', 'danger'),
    );
  if (a === 'account-save') {
    $('#dialog').close();
    notify('Изменение проверено в демо; сервер не изменён');
  }
  if (a === 'block-account') {
    const name = $('#dialog h2').textContent;
    $('#dialog-content').innerHTML =
      '<h2>Блокировать: ' +
      name +
      '</h2><p>Доступ будет закрыт; брони будут обработаны по правилам роли. В демо данные не меняются.</p><form id="block-account-form"><label>Причина<textarea required></textarea></label><label class="row"><input type="checkbox" required>Я проверил последствия</label><p></p><button class="danger">Подтвердить в демо</button></form>';
  }
});
document.addEventListener('submit', (e) => {
  const form = e.target;
  if (!['search', 'editor', 'block-form', 'block-account-form'].includes(form.id)) return;
  e.preventDefault();
  if (form.id === 'search') {
    const d = new FormData(form);
    search.city = d.get('city');
    search.date = d.get('date');
    search.duration = d.get('duration');
    storeSearch();
    render();
    syncSearch();
  }
  if (form.id === 'editor') {
    dirty = false;
    $('#save-state').textContent = 'Сохранено';
    $('#save-error').innerHTML = '';
    notify('Изменения сохранены только в демо');
  }
  if (form.id === 'block-form' || form.id === 'block-account-form') {
    $('#dialog').close();
    notify('Действие подтверждено в демо. Реальные данные не изменены');
  }
});
document.addEventListener('input', (e) => {
  if (e.target.closest('#editor')) {
    dirty = true;
    $('#save-state').textContent = 'Есть изменения';
  }
  if (e.target.id === 'account-filter') {
    const q = e.target.value.toLowerCase();
    document
      .querySelectorAll('.account-row')
      .forEach((r) => (r.hidden = !r.dataset.name.includes(q)));
  }
});
document.addEventListener(
  'click',
  (e) => {
    const link = e.target.closest('a[href^="#stage-"]');
    if (link && dirty && step === 5 && link.hash !== '#stage-5') {
      e.preventDefault();
      dialog(
        '<h2>Есть несохранённые изменения</h2><p>Сохраните форму перед переходом. Закрытие окна оставит вас в редакторе.</p>' +
          button('Остаться в редакторе', 'close'),
      );
    }
  },
  true,
);
go();
