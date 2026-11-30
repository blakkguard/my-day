import {
  dailyView, decode, deleteTask, editTask, encode, localDay, makeTask,
  millisecondsToMidnight, STORAGE_KEY,
} from './model.mjs';

const byId = id => document.getElementById(id);
const addInput = byId('new-title');
const editor = byId('editor');
const editInput = byId('edit-title');
const backupInput = byId('backup-file');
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

function row(task) {
  const item = element('li');
  item.className = 'task';
  const label = element('label');
  const checkbox = element('input');
  checkbox.type = 'checkbox';
  checkbox.checked = task.completedOn !== null;
  const title = element('span', task.title);
  title.classList.toggle('done', checkbox.checked);
  checkbox.addEventListener('change', () => {
    const checked = checkbox.checked;
    const hadFocus = document.activeElement === checkbox;
    message('');
    if (save((current, day) => editTask(current, task.id, { completedOn: checked ? day : null }))) {
      if (hadFocus) document.getElementById(checkbox.id)?.focus({ preventScroll: true });
    } else {
      checkbox.checked = !checked;
    }
  });
  checkbox.id = 'check-' + task.id;
  label.append(checkbox, title);
  const edit = element('button', 'Edit');
  edit.type = 'button';
  edit.id = 'edit-' + task.id;
  edit.setAttribute('aria-label', 'Edit ' + task.title);
  edit.addEventListener('click', () => {
    editingId = task.id;
    editInput.value = task.title;
    byId('edit-status').textContent = '';
    editor.showModal();
  });
  item.append(label, edit);
  return item;
}

function formatDay(day) {
  const [year, month, date] = day.split('-').map(Number);
  const calendarDate = new Date(0);
  calendarDate.setUTCFullYear(year, month - 1, date);
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' }).format(calendarDate);
}

function render() {
  const date = byId('today');
  date.dateTime = renderedDay;
  date.textContent = formatDay(renderedDay);
  const { pending, completed, total, history } = dailyView(tasks, renderedDay);
  const done = completed.length;
  byId('count').textContent = `${done} of ${total} ${total === 1 ? 'task' : 'tasks'} completed`;
  byId('percentage').textContent = `${total ? Math.round(done / total * 100) : 0}%`;
  const progress = byId('progress');
  progress.max = total || 1;
  progress.value = done;
  byId('tasks-list').replaceChildren(...[...pending, ...completed].map(row));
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
      const item = element('li', entry.title);
      item.className = 'done';
      list.append(item);
    }
    group.append(heading, list);
    archive.append(group);
  }
}

function refreshDay() {
  const now = new Date();
  const day = localDay(now);
  if (day !== renderedDay) {
    renderedDay = day;
    render();
  }
  clearTimeout(midnightTimer);
  // Recheck periodically to catch changes to the device clock or time zone.
  midnightTimer = setTimeout(refreshDay, Math.min(millisecondsToMidnight(now) + 25, 60_000));
}

byId('add-form').addEventListener('submit', event => {
  event.preventDefault();
  message('');
  if (save(current => [...current, makeTask(addInput.value, crypto.randomUUID())])) {
    addInput.value = '';
    addInput.focus();
  }
});

byId('edit-form').addEventListener('submit', event => {
  event.preventDefault();
  if (save(current => {
    const { title } = makeTask(editInput.value, editingId);
    return editTask(current, editingId, { title });
  }, byId('edit-status'))) editor.close();
});

byId('cancel').addEventListener('click', () => editor.close());
editor.addEventListener('close', () => {
  (byId('edit-' + editingId) ?? addInput).focus();
});

byId('delete').addEventListener('click', () => {
  if (!confirm('Delete this task?')) return;
  if (save(current => deleteTask(current, editingId), byId('edit-status'))) editor.close();
});

byId('export').addEventListener('click', () => {
  try {
    const blob = new Blob([encode(readTasks())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = element('a');
    link.href = url;
    link.download = `my-day-${localDay()}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch {
    message('Could not read the saved tasks for export.');
  }
});

byId('import').addEventListener('click', () => backupInput.click());
backupInput.addEventListener('change', async () => {
  const file = backupInput.files[0];
  backupInput.value = '';
  if (!file) return;
  let restored;
  try {
    restored = decode(await file.text());
  } catch {
    message('Could not read a valid My Day backup. Your tasks are unchanged.');
    return;
  }
  if (!confirm(`Replace all current tasks and history with ${restored.length} tasks from this backup?`)) return;
  try {
    localStorage.setItem(STORAGE_KEY, encode(restored));
    tasks = restored;
    renderedDay = localDay();
    render();
    message('Backup restored.');
  } catch {
    message('Could not save the backup. Check your browser storage.');
  }
});

try {
  tasks = readTasks();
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
