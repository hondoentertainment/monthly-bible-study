const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const schedule = require('../js/schedule.js');

const root = path.join(__dirname, '..');
global.window = {};
require('../js/config.js');
const config = window.MONTHLY_BIBLE_STUDY_CONFIG;
const next = (iso) => schedule.nextGathering(new Date(iso));

test('finds the next first Sunday, across months and years', () => {
  assert.deepEqual(next('2026-05-01T12:00:00-07:00'), { iso: '2026-05-03', days: 2 });
  assert.deepEqual(next('2026-05-04T12:00:00-07:00'), { iso: '2026-06-07', days: 34 });
  assert.deepEqual(next('2026-12-28T12:00:00-08:00'), { iso: '2027-01-03', days: 6 });
  assert.equal(next('2026-10-31T12:00:00-07:00').iso, '2026-11-01', 'a month that starts on Sunday');
});

test('uses the date in Seattle, not the visitor’s', () => {
  assert.deepEqual(next('2026-06-08T06:59:00Z'), { iso: '2026-06-07', days: 0 });
  assert.equal(next('2026-06-08T07:01:00Z').iso, '2026-07-05');
});

test('always lands on a Sunday from the 1st to the 7th', () => {
  for (let i = 0; i < 1500; i++) {
    const { iso, days } = schedule.nextGathering(new Date(Date.UTC(2026, 0, 1 + i, 20)));
    const date = new Date(iso + 'T00:00:00Z');
    assert.equal(date.getUTCDay(), 0);
    assert.ok(date.getUTCDate() <= 7 && days >= 0 && days <= 35);
  }
});

test('countdown wording', () => {
  assert.deepEqual([0, 1, 9].map(schedule.countdown), ['Today', 'Tomorrow', 'In 9 days']);
});

test('published passages are valid, and mistakes are caught', () => {
  const sessions = schedule.readSessions(config.sessions);
  assert.deepEqual(sessions.map((s) => s.date), sessions.map((s) => s.date).sort().reverse());
  const passages = [{ ref: 'John 1:1', version: 'NIV' }];
  assert.throws(() => schedule.readSessions([{ date: '2026-02-30', passages }]));
  assert.throws(() => schedule.readSessions([{ date: '2026-06-07', passages: [] }]));
  assert.throws(() => schedule.readSessions([{ date: '2026-06-07', passages: [{ ref: 'John 1:1' }] }]));
});

test('photos exist and have descriptions', () => {
  for (const photo of config.galleryPhotos) {
    assert.ok(fs.existsSync(path.join(root, photo.src)), photo.src);
    assert.ok(photo.alt && photo.caption, photo.src);
  }
});

test('the calendar repeats on first Sundays at 4 PM Pacific', () => {
  const ics = fs.readFileSync(path.join(root, 'gatherings.ics'), 'utf8');
  assert.ok(ics.split('\n').slice(0, -1).every((line) => line.endsWith('\r') && line.length <= 76));
  assert.match(ics, /DTSTART;TZID=America\/Los_Angeles:20260503T160000\r\nRRULE:FREQ=MONTHLY;BYDAY=1SU/);
});

test('links inside the page have a target', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(id), '#' + id);
});
