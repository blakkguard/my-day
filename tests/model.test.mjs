import assert from 'node:assert/strict';
import test from 'node:test';
import {
  dailyView, decode, deleteTask, dueTasks, editTask, encode, localDay, makeTask, millisecondsToMidnight, sortTasks,
} from '../model.mjs';

process.env.TZ = 'America/New_York';

test('add, edit, complete, reopen and delete a task', () => {
  const day = '2026-11-29';
  const added = [makeTask('  Water plants  ', 'a')];
  assert.equal(added[0].title, 'Water plants');
  assert.throws(() => makeTask('   ', 'b'));
  assert.throws(() => makeTask('x'.repeat(241), 'b'));
  const edited = editTask(added, 'a', { title: 'Water the fern' });
  assert.equal(edited[0].title, 'Water the fern');
  const completed = editTask(edited, 'a', { completedOn: day });
  assert.equal(dailyView(completed, day).completed.length, 1);
  assert.equal(dailyView(completed, day).total, 1);
  const reopened = editTask(completed, 'a', { completedOn: null });
  assert.equal(dailyView(reopened, day).completed.length, 0);
  assert.deepEqual(dailyView(reopened, day).pending, edited);
  assert.deepEqual(deleteTask(reopened, 'a'), []);
});

test('local midnight separates today from history even when UTC is already tomorrow', () => {
  const before = new Date('2026-11-30T04:59:59.900Z');
  const after = new Date(+before + 100);
  assert.equal(localDay(before), '2026-11-29');
  assert.equal(millisecondsToMidnight(before), 100);
  assert.equal(localDay(after), '2026-11-30');
  const tasks = [{ ...makeTask('Read', 'a'), completedOn: localDay(before) }];
  assert.equal(dailyView(tasks, localDay(before)).completed.length, 1);
  assert.deepEqual(dailyView(tasks, localDay(after)).history, [[localDay(before), tasks]]);
  assert.equal(dailyView(tasks, localDay(after)).total, 0);
});

test('unfinished tasks carry over across several days and preserve grouped history', () => {
  const pending = makeTask('Read', 'a');
  const yesterday = { ...makeTask('Walk', 'b'), completedOn: '2026-11-28' };
  const earlier = { ...makeTask('Write', 'c'), completedOn: '2026-11-24' };
  const tasks = decode(encode([earlier, pending, yesterday]));
  const view = dailyView(tasks, '2026-12-04');
  assert.deepEqual(view.pending, [pending]);
  assert.deepEqual(view.history, [['2026-11-28', [yesterday]], ['2026-11-24', [earlier]]]);
  assert.equal(view.total, 1);
  assert.deepEqual(dailyView(tasks, '2026-12-05'), view);
});

test('next midnight follows 23-hour and 25-hour local days', () => {
  assert.equal(millisecondsToMidnight(new Date(2026, 2, 8)), 23 * 3_600_000);
  assert.equal(millisecondsToMidnight(new Date(2026, 10, 1)), 25 * 3_600_000);
});

test('backup round trips and rejects malformed, unsupported or inconsistent data', () => {
  const task = { ...makeTask('Plan <next> week', 'a'), completedOn: '2028-02-29' };
  assert.deepEqual(decode(encode([task])), [task]);
  assert.throws(() => decode('{'));
  assert.throws(() => decode('{"version":2,"tasks":[]}'));
  assert.throws(() => decode(encode([task, task])));
  assert.throws(() => decode(encode([{ ...task, completedOn: '2026-02-29' }])));
  assert.throws(() => decode(encode([{ ...task, completedOn: undefined }])));
});

test('priority and due dates survive backup and rollover, and legacy backups still load', () => {
  const legacy = decode('{"version":1,"tasks":[{"id":"old","title":"Old","completedOn":null}]}')[0];
  assert.deepEqual(legacy, makeTask('Old', 'old'));
  const flagged = { ...makeTask('Call', 'new', '2026-11-29', '2026-12-02'), important: true };
  const restored = decode(encode([flagged, legacy]));
  assert.deepEqual(restored, [flagged, legacy]);
  assert.deepEqual(dailyView(restored, '2026-12-04').pending, restored);
  assert.deepEqual(dueTasks(restored, '2026-12-02'), [flagged]);
  assert.deepEqual(dueTasks(restored, '2026-12-04'), []);
  assert.throws(() => decode(encode([{ ...flagged, dueOn: '2026-02-29' }])));
  assert.throws(() => decode(encode([{ ...flagged, important: 'yes' }])));
});

test('sorts by importance, name, due date and creation date without changing task storage order', () => {
  const tasks = [
    makeTask('Zulu', 'z', '2026-11-30'),
    { ...makeTask('Beta', 'b', '2026-12-01', '2026-12-02'), important: true },
    makeTask('alpha', 'a', '2026-11-29', '2026-12-01'),
    makeTask('Legacy', 'l'),
  ];
  const ids = sort => sortTasks(tasks, sort).map(task => task.id).join('');
  assert.equal(ids('importance'), 'bzal');
  assert.equal(ids('alphabetical'), 'ablz');
  assert.equal(ids('due'), 'abzl');
  assert.equal(ids('creation'), 'lazb');
  assert.equal(tasks.map(task => task.id).join(''), 'zbal');
});

test('restoring a past completion returns it to today and preserves its priority and due date', () => {
  const task = {
    ...makeTask('Call', 'a', '2026-11-28', '2026-12-02'),
    completedOn: '2026-11-29',
    important: true,
  };
  const day = '2026-12-01';
  assert.deepEqual(dailyView([task], day).history, [['2026-11-29', [task]]]);
  const restored = editTask([task], task.id, { completedOn: null });
  assert.deepEqual(dailyView(restored, day), {
    pending: [{ ...task, completedOn: null }], completed: [], total: 1, history: [],
  });
});
