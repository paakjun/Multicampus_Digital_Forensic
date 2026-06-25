/* ================================================================
   To-Do List App  —  일간 / 주간 / 월간
   데이터는 localStorage 에 저장됩니다.
   ================================================================ */

// ─── 날짜 유틸 ───────────────────────────────────────────────────
const toKey  = (d) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pad    = (n) => String(n).padStart(2, '0');
const cloneDate = (d) => new Date(d);
const addDays   = (d, n) => { const r = cloneDate(d); r.setDate(r.getDate()+n); return r; };
const startOfWeek = (d) => { const r = cloneDate(d); r.setDate(r.getDate()-r.getDay()); return r; };

const DAY_KO  = ['일','월','화','수','목','금','토'];
const DAY_EN  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTH_KO = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'];

// ─── 스토리지 ─────────────────────────────────────────────────────
const STORAGE_KEY = 'todo_app_data';

function loadData() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch { return {}; }
}
function saveData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
function getTodos(key) {
  const data = loadData();
  return data[key] || [];
}
function saveTodos(key, todos) {
  const data = loadData();
  data[key] = todos;
  saveData(data);
}
function addTodo(key, text, priority='normal') {
  const todos = getTodos(key);
  todos.push({ id: Date.now(), text, priority, done: false, createdAt: new Date().toISOString() });
  saveTodos(key, todos);
}
function updateTodo(key, id, changes) {
  const todos = getTodos(key).map(t => t.id === id ? { ...t, ...changes } : t);
  saveTodos(key, todos);
}
function deleteTodo(key, id) {
  saveTodos(key, getTodos(key).filter(t => t.id !== id));
}

// ─── 전역 상태 ────────────────────────────────────────────────────
let currentView   = 'daily';
let dailyCurrent  = new Date();
let weeklyOffset  = 0;  // 주 오프셋 (0 = 이번 주)
let monthlyCurrent = new Date();
let selectedDate  = new Date();

// 수정 모달 상태
let editModalKey = null;
let editModalId  = null;

// ─── 오늘 날짜 표시 ───────────────────────────────────────────────
function renderTodayDate() {
  const now = new Date();
  document.getElementById('todayDate').textContent =
    `${now.getFullYear()}년 ${MONTH_KO[now.getMonth()]} ${now.getDate()}일 (${DAY_KO[now.getDay()]})`;
}

// ─── 탭 전환 ──────────────────────────────────────────────────────
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    btn.classList.add('active');
    currentView = btn.dataset.view;
    document.getElementById(currentView).classList.add('active');
    renderAll();
  });
});

// ─── 할 일 아이템 HTML ────────────────────────────────────────────
function todoItemHTML(todo, key) {
  const priorityBadge = todo.priority === 'high'
    ? '<span class="priority-badge badge-high">높음</span>'
    : todo.priority === 'low'
    ? '<span class="priority-badge badge-low">낮음</span>'
    : '';
  return `
    <li class="todo-item ${todo.done ? 'done' : ''} priority-${todo.priority}"
        data-id="${todo.id}" data-key="${key}">
      <input type="checkbox" ${todo.done ? 'checked' : ''} />
      <span class="todo-text">${escapeHTML(todo.text)}</span>
      ${priorityBadge}
      <div class="todo-actions">
        <button class="btn-icon edit" title="수정">✏️</button>
        <button class="btn-icon delete" title="삭제">🗑️</button>
      </div>
    </li>`;
}

function escapeHTML(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function summaryText(todos) {
  const total = todos.length, done = todos.filter(t=>t.done).length;
  if (!total) return '';
  return `완료 ${done} / 전체 ${total}개`;
}

// ─── 목록 이벤트 위임 ─────────────────────────────────────────────
function bindListEvents(listEl) {
  listEl.addEventListener('change', e => {
    const cb = e.target.closest('input[type="checkbox"]');
    if (!cb) return;
    const li = cb.closest('.todo-item');
    updateTodo(li.dataset.key, +li.dataset.id, { done: cb.checked });
    renderAll();
  });
  listEl.addEventListener('click', e => {
    const li = e.target.closest('.todo-item');
    if (!li) return;
    if (e.target.closest('.delete')) {
      deleteTodo(li.dataset.key, +li.dataset.id);
      renderAll();
    } else if (e.target.closest('.edit')) {
      openEditModal(li.dataset.key, +li.dataset.id);
    }
  });
}

// ─── 수정 모달 ────────────────────────────────────────────────────
function openEditModal(key, id) {
  editModalKey = key;
  editModalId  = id;
  const todo = getTodos(key).find(t => t.id === id);
  if (!todo) return;
  document.getElementById('editInput').value    = todo.text;
  document.getElementById('editPriority').value = todo.priority;
  document.getElementById('editModal').classList.add('open');
}

document.getElementById('editSave').addEventListener('click', () => {
  const text = document.getElementById('editInput').value.trim();
  if (!text) return;
  updateTodo(editModalKey, editModalId, { text, priority: document.getElementById('editPriority').value });
  document.getElementById('editModal').classList.remove('open');
  renderAll();
});
document.getElementById('editCancel').addEventListener('click', () => {
  document.getElementById('editModal').classList.remove('open');
});
document.getElementById('editModal').addEventListener('click', e => {
  if (e.target === document.getElementById('editModal'))
    document.getElementById('editModal').classList.remove('open');
});

// ══════════════════════════════════════════════════════════════════
//  일간 뷰
// ══════════════════════════════════════════════════════════════════
function renderDaily() {
  const key = toKey(dailyCurrent);
  const now = new Date();
  const isToday = toKey(dailyCurrent) === toKey(now);
  const label = isToday
    ? `오늘 · ${dailyCurrent.getFullYear()}년 ${MONTH_KO[dailyCurrent.getMonth()]} ${dailyCurrent.getDate()}일 (${DAY_KO[dailyCurrent.getDay()]})`
    : `${dailyCurrent.getFullYear()}년 ${MONTH_KO[dailyCurrent.getMonth()]} ${dailyCurrent.getDate()}일 (${DAY_KO[dailyCurrent.getDay()]})`;
  document.getElementById('dailyTitle').textContent = label;

  const todos = getTodos(key);
  const listEl = document.getElementById('dailyList');
  listEl.innerHTML = todos.length
    ? todos.map(t => todoItemHTML(t, key)).join('')
    : '<li class="empty-state">할 일이 없습니다. 추가해 보세요!</li>';

  document.getElementById('dailySummary').textContent = summaryText(todos);
}

// 일간 내비
document.getElementById('dailyPrev').addEventListener('click', () => {
  dailyCurrent = addDays(dailyCurrent, -1); renderDaily();
});
document.getElementById('dailyNext').addEventListener('click', () => {
  dailyCurrent = addDays(dailyCurrent, +1); renderDaily();
});

// 일간 추가
document.getElementById('dailyAdd').addEventListener('click', () => addDailyTodo());
document.getElementById('dailyInput').addEventListener('keydown', e => { if (e.key==='Enter') addDailyTodo(); });
function addDailyTodo() {
  const input = document.getElementById('dailyInput');
  const text  = input.value.trim();
  if (!text) return;
  addTodo(toKey(dailyCurrent), text, document.getElementById('dailyPriority').value);
  input.value = '';
  renderDaily();
}

// 이벤트 위임 (일간)
bindListEvents(document.getElementById('dailyList'));

// ══════════════════════════════════════════════════════════════════
//  주간 뷰
// ══════════════════════════════════════════════════════════════════
let weekDayModalDate = null;

function getWeekStart() {
  const base = startOfWeek(new Date());
  return addDays(base, weeklyOffset * 7);
}

function renderWeekly() {
  const ws   = getWeekStart();
  const we   = addDays(ws, 6);
  const fmt  = d => `${d.getMonth()+1}/${d.getDate()}`;
  document.getElementById('weeklyTitle').textContent =
    `${ws.getFullYear()}년 ${MONTH_KO[ws.getMonth()]} ${fmt(ws)} – ${fmt(we)}`;

  const now     = new Date();
  const todayKey= toKey(now);
  const grid    = document.getElementById('weekGrid');
  grid.innerHTML = '';

  for (let i = 0; i < 7; i++) {
    const day  = addDays(ws, i);
    const key  = toKey(day);
    const todos= getTodos(key);
    const isToday = key === todayKey;

    const card = document.createElement('div');
    card.className = 'week-day' + (isToday ? ' today' : '');
    card.dataset.key = key;

    const dowClass = i===0 ? 'sun' : i===6 ? 'sat' : '';
    card.innerHTML = `
      <div class="week-day-name">${DAY_EN[i]}</div>
      <div class="week-day-num ${dowClass}">${day.getDate()}</div>
      <div class="week-todo-chips" id="chips-${key}"></div>`;

    const chipsEl = card.querySelector('.week-todo-chips');
    const maxShow = 4;
    todos.slice(0, maxShow).forEach(t => {
      const chip = document.createElement('div');
      chip.className = `week-chip${t.done?' done':''} priority-${t.priority}`;
      chip.title     = t.text;
      chip.textContent = t.text;
      chip.addEventListener('click', e => {
        e.stopPropagation();
        updateTodo(key, t.id, { done: !t.done });
        renderWeekly();
      });
      chipsEl.appendChild(chip);
    });
    if (todos.length > maxShow) {
      const more = document.createElement('div');
      more.className = 'week-more';
      more.textContent = `+${todos.length - maxShow}개 더`;
      chipsEl.appendChild(more);
    }

    card.addEventListener('click', () => openWeekDayModal(key, day));
    grid.appendChild(card);
  }
}

function openWeekDayModal(key, day) {
  weekDayModalDate = { key, day };
  const existing = document.getElementById('weekDayModal');
  if (existing) existing.remove();

  const label = `${day.getFullYear()}년 ${MONTH_KO[day.getMonth()]} ${day.getDate()}일 (${DAY_KO[day.getDay()]})`;
  const todos = getTodos(key);

  const overlay = document.createElement('div');
  overlay.className = 'week-day-modal';
  overlay.id = 'weekDayModal';

  const inner = document.createElement('div');
  inner.className = 'week-day-modal-inner';
  inner.innerHTML = `
    <button class="close-btn" id="wdmClose">✕</button>
    <h3>${label}</h3>
    <div class="input-area">
      <input type="text" id="wdmInput" placeholder="할 일 입력..." />
      <select id="wdmPriority">
        <option value="normal">보통</option>
        <option value="high">높음</option>
        <option value="low">낮음</option>
      </select>
      <button id="wdmAdd">추가</button>
    </div>
    <ul class="todo-list" id="wdmList">
      ${todos.length ? todos.map(t=>todoItemHTML(t,key)).join('') : '<li class="empty-state">할 일 없음</li>'}
    </ul>
    <div class="summary">${summaryText(todos)}</div>`;

  overlay.appendChild(inner);
  document.body.appendChild(overlay);

  const close = () => { overlay.remove(); renderWeekly(); };
  document.getElementById('wdmClose').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });

  const doAdd = () => {
    const inp = document.getElementById('wdmInput');
    const text = inp.value.trim();
    if (!text) return;
    addTodo(key, text, document.getElementById('wdmPriority').value);
    inp.value = '';
    // 목록 갱신
    const updatedTodos = getTodos(key);
    document.getElementById('wdmList').innerHTML =
      updatedTodos.map(t=>todoItemHTML(t,key)).join('');
    overlay.querySelector('.summary').textContent = summaryText(updatedTodos);
    renderWeekly();
  };
  document.getElementById('wdmAdd').addEventListener('click', doAdd);
  document.getElementById('wdmInput').addEventListener('keydown', e => { if(e.key==='Enter') doAdd(); });
  bindListEvents(document.getElementById('wdmList'));
}

// 주간 내비
document.getElementById('weeklyPrev').addEventListener('click', () => { weeklyOffset--; renderWeekly(); });
document.getElementById('weeklyNext').addEventListener('click', () => { weeklyOffset++; renderWeekly(); });

// ══════════════════════════════════════════════════════════════════
//  월간 뷰
// ══════════════════════════════════════════════════════════════════
function renderMonthly() {
  const y = monthlyCurrent.getFullYear();
  const m = monthlyCurrent.getMonth();
  document.getElementById('monthlyTitle').textContent = `${y}년 ${MONTH_KO[m]}`;

  const cal = document.getElementById('calendar');
  const todayKey = toKey(new Date());
  const selKey   = toKey(selectedDate);

  // 달력 첫 날과 마지막 날
  const firstDay = new Date(y, m, 1);
  const lastDay  = new Date(y, m+1, 0);
  const startDow = firstDay.getDay();

  let html = `<div class="cal-header">`;
  ['일','월','화','수','목','금','토'].forEach((d,i) =>
    html += `<div class="cal-header-cell ${i===0?'sun':i===6?'sat':''}">${d}</div>`);
  html += `</div><div class="cal-grid">`;

  // 이전 달 빈칸
  for (let i = 0; i < startDow; i++) {
    const d = new Date(y, m, 1 - (startDow - i));
    html += calCellHTML(d, true, todayKey, selKey);
  }
  // 이번 달
  for (let d = 1; d <= lastDay.getDate(); d++) {
    html += calCellHTML(new Date(y, m, d), false, todayKey, selKey);
  }
  // 다음 달 빈칸
  const remaining = 7 - ((startDow + lastDay.getDate()) % 7);
  if (remaining < 7) {
    for (let i = 1; i <= remaining; i++)
      html += calCellHTML(new Date(y, m+1, i), true, todayKey, selKey);
  }
  html += '</div>';
  cal.innerHTML = html;

  cal.addEventListener('click', e => {
    const cell = e.target.closest('.cal-cell');
    if (!cell || cell.classList.contains('other-month')) return;
    const parts = cell.dataset.key.split('-');
    selectedDate = new Date(+parts[0], +parts[1]-1, +parts[2]);
    renderMonthly();
    renderSelectedDay();
  });

  renderSelectedDay();
}

function calCellHTML(date, otherMonth, todayKey, selKey) {
  const key  = toKey(date);
  const dow  = date.getDay();
  const todos= getTodos(key);
  const dowCls = dow===0 ? 'sun' : dow===6 ? 'sat' : '';
  let classes = 'cal-cell';
  if (otherMonth) classes += ' other-month';
  if (key === todayKey) classes += ' today';
  if (key === selKey && !otherMonth) classes += ' selected';

  let dots = '';
  const shown = todos.slice(0, 5);
  shown.forEach(t => {
    const cls = t.done ? 'done' : t.priority==='high' ? 'high' : t.priority==='low' ? 'low' : '';
    dots += `<div class="cal-dot ${cls}"></div>`;
  });
  const countLabel = todos.length > 0 ? `<div class="cal-count">${todos.length}개</div>` : '';

  return `<div class="${classes}" data-key="${key}">
    <div class="cal-day-num ${dowCls}">${date.getDate()}</div>
    <div class="cal-dots">${dots}</div>
    ${countLabel}
  </div>`;
}

function renderSelectedDay() {
  const key   = toKey(selectedDate);
  const label = `${selectedDate.getFullYear()}년 ${MONTH_KO[selectedDate.getMonth()]} ${selectedDate.getDate()}일 (${DAY_KO[selectedDate.getDay()]})`;
  document.getElementById('selectedDateTitle').textContent = label;

  const todos  = getTodos(key);
  const listEl = document.getElementById('monthlyList');
  listEl.innerHTML = todos.length
    ? todos.map(t=>todoItemHTML(t,key)).join('')
    : '<li class="empty-state">할 일이 없습니다.</li>';
  document.getElementById('monthlySummary').textContent = summaryText(todos);
  document.getElementById('monthlyInput').placeholder = `${selectedDate.getDate()}일의 할 일 입력...`;
}

// 월간 내비
document.getElementById('monthlyPrev').addEventListener('click', () => {
  monthlyCurrent.setMonth(monthlyCurrent.getMonth()-1);
  renderMonthly();
});
document.getElementById('monthlyNext').addEventListener('click', () => {
  monthlyCurrent.setMonth(monthlyCurrent.getMonth()+1);
  renderMonthly();
});

// 월간 추가
document.getElementById('monthlyAdd').addEventListener('click', () => addMonthlyTodo());
document.getElementById('monthlyInput').addEventListener('keydown', e => { if(e.key==='Enter') addMonthlyTodo(); });
function addMonthlyTodo() {
  const input = document.getElementById('monthlyInput');
  const text  = input.value.trim();
  if (!text) return;
  addTodo(toKey(selectedDate), text, document.getElementById('monthlyPriority').value);
  input.value = '';
  renderMonthly();
}

// 이벤트 위임 (월간)
bindListEvents(document.getElementById('monthlyList'));

// ─── 전체 렌더 ────────────────────────────────────────────────────
function renderAll() {
  renderDaily();
  renderWeekly();
  renderMonthly();
}

// ─── 초기화 ───────────────────────────────────────────────────────
renderTodayDate();
renderAll();
