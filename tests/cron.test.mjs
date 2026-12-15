import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCron, nextRuns, describe, matches } from '../assets/js/lib/cron.js';

const utc = (s) => new Date(s);
const iso = (ds) => ds.map((d) => d.toISOString().slice(0, 16));

test('describes common schedules', () => {
  assert.equal(describe(parseCron('5 4 * * *')), 'At 04:05.');
  assert.equal(describe(parseCron('*/15 * * * *')), 'At every 15th minute.');
  assert.equal(describe(parseCron('* * * * *')), 'At every minute.');
  assert.equal(describe(parseCron('0 9-17 * * 1-5')), 'At minute 0 past hour 9 through 17 on Monday through Friday.');
  assert.equal(describe(parseCron('0 0 1 * *')), 'At 00:00 on day-of-month 1.');
  assert.equal(describe(parseCron('0 0 13 * 5')), 'At 00:00 on day-of-month 13 or on Friday.');
  assert.equal(describe(parseCron('30 2 * jan,jul sun')), 'At 02:30 on Sunday in January and July.');
  assert.equal(describe(parseCron('0 */2 * * *')), 'At minute 0 past every 2nd hour.');
  assert.equal(describe(parseCron('@weekly')), 'At 00:00 on Sunday.');
});

test('rejects bad lines with a reason', () => {
  for (const [line, want] of [['* * * *', /Expected 5/], ['0 * * * * *', /six fields/], ['60 * * * *', /out of range/], ['5-1 * * * *', /backwards/], ['*/0 * * * *', /above 0/], ['@reboot', /once/], ['0 0 * foo *', /month/]]) {
    assert.throws(() => parseCron(line), want, line);
  }
});

test('next runs in UTC', () => {
  const c = parseCron('*/15 9-17 * * 1-5');
  // 2026-12-18 is a Friday
  assert.deepEqual(iso(nextRuns(c, utc('2026-12-18T17:40:00Z'), 3, true)), ['2026-12-18T17:45', '2026-12-21T09:00', '2026-12-21T09:15']);
});

test('day-of-month OR day-of-week', () => {
  const c = parseCron('0 0 13 * 5');
  const runs = iso(nextRuns(c, utc('2026-12-01T00:00:00Z'), 4, true));
  assert.deepEqual(runs, ['2026-12-04T00:00', '2026-12-11T00:00', '2026-12-13T00:00', '2026-12-18T00:00']);
  assert.ok(matches(c, utc('2026-12-13T00:00:00Z'), true));
});

test('leap day and impossible dates', () => {
  assert.deepEqual(iso(nextRuns(parseCron('0 12 29 2 *'), utc('2026-12-16T00:00:00Z'), 2, true)), ['2028-02-29T12:00', '2032-02-29T12:00']);
  assert.deepEqual(nextRuns(parseCron('0 0 30 2 *'), utc('2026-12-16T00:00:00Z'), 1, true), []);
});

test('7 means Sunday, and names work', () => {
  assert.deepEqual([...parseCron('0 0 * * 7').dow.values], [0]);
  assert.deepEqual([...parseCron('0 0 * * MON-WED').dow.values], [1, 2, 3]);
  assert.deepEqual([...parseCron('5/20 * * * *').minute.values], [5, 25, 45]);
});
