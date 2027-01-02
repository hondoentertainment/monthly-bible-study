const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../js/passages.js');

const folder = path.join(__dirname, '..', 'bible');
const load = (name) => new Function('self', 'BIBLE', fs.readFileSync(path.join(folder, name + '.js'), 'utf8'));
const site = {};
load('index')(site);
const books = site.BIBLE_BOOKS, BIBLE = {};
for (const [code] of books) load(code)({}, BIBLE);
const names = (input) => P.parse(input, books).map((p) => P.label(p, books));

test('every book, chapter and verse is there', () => {
  assert.equal(books.length, 66);
  // These four are footnotes in this translation, as in most modern ones.
  const absent = ['LUK 17:36', 'ACT 8:37', 'ACT 15:34', 'ACT 24:7'];
  let total = 0;
  const missing = [];
  for (const [code, , counts] of books) {
    assert.equal(BIBLE['B' + code].length, counts.length, code);
    counts.forEach((count, c) => {
      const found = new Set(P.cut(BIBLE['B' + code][c], 1, 999).flatMap((b) => b.verses.map(([v, words]) => { assert.ok(words.trim()); return v; })));
      for (let v = 1; v <= count; v++) { total += 1; if (!found.has(v)) missing.push(code + ' ' + (c + 1) + ':' + v); }
    });
  }
  assert.equal(total, 31102);
  assert.deepEqual(missing, absent);
});

test('known verses read as they should', () => {
  const verse = (code, c, v) => P.cut(BIBLE['B' + code][c - 1], v, v).flatMap((b) => b.verses).filter(([n]) => n === v).map(([, t]) => t).join(' ');
  assert.equal(verse('JHN', 11, 35), 'Jesus wept.');
  assert.match(verse('EPH', 4, 29), /^Let no corrupt speech proceed out of your mouth/);
  assert.match(verse('PSA', 23, 1), /^Yahweh is my shepherd/);
});

test('references are read the way people write them', () => {
  assert.deepEqual(names('1 Thessalonians 5:11; eph 4:29'), ['1 Thessalonians 5:11', 'Ephesians 4:29']);
  assert.deepEqual(names('I Thess 5.11 – 13, 16'), ['1 Thessalonians 5:11-13', '1 Thessalonians 5:16']);
  assert.deepEqual(names('ps 23; 1'), ['Psalm 23', 'Psalm 1']);
  assert.deepEqual(names('Phil 4:4-7'), ['Philippians 4:4-7']);
  assert.deepEqual(names('Philemon'), ['Philemon']);
  assert.deepEqual(names('Jude 3-4'), ['Jude 3-4']);
  assert.deepEqual(names('Second John 1:4'), ['2 John 4']);
  assert.deepEqual(names('eph 4:25-5:2'), ['Ephesians 4:25-5:2']);
  assert.deepEqual(names('Gen 1-2'), ['Genesis 1-2']);
  assert.deepEqual(names('Song of Songs 2:10'), ['Song of Solomon 2:10']);
  for (const [, name, counts] of books) {
    assert.equal(names(name + ' 1:1')[0], name.replace('Psalms', 'Psalm') + (counts.length === 1 ? ' 1' : ' 1:1'));
    const label = names(name + ' ' + counts.length + ':' + counts.at(-1))[0];
    assert.deepEqual(names(label), [label], 'a label can be read back');
  }
});

test('mistakes are explained, not guessed at', () => {
  const says = (input, pattern) => assert.throws(() => P.parse(input, books), pattern, input);
  says('', /Type a passage/);
  says('Hezekiah 3:1', /isn’t a book/);
  says('Jo 3:16', /isn’t a book/);
  says('John', /Add a chapter/);
  says('John 30', /John has 21 chapters/);
  says('John 3:99', /John 3 has 36 verses/);
  says('John 3:0', /verses/);
  says('John 3:16-4', /runs backward/);
  says('John 3:x', /can’t read/);
  says('Psalm 1-150', /five chapters/);
  says('3:16', /Start with a book/);
});

test('a study link carries the passage and questions, and damage is noticed', () => {
  const study = { title: 'Words that build', passages: 'Ephesians 4:29', questions: ['What’s “corrupt” here?', 'Who needs this? 🙏'] };
  const hash = P.encodeStudy(study);
  assert.match(hash, /^study=[\w-]+$/);
  assert.deepEqual(P.decodeHash('#' + hash), study);
  assert.equal(P.decodeHash('#' + hash.slice(0, 40)), null);
  assert.equal(P.decodeHash('#study=e30'), null);
  assert.equal(P.decodeHash('#read=John%203%3A16').passages, 'John 3:16');
  assert.equal(P.decodeHash('#read=%'), null);
});

test('the sheet holds what was written and nothing blank', () => {
  const note = P.readNote({ notes: { see: ' Words build. ', live: '  ', odd: 'x' }, verses: { 'EPH 4:29': 'start here', '<b>': 'x' }, answers: { Why: 'Because.' } });
  const text = P.sheetText(P.sheet('Ephesians 4:29', { questions: ['Why', 'How'] }, note, () => 'Let no', books));
  assert.equal(text, 'Ephesians 4:29\n\nVerses I marked\nEphesians 4:29 “Let no”\nstart here\n\nWhat does it say?\nWords build.\n\nWhy\nBecause.\n\nScripture: World English Bible\n');
  assert.ok(P.isEmpty(P.readNote('junk')));
});
