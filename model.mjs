export const MAX_TITLE = 240;
export const STORAGE_KEY = 'my-day:v1';

export function localDay(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(date.getFullYear()).padStart(4, '0')}-${month}-${day}`;
}

export function millisecondsToMidnight(now = new Date()) {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return next - now;
}

export function dailyView(tasks, day) {
  const pending = [];
  const completed = [];
  const history = new Map();
  for (const task of tasks) {
    if (task.completedOn === null) pending.push(task);
    else if (task.completedOn === day) completed.push(task);
    else {
      if (!history.has(task.completedOn)) history.set(task.completedOn, []);
      history.get(task.completedOn).push(task);
    }
  }
  return {
    pending,
    completed,
    total: pending.length + completed.length,
    history: [...history].sort(([a], [b]) => b.localeCompare(a)),
  };
}

export function editTask(tasks, id, changes) {
  return tasks.map(task => task.id === id ? { ...task, ...changes } : task);
}

export function deleteTask(tasks, id) {
  return tasks.filter(task => task.id !== id);
}

export function makeTask(title, id, createdOn = null, dueOn = null) {
  const trimmed = title.trim();
  if (!trimmed || trimmed.length > MAX_TITLE) throw new Error('Enter a valid task name.');
  return { id, title: trimmed, completedOn: null, important: false, dueOn, createdOn };
}

export function encode(tasks) {
  return JSON.stringify({ version: 1, tasks }, null, 2);
}

function validDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day + 'T00:00:00Z');
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === day;
}

export function decode(json) {
  const backup = JSON.parse(json);
  if (backup?.version !== 1 || !Array.isArray(backup.tasks)) throw new Error('Invalid backup.');
  const ids = new Set();
  return backup.tasks.map(task => {
    if (!task || typeof task.id !== 'string' || !task.id.trim() || ids.has(task.id)
        || typeof task.title !== 'string'
        || (task.completedOn !== null && !validDay(task.completedOn))
        || (task.important !== undefined && typeof task.important !== 'boolean')
        || (task.dueOn != null && !validDay(task.dueOn))
        || (task.createdOn != null && !validDay(task.createdOn))) {
      throw new Error('Invalid task in backup.');
    }
    ids.add(task.id);
    return {
      ...makeTask(task.title, task.id, task.createdOn ?? null, task.dueOn ?? null),
      completedOn: task.completedOn,
      important: task.important ?? false,
    };
  });
}


export const SORTS = ['creation', 'importance', 'alphabetical', 'due'];

function compareDates(a, b) {
  if (a === b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b);
}

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

export function sortTasks(tasks, sort) {
  const comparisons = {
    creation: (a, b) => (a.createdOn ?? '').localeCompare(b.createdOn ?? ''),
    importance: (a, b) => Number(b.important) - Number(a.important),
    alphabetical: (a, b) => collator.compare(a.title, b.title),
    due: (a, b) => compareDates(a.dueOn, b.dueOn),
  };
  return [...tasks].sort(comparisons[sort]);
}

export function dueTasks(tasks, day) {
  return tasks.filter(task => task.dueOn === day);
}
