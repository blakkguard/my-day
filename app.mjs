import {
  dailyView, decode, deleteTask, dueTasks, editTask, encode, localDay, makeTask,
  millisecondsToMidnight, sortTasks, SORTS, STORAGE_KEY,
} from './model.mjs';

const byId = id => document.getElementById(id);
const addInput = byId('new-title');
const editor = byId('editor');
const calendarEditor = byId('calendar-editor');
const calendarAddTitle = byId('calendar-add-title');
const calendarAddDate = byId('calendar-add-date');
const calendarAddStatus = byId('calendar-add-status');
const editInput = byId('edit-title');
const backupInput = byId('backup-file');
const backupStatus = byId('backup-status');
const calendarPanel = byId('calendar-panel');
const dueInput = byId('edit-due');
const sortInput = byId('sort');
const sortKey = 'my-day:sort';
let selectedDay = localDay();
const calendarDate = day => new Date(day + 'T00:00:00Z');
const calendarKey = date => date.toISOString().slice(0, 10);
const monthStart = day => calendarDate(day.slice(0, 7) + '-01');
let calendarMonth = monthStart(selectedDay);
let tasks = [];
let renderedDay;
let midnightTimer;
let editingId;

function message(text) {
  byId('status').textContent = text;
}

function readTasks() {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === null ? [] : decode(stored);
}

function save(update, errorTarget = byId('status')) {
  try {
    const day = localDay();
    const next = update(readTasks(), day);
    localStorage.setItem(STORAGE_KEY, encode(next));
    tasks = next;
    renderedDay = day;
    render();
    return true;
  } catch (error) {
    errorTarget.textContent = error.message === 'Enter a valid task name.'
      ? error.message : 'Could not save tasks. Check your browser storage or restore a backup.';
    return false;
  }
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function setCompleted(id, completed) {
  message('');
  return save((current, day) => editTask(current, id, { completedOn: completed ? day : null }));
}

function row(task) {
  const item = element('li');
  item.className = 'task';
  const label = element('label');
  const checkbox = element('input');
  checkbox.type = 'checkbox';
  checkbox.checked = task.completedOn !== null;
  const title = element('span', task.title);
  title.id = 'title-' + task.id;
  checkbox.setAttribute('aria-labelledby', title.id);
  title.classList.toggle('done', checkbox.checked);
  checkbox.addEventListener('change', () => {
    const checked = checkbox.checked;
    const hadFocus = document.activeElement === checkbox;
    if (setCompleted(task.id, checked)) {
      if (hadFocus) document.getElementById(checkbox.id)?.focus({ preventScroll: true });
    } else {
      checkbox.checked = !checked;
    }
  });
  checkbox.id = 'check-' + task.id;
  const description = element('span');
  description.append(title);
  if (task.dueOn) {
    const due = element('time', 'Due ' + formatDay(task.dueOn, 'medium'));
    due.dateTime = task.dueOn;
    due.className = 'task-due';
    description.append(due);
  }
  label.append(checkbox, description);
  const edit = element('button', 'Edit');
  edit.type = 'button';
  edit.id = 'edit-' + task.id;
  edit.setAttribute('aria-label', 'Edit ' + task.title);
  edit.addEventListener('click', () => {
    editingId = task.id;
    editInput.value = task.title;
    dueInput.value = task.dueOn ?? '';
    byId('edit-status').textContent = '';
    editor.showModal();
  });
  const star = element('button', task.important ? '★' : '☆');
  star.type = 'button';
  star.id = 'star-' + task.id;
  star.className = 'star';
  star.setAttribute('aria-label', 'Important: ' + task.title);
  star.setAttribute('aria-pressed', String(task.important));
  star.addEventListener('click', () => {
    const hadFocus = document.activeElement === star;
    message('');
    if (save(current => {
      const latest = current.find(entry => entry.id === task.id);
      return latest ? editTask(current, task.id, { important: !latest.important }) : current;
    }) && hadFocus) byId(star.id)?.focus({ preventScroll: true });
  });
  item.append(label, star, edit);
  return item;
}

function formatDay(day, dateStyle = 'full') {
  return new Intl.DateTimeFormat(undefined, { dateStyle, timeZone: 'UTC' }).format(calendarDate(day));
}

function renderCalendar() {
  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: 'long', year: 'numeric', timeZone: 'UTC',
  });
  byId('calendar-month').textContent = monthLabel.format(calendarMonth);
  byId('previous-month').disabled = calendarKey(calendarMonth) === '0001-01-01';
  byId('next-month').disabled = calendarKey(calendarMonth) === '9999-12-01';
  const grid = byId('calendar-days');
  grid.replaceChildren();
  const weekdays = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' });
  const date = new Date('2024-01-07T00:00:00Z');
  for (let i = 0; i < 7; i++) {
    grid.append(element('span', weekdays.format(date)));
    date.setUTCDate(date.getUTCDate() + 1);
  }
  for (let i = 0; i < calendarMonth.getUTCDay(); i++) grid.append(element('span'));
  const month = calendarMonth.getUTCMonth();
  const datesWithTasks = new Set(tasks.map(task => task.dueOn));
  date.setTime(+calendarMonth);
  while (date.getUTCMonth() === month) {
    const day = calendarKey(date);
    const hasTasks = datesWithTasks.has(day);
    const button = element('button', String(date.getUTCDate()));
    button.type = 'button';
    button.id = 'calendar-' + day;
    button.classList.toggle('has-tasks', hasTasks);
    button.setAttribute('aria-label', formatDay(day) + (hasTasks ? ', tasks due' : ''));
    button.setAttribute('aria-pressed', String(day === selectedDay));
    if (day === renderedDay) button.setAttribute('aria-current', 'date');
    button.addEventListener('click', () => {
      selectedDay = day;
      renderCalendar();
      byId(button.id).focus({ preventScroll: true });
    });
    grid.append(button);
    date.setUTCDate(date.getUTCDate() + 1);
  }
  byId('agenda-heading').textContent = formatDay(selectedDay, 'medium');
  const entries = sortTasks(dueTasks(tasks, selectedDay), sortInput.value);
  const agenda = byId('agenda');
  agenda.replaceChildren();
  for (const task of entries) {
    const item = element('li', task.title);
    item.className = 'agenda-item';
    item.classList.toggle('done', task.completedOn !== null);
    if (task.important) {
      const flag = element('span', ' ★');
      flag.setAttribute('aria-label', 'Important');
      item.append(flag);
    }
    agenda.append(item);
  }
  byId('agenda-empty').hidden = entries.length > 0;
}

function render() {
  const date = byId('today');
  date.dateTime = renderedDay;
  date.textContent = formatDay(renderedDay);
  const { pending, completed, total, history } = dailyView(tasks, renderedDay);
  const done = completed.length;
  const percent = total ? Math.round(done / total * 100) : 0;
  const progress = byId('percentage');
  progress.textContent = percent + '%';
  progress.setAttribute('aria-valuenow', String(percent));
  const sort = sortInput.value;
  byId('tasks-list').replaceChildren(...[
    ...sortTasks(pending, sort), ...sortTasks(completed, sort),
  ].map(row));
  byId('empty').hidden = total > 0;

  if (done) {
    history.push([renderedDay, completed]);
    history.sort(([a], [b]) => b.localeCompare(a));
  }
  const archive = byId('history');
  archive.replaceChildren();
  if (!history.length) archive.append(element('p', 'No completed tasks yet.'));
  for (const [day, entries] of history) {
    const group = element('section');
    group.className = 'archived';
    const heading = element('h3', formatDay(day));
    const list = element('ul');
    for (const entry of entries) {
      const item = element('li');
      item.className = 'history-task';
      const title = element('span', entry.title);
      title.className = 'done';
      const restore = element('button', 'Restore');
      restore.type = 'button';
      restore.setAttribute('aria-label', 'Restore ' + entry.title);
      restore.addEventListener('click', () => {
        if (setCompleted(entry.id, false)) {
          const checkbox = byId('check-' + entry.id);
          checkbox?.focus();
          message('Task restored to today’s list.');
        }
      });
      item.append(title, restore);
      list.append(item);
    }
    group.append(heading, list);
    archive.append(group);
  }
  if (calendarPanel.open) renderCalendar();
}

function refreshDay() {
  const now = new Date();
  const day = localDay(now);
  if (day !== renderedDay) {
    if (selectedDay === renderedDay && !calendarEditor.open) {
      selectedDay = day;
      calendarMonth = monthStart(day);
    }
    renderedDay = day;
    render();
  }
  clearTimeout(midnightTimer);
  // Recheck periodically to catch changes to the device clock or time zone.
  midnightTimer = setTimeout(refreshDay, Math.min(millisecondsToMidnight(now) + 25, 60_000));
}

function addTask(title, dueOn, errorTarget) {
  return save((current, day) => [
    ...current, makeTask(title, crypto.randomUUID(), day, dueOn),
  ], errorTarget);
}

byId('calendar-add').addEventListener('click', () => {
  calendarAddTitle.value = '';
  calendarAddDate.dataset.day = selectedDay;
  calendarAddDate.textContent = 'Due ' + formatDay(selectedDay);
  calendarAddStatus.textContent = '';
  calendarEditor.showModal();
});

byId('calendar-add-form').addEventListener('submit', event => {
  event.preventDefault();
  if (addTask(calendarAddTitle.value, calendarAddDate.dataset.day, calendarAddStatus)) {
    calendarEditor.close();
  }
});

byId('calendar-add-cancel').addEventListener('click', () => calendarEditor.close());

byId('add-form').addEventListener('submit', event => {
  event.preventDefault();
  message('');
  if (addTask(addInput.value, null)) {
    addInput.value = '';
    addInput.focus();
  }
});

byId('edit-form').addEventListener('submit', event => {
  event.preventDefault();
  if (save(current => {
    const { title } = makeTask(editInput.value, editingId);
    return editTask(current, editingId, { title, dueOn: dueInput.value || null });
  }, byId('edit-status'))) editor.close();
});

byId('clear-due').addEventListener('click', () => {
  dueInput.value = '';
  dueInput.focus();
});

sortInput.addEventListener('change', () => {
  render();
  try {
    localStorage.setItem(sortKey, sortInput.value);
  } catch {
    message('Could not save your sort preference.');
  }
});

byId('calendar-open').addEventListener('click', () => {
  renderCalendar();
  calendarPanel.showModal();
});

for (const [id, offset] of [['previous-month', -1], ['next-month', 1]]) {
  byId(id).addEventListener('click', () => {
    calendarMonth.setUTCMonth(calendarMonth.getUTCMonth() + offset);
    selectedDay = calendarKey(calendarMonth);
    renderCalendar();
  });
}

byId('cancel').addEventListener('click', () => editor.close());
editor.addEventListener('close', () => {
  (byId('edit-' + editingId) ?? addInput).focus();
});

byId('delete').addEventListener('click', () => {
  if (!confirm('Delete this task?')) return;
  if (save(current => deleteTask(current, editingId), byId('edit-status'))) editor.close();
});

byId('export').addEventListener('click', () => {
  backupStatus.textContent = '';
  try {
    const blob = new Blob([encode(readTasks())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = element('a');
    link.href = url;
    link.download = `my-day-${localDay()}.json`;
    byId('backup').append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch {
    backupStatus.textContent = 'Could not read the saved tasks for export.';
  }
});

byId('import').addEventListener('click', () => {
  backupStatus.textContent = '';
  backupInput.click();
});
backupInput.addEventListener('change', async () => {
  const file = backupInput.files[0];
  backupInput.value = '';
  if (!file) return;
  let restored;
  try {
    restored = decode(await file.text());
  } catch {
    backupStatus.textContent = 'Could not read a valid My Day backup. Your tasks are unchanged.';
    return;
  }
  if (!confirm(`Replace all current tasks and history with ${restored.length} tasks from this backup?`)) return;
  try {
    localStorage.setItem(STORAGE_KEY, encode(restored));
    tasks = restored;
    renderedDay = localDay();
    render();
    backupStatus.textContent = 'Backup restored.';
  } catch {
    backupStatus.textContent = 'Could not save the backup. Check your browser storage.';
  }
});

try {
  tasks = readTasks();
  const savedSort = localStorage.getItem(sortKey);
  if (SORTS.includes(savedSort)) sortInput.value = savedSort;
} catch {
  message('Could not read saved tasks. Check your browser storage or restore a backup.');
}

refreshDay();
window.addEventListener('pageshow', refreshDay);
window.addEventListener('focus', refreshDay);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshDay();
});
window.addEventListener('storage', event => {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  try {
    tasks = readTasks();
    renderedDay = localDay();
    render();
  } catch {
    message('Could not read saved tasks.');
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    if (!byId('status').textContent) message('Offline setup is unavailable. Try reloading over HTTPS.');
  });
}
