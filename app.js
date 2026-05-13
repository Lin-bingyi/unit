const STORAGE_KEY = 'sunrise-tasks.v1';

const PRIORITY_META = {
  low: { label: 'Low', rank: 1 },
  normal: { label: 'Normal', rank: 2 },
  high: { label: 'High', rank: 3 },
  urgent: { label: 'Urgent', rank: 4 },
};

const BUILTIN_FILTERS = [
  { id: 'all', label: '所有事項', icon: '◌' },
  { id: 'my-day', label: '我的一天', icon: '☀' },
  { id: 'important', label: '重要', icon: '★' },
  { id: 'planned', label: '已排程', icon: '◷' },
  { id: 'calendar', label: '行事曆', icon: '◳' },
  { id: 'completed', label: '已完成', icon: '✓' },
];

const DEFAULT_STATE = {
  lists: [
    { id: 'inbox', name: 'Inbox', builtin: true },
    { id: 'work', name: 'Work', builtin: false },
    { id: 'personal', name: 'Personal', builtin: false },
  ],
  tasks: [
    {
      id: 'task-demo-1',
      title: 'Review weekly priorities',
      notes: 'Use the morning window for important tasks first.',
      completed: false,
      important: true,
      myDay: true,
      dueDate: todayPlusDays(1),
      priority: 'high',
      listId: 'work',
      createdAt: Date.now() - 86400000,
      updatedAt: Date.now() - 86400000,
    },
    {
      id: 'task-demo-2',
      title: 'Pick up groceries',
      notes: 'Milk, fruit, and coffee beans.',
      completed: false,
      important: false,
      myDay: false,
      dueDate: todayPlusDays(2),
      priority: 'normal',
      listId: 'personal',
      createdAt: Date.now() - 43200000,
      updatedAt: Date.now() - 43200000,
    },
    {
      id: 'task-demo-3',
      title: 'Archive old notes',
      notes: '',
      completed: true,
      important: false,
      myDay: false,
      dueDate: '',
      priority: 'low',
      listId: 'inbox',
      createdAt: Date.now() - 172800000,
      updatedAt: Date.now() - 172800000,
    },
  ],
};

const uiState = {
  activeFilter: 'all',
  search: '',
  editingTaskId: null,
  selectedDate: todayIso(),
  calendarMonth: startOfMonthIso(todayIso()),
};

const elements = {
  builtInFilters: document.querySelector('#built-in-filters'),
  customLists: document.querySelector('#custom-lists'),
  addListForm: document.querySelector('#add-list-form'),
  listNameInput: document.querySelector('#list-name-input'),
  taskTotal: document.querySelector('#task-total'),
  listTotal: document.querySelector('#list-total'),
  taskCount: document.querySelector('#task-count'),
  viewTitle: document.querySelector('#view-title'),
  viewSubtitle: document.querySelector('#view-subtitle'),
  stats: document.querySelector('#stats'),
  calendarMonthLabel: document.querySelector('#calendar-month-label'),
  calendarSummary: document.querySelector('#calendar-summary'),
  calendarGrid: document.querySelector('#calendar-grid'),
  calendarPrev: document.querySelector('#calendar-prev'),
  calendarNext: document.querySelector('#calendar-next'),
  calendarToday: document.querySelector('#calendar-today'),
  calendarClear: document.querySelector('#calendar-clear'),
  searchInput: document.querySelector('#search-input'),
  clearCompleted: document.querySelector('#clear-completed'),
  taskForm: document.querySelector('#task-form'),
  formTitle: document.querySelector('#form-title'),
  formStatus: document.querySelector('#form-status'),
  submitButton: document.querySelector('#task-submit'),
  cancelEdit: document.querySelector('#cancel-edit'),
  taskTitle: document.querySelector('#task-title'),
  taskNotes: document.querySelector('#task-notes'),
  taskListSelect: document.querySelector('#task-list-select'),
  taskDueDate: document.querySelector('#task-due-date'),
  taskPriority: document.querySelector('#task-priority'),
  taskImportant: document.querySelector('#task-important'),
  taskMyDay: document.querySelector('#task-my-day'),
  taskList: document.querySelector('#task-list'),
  emptyState: document.querySelector('#empty-state'),
  taskTemplate: document.querySelector('#task-template'),
};

let state = loadState();

bootstrap();

function bootstrap() {
  bindEvents();
  render();
}

function bindEvents() {
  elements.searchInput.addEventListener('input', (event) => {
    uiState.search = event.target.value.trim().toLowerCase();
    renderTasks();
  });

  elements.clearCompleted.addEventListener('click', clearCompletedTasks);
  elements.calendarPrev.addEventListener('click', () => shiftCalendarMonth(-1));
  elements.calendarNext.addEventListener('click', () => shiftCalendarMonth(1));
  elements.calendarToday.addEventListener('click', jumpToToday);
  elements.calendarClear.addEventListener('click', clearSelectedDate);
  elements.calendarGrid.addEventListener('click', handleCalendarClick);

  elements.addListForm.addEventListener('submit', handleAddList);
  elements.taskForm.addEventListener('submit', handleSubmitTask);
  elements.cancelEdit.addEventListener('click', resetFormMode);

  elements.builtInFilters.addEventListener('click', handleFilterClick);
  elements.customLists.addEventListener('click', handleCustomListClick);
  elements.taskList.addEventListener('click', handleTaskAction);
}

function handleFilterClick(event) {
  const button = event.target.closest('[data-filter-id]');
  if (!button) {
    return;
  }

  uiState.activeFilter = button.dataset.filterId;
  render();
}

function handleCustomListClick(event) {
  const filterButton = event.target.closest('[data-list-id]');
  if (!filterButton) {
    return;
  }

  uiState.activeFilter = filterButton.dataset.listId;
  render();
}

function handleTaskAction(event) {
  const card = event.target.closest('[data-task-id]');
  if (!card) {
    return;
  }

  const taskId = card.dataset.taskId;

  if (event.target.closest('.task-card__complete')) {
    toggleTask(taskId, { completed: undefined });
    return;
  }

  if (event.target.closest('.task-card__important')) {
    toggleTask(taskId, { important: undefined });
    return;
  }

  if (event.target.closest('.task-card__edit')) {
    startEditTask(taskId);
    return;
  }

  if (event.target.closest('.task-card__delete')) {
    deleteTask(taskId);
  }
}

function handleAddList(event) {
  event.preventDefault();

  const name = elements.listNameInput.value.trim();
  if (!name) {
    return;
  }

  const duplicate = state.lists.some((list) => list.name.toLowerCase() === name.toLowerCase());
  if (duplicate) {
    elements.formStatus.textContent = '清單名稱已存在。';
    return;
  }

  state.lists.push({
    id: makeId('list'),
    name,
    builtin: false,
  });

  elements.listNameInput.value = '';
  elements.formStatus.textContent = '';
  saveState();
  render();
}

function handleSubmitTask(event) {
  event.preventDefault();

  const title = elements.taskTitle.value.trim();
  if (!title) {
    elements.formStatus.textContent = '請先輸入任務標題。';
    elements.taskTitle.focus();
    return;
  }

  const payload = {
    title,
    notes: elements.taskNotes.value.trim(),
    dueDate: elements.taskDueDate.value || (uiState.activeFilter === 'calendar' ? uiState.selectedDate : ''),
    priority: elements.taskPriority.value,
    listId: elements.taskListSelect.value,
    important: elements.taskImportant.checked,
    myDay: elements.taskMyDay.checked,
  };

  if (uiState.editingTaskId) {
    const task = state.tasks.find((item) => item.id === uiState.editingTaskId);
    if (task) {
      Object.assign(task, payload, { updatedAt: Date.now() });
      elements.formStatus.textContent = '任務已更新。';
    }
  } else {
    state.tasks.unshift({
      id: makeId('task'),
      ...payload,
      completed: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    elements.formStatus.textContent = '已新增任務。';
  }

  saveState();
  render();
  elements.taskForm.reset();
  elements.taskPriority.value = 'normal';
  elements.taskListSelect.value = 'inbox';
  elements.taskTitle.focus();
}

function startEditTask(taskId) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) {
    return;
  }

  uiState.editingTaskId = task.id;
  elements.formTitle.textContent = '編輯任務';
  elements.submitButton.textContent = '儲存變更';
  elements.cancelEdit.classList.remove('hidden');
  elements.formStatus.textContent = '正在編輯選取的任務。';

  elements.taskTitle.value = task.title;
  elements.taskNotes.value = task.notes;
  elements.taskDueDate.value = task.dueDate;
  elements.taskPriority.value = task.priority;
  elements.taskListSelect.value = task.listId;
  elements.taskImportant.checked = task.important;
  elements.taskMyDay.checked = task.myDay;
  elements.taskTitle.focus();
}

function resetFormMode() {
  uiState.editingTaskId = null;
  elements.taskForm.reset();
  elements.taskPriority.value = 'normal';
  elements.taskListSelect.value = 'inbox';
  elements.formTitle.textContent = '新增任務';
  elements.submitButton.textContent = '新增任務';
  elements.cancelEdit.classList.add('hidden');
  elements.formStatus.textContent = '';
}

function toggleTask(taskId, changes) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) {
    return;
  }

  if (Object.prototype.hasOwnProperty.call(changes, 'completed')) {
    task.completed = !task.completed;
  }

  if (Object.prototype.hasOwnProperty.call(changes, 'important')) {
    task.important = !task.important;
  }

  task.updatedAt = Date.now();
  saveState();
  render();
}

function deleteTask(taskId) {
  state.tasks = state.tasks.filter((task) => task.id !== taskId);
  if (uiState.editingTaskId === taskId) {
    resetFormMode();
  }
  saveState();
  render();
}

function clearCompletedTasks() {
  state.tasks = state.tasks.filter((task) => !task.completed);
  if (uiState.editingTaskId && !state.tasks.some((task) => task.id === uiState.editingTaskId)) {
    resetFormMode();
  }
  saveState();
  render();
}

function render() {
  syncListSelect();
  renderSidebar();
  renderCalendar();
  renderHeader();
  renderTasks();
  updateStats();
}

function renderSidebar() {
  const counts = getCounts();

  elements.taskTotal.textContent = String(counts.total);
  elements.listTotal.textContent = String(state.lists.filter((list) => !list.builtin).length);

  elements.builtInFilters.innerHTML = BUILTIN_FILTERS.map((filter) => {
    const isActive = uiState.activeFilter === filter.id ? 'is-active' : '';
    const count = getBuiltInCount(filter.id);
    return `
      <button class="filter-item ${isActive}" type="button" data-filter-id="${filter.id}">
        <span class="filter-item__left">
          <span class="filter-item__icon">${filter.icon}</span>
          <span>${filter.label}</span>
        </span>
        <span class="pill">${count}</span>
      </button>
    `;
  }).join('');

  const customLists = state.lists.filter((list) => !list.builtin);
  elements.customLists.innerHTML = customLists.length
    ? customLists.map((list) => {
      const isActive = uiState.activeFilter === list.id ? 'is-active' : '';
      return `
        <button class="filter-item ${isActive}" type="button" data-list-id="${list.id}">
          <span class="filter-item__left">
            <span class="filter-item__icon">◫</span>
            <span>${escapeHtml(list.name)}</span>
          </span>
          <span class="pill">${countTasksForList(list.id)}</span>
        </button>
      `;
    }).join('')
    : '<p class="sidebar__hint">還沒有自訂清單，先新增一個吧。</p>';
}

function renderHeader() {
  const activeLabel = getActiveLabel();
  const visibleTasks = getVisibleTasks();

  elements.viewTitle.textContent = activeLabel.title;
  elements.viewSubtitle.textContent = activeLabel.subtitle;
  elements.taskCount.textContent = String(visibleTasks.length);
}

function updateStats() {
  const stats = getCounts();
  elements.stats.innerHTML = [
    { label: '待辦', value: stats.open },
    { label: '重要', value: stats.important },
    { label: '到期中', value: stats.planned },
  ].map((item) => `
    <div class="stat">
      <span class="stat__label">${item.label}</span>
      <span class="stat__value">${item.value}</span>
    </div>
  `).join('');
}

function renderTasks() {
  const tasks = getVisibleTasks();
  elements.emptyState.classList.toggle('hidden', tasks.length > 0);
  elements.taskList.replaceChildren(...tasks.map(renderTaskCard));
}

function renderCalendar() {
  const monthInfo = getCalendarMonthInfo(uiState.calendarMonth);
  elements.calendarMonthLabel.textContent = monthInfo.label;
  elements.calendarSummary.textContent = getCalendarSummary();
  elements.calendarGrid.innerHTML = renderCalendarGrid(monthInfo);
}

function renderCalendarGrid(monthInfo) {
  const weekLabels = ['日', '一', '二', '三', '四', '五', '六'];
  const cells = getCalendarCells(monthInfo);

  return `
    <div class="calendar-grid__weekdays">
      ${weekLabels.map((label) => `<span>${label}</span>`).join('')}
    </div>
    <div class="calendar-grid__days">
      ${cells.map((cell) => {
        const isSelected = cell.date === uiState.selectedDate ? 'is-selected' : '';
        const isToday = cell.date === todayIso() ? 'is-today' : '';
        const isOutside = cell.inMonth ? '' : 'is-outside';
        const taskCount = cell.taskCount ? `<span class="calendar-day__count">${cell.taskCount}</span>` : '';
        const dayLabel = cell.date ? formatCalendarDay(cell.date) : '';
        return `
          <button class="calendar-day ${isSelected} ${isToday} ${isOutside}" type="button" data-calendar-date="${cell.date || ''}" ${cell.date ? '' : 'disabled'}>
            <span class="calendar-day__number">${dayLabel}</span>
            ${taskCount}
          </button>
        `;
      }).join('')}
    </div>
  `;
}

function renderTaskCard(task) {
  const template = elements.taskTemplate.content.cloneNode(true);
  const card = template.querySelector('.task-card');
  const completeButton = template.querySelector('.task-card__complete');
  const importantButton = template.querySelector('.task-card__important');
  const title = template.querySelector('.task-card__title');
  const notes = template.querySelector('.task-card__notes');
  const listChip = template.querySelector('.task-chip--list');
  const dueChip = template.querySelector('.task-chip--due');
  const priorityChip = template.querySelector('.task-chip--priority');
  const editButton = template.querySelector('.task-card__edit');
  const deleteButton = template.querySelector('.task-card__delete');

  card.dataset.taskId = task.id;
  card.classList.toggle('is-complete', task.completed);

  completeButton.setAttribute('aria-pressed', String(task.completed));
  importantButton.textContent = task.important ? '★' : '☆';
  importantButton.classList.toggle('is-on', task.important);
  title.textContent = task.title;
  notes.textContent = task.notes || '沒有備註';

  listChip.textContent = getListName(task.listId);
  listChip.dataset.type = 'list';

  dueChip.textContent = task.dueDate ? `到期 ${formatDate(task.dueDate)}` : '未排程';
  dueChip.dataset.type = task.dueDate ? 'due' : 'unscheduled';
  dueChip.classList.toggle('is-overdue', isOverdue(task));

  priorityChip.textContent = PRIORITY_META[task.priority].label;
  priorityChip.dataset.priority = task.priority;

  editButton.disabled = false;
  deleteButton.disabled = false;

  return card;
}

function getVisibleTasks() {
  const query = uiState.search;
  return state.tasks
    .filter((task) => matchesFilter(task))
    .filter((task) => {
      if (!query) {
        return true;
      }

      const searchable = [task.title, task.notes, getListName(task.listId)].join(' ').toLowerCase();
      return searchable.includes(query);
    })
    .sort(compareTasks);
}

function matchesFilter(task) {
  if (uiState.activeFilter === 'all') {
    return true;
  }

  if (uiState.activeFilter === 'my-day') {
    return task.myDay;
  }

  if (uiState.activeFilter === 'important') {
    return task.important;
  }

  if (uiState.activeFilter === 'planned') {
    return Boolean(task.dueDate);
  }

  if (uiState.activeFilter === 'calendar') {
    if (!task.dueDate) {
      return false;
    }

    if (uiState.selectedDate) {
      return task.dueDate === uiState.selectedDate;
    }

    return isInCalendarMonth(task.dueDate, uiState.calendarMonth);
  }

  if (uiState.activeFilter === 'completed') {
    return task.completed;
  }

  return task.listId === uiState.activeFilter;
}

function compareTasks(left, right) {
  const completionOrder = Number(left.completed) - Number(right.completed);
  if (completionOrder !== 0) {
    return completionOrder;
  }

  const importantOrder = Number(right.important) - Number(left.important);
  if (importantOrder !== 0) {
    return importantOrder;
  }

  const priorityOrder = PRIORITY_META[right.priority].rank - PRIORITY_META[left.priority].rank;
  if (priorityOrder !== 0) {
    return priorityOrder;
  }

  const dueOrder = (left.dueDate || '9999-12-31').localeCompare(right.dueDate || '9999-12-31');
  if (dueOrder !== 0) {
    return dueOrder;
  }

  return right.createdAt - left.createdAt;
}

function getCounts() {
  return {
    total: state.tasks.length,
    open: state.tasks.filter((task) => !task.completed).length,
    important: state.tasks.filter((task) => task.important && !task.completed).length,
    planned: state.tasks.filter((task) => Boolean(task.dueDate) && !task.completed).length,
    completed: state.tasks.filter((task) => task.completed).length,
  };
}

function getBuiltInCount(filterId) {
  const counts = getCounts();
  switch (filterId) {
    case 'my-day':
      return state.tasks.filter((task) => task.myDay).length;
    case 'important':
      return state.tasks.filter((task) => task.important).length;
    case 'planned':
      return counts.planned;
    case 'calendar':
      return state.tasks.filter((task) => Boolean(task.dueDate)).length;
    case 'completed':
      return counts.completed;
    case 'all':
    default:
      return counts.total;
  }
}

function countTasksForList(listId) {
  return state.tasks.filter((task) => task.listId === listId).length;
}

function getActiveLabel() {
  const filter = BUILTIN_FILTERS.find((item) => item.id === uiState.activeFilter);
  if (filter) {
    return {
      title: filter.label,
      subtitle: getSubtitleForFilter(filter.id),
    };
  }

  const list = state.lists.find((item) => item.id === uiState.activeFilter);
  return {
    title: list ? list.name : '所有事項',
    subtitle: list ? `清單 ${list.name} 中的任務。` : '整理、追蹤、完成你每天最重要的事。',
  };
}

function getSubtitleForFilter(filterId) {
  switch (filterId) {
    case 'my-day':
      return '今天打算聚焦的工作。';
    case 'important':
      return '優先處理，先做最有影響力的事。';
    case 'planned':
      return '所有有排定日期的任務。';
    case 'calendar':
      return uiState.selectedDate
        ? `檢視 ${formatCalendarLong(uiState.selectedDate)} 的任務。`
        : '瀏覽本月行程與任務分布。';
    case 'completed':
      return '已完成的項目，隨時回顧。';
    case 'all':
    default:
      return '整理、追蹤、完成你每天最重要的事。';
  }
}

function getListName(listId) {
  return state.lists.find((list) => list.id === listId)?.name || 'Inbox';
}

function isOverdue(task) {
  if (!task.dueDate || task.completed) {
    return false;
  }

  return task.dueDate < todayPlusDays(0);
}

function shiftCalendarMonth(delta) {
  const currentMonth = new Date(`${uiState.calendarMonth}T00:00:00`);
  currentMonth.setMonth(currentMonth.getMonth() + delta);
  uiState.calendarMonth = startOfMonthIso(formatAsIso(currentMonth));
  uiState.selectedDate = null;
  render();
}

function jumpToToday() {
  uiState.selectedDate = todayIso();
  uiState.calendarMonth = startOfMonthIso(uiState.selectedDate);
  uiState.activeFilter = 'calendar';
  render();
}

function clearSelectedDate() {
  uiState.selectedDate = null;
  render();
}

function handleCalendarClick(event) {
  const button = event.target.closest('[data-calendar-date]');
  if (!button || !button.dataset.calendarDate) {
    return;
  }

  uiState.selectedDate = button.dataset.calendarDate;
  uiState.activeFilter = 'calendar';
  uiState.calendarMonth = startOfMonthIso(uiState.selectedDate);
  elements.taskDueDate.value = uiState.selectedDate;
  render();
}

function getCalendarSummary() {
  if (uiState.activeFilter !== 'calendar') {
    return '點選「行事曆」後可用日期檢視與篩選任務。';
  }

  if (uiState.selectedDate) {
    const count = state.tasks.filter((task) => task.dueDate === uiState.selectedDate).length;
    return `${formatCalendarLong(uiState.selectedDate)} 有 ${count} 個任務。`;
  }

  const monthInfo = getCalendarMonthInfo(uiState.calendarMonth);
  return `${monthInfo.label} 共有 ${getVisibleTasks().length} 個排程任務。`;
}

function getCalendarMonthInfo(monthIso) {
  const monthDate = new Date(`${monthIso}T00:00:00`);
  return {
    label: new Intl.DateTimeFormat('zh-Hant-TW', { year: 'numeric', month: 'long' }).format(monthDate),
    year: monthDate.getFullYear(),
    month: monthDate.getMonth(),
  };
}

function getCalendarCells(monthInfo) {
  const firstDay = new Date(monthInfo.year, monthInfo.month, 1);
  const startOffset = firstDay.getDay();
  const startDate = new Date(firstDay);
  startDate.setDate(firstDay.getDate() - startOffset);

  const cells = [];
  for (let index = 0; index < 42; index += 1) {
    const cellDate = new Date(startDate);
    cellDate.setDate(startDate.getDate() + index);
    const isoDate = formatAsIso(cellDate);
    cells.push({
      date: isoDate,
      inMonth: cellDate.getMonth() === monthInfo.month,
      taskCount: state.tasks.filter((task) => task.dueDate === isoDate).length,
    });
  }

  return cells;
}

function isInCalendarMonth(isoDate, monthIso) {
  const date = new Date(`${isoDate}T00:00:00`);
  const monthDate = new Date(`${monthIso}T00:00:00`);
  return date.getFullYear() === monthDate.getFullYear() && date.getMonth() === monthDate.getMonth();
}

function syncListSelect() {
  const currentValue = elements.taskListSelect.value || 'inbox';
  elements.taskListSelect.innerHTML = state.lists.map((list) => `
    <option value="${list.id}">${escapeHtml(list.name)}</option>
  `).join('');

  elements.taskListSelect.value = state.lists.some((list) => list.id === currentValue) ? currentValue : 'inbox';
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return structuredClone(DEFAULT_STATE);
  }

  try {
    const parsed = JSON.parse(raw);
    return {
      lists: Array.isArray(parsed.lists) && parsed.lists.length ? parsed.lists : structuredClone(DEFAULT_STATE.lists),
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function makeId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function todayPlusDays(days) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return formatAsIso(date);
}

function todayIso() {
  return formatAsIso(new Date());
}

function startOfMonthIso(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setDate(1);
  return formatAsIso(date);
}

function formatAsIso(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDate(isoDate) {
  return new Intl.DateTimeFormat('zh-Hant-TW', { month: 'short', day: 'numeric' }).format(new Date(`${isoDate}T00:00:00`));
}

function formatCalendarDay(isoDate) {
  return String(new Date(`${isoDate}T00:00:00`).getDate());
}

function formatCalendarLong(isoDate) {
  return new Intl.DateTimeFormat('zh-Hant-TW', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(`${isoDate}T00:00:00`));
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}