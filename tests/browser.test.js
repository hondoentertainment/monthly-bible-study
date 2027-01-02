// Opens the real page from disk. Outside requests are blocked.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
let browser;
before(async () => { browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }); });
after(() => browser?.close());

async function open(t, options) {
  const page = await browser.newPage(options);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.route(/^https?:/, (route) => route.abort());
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00-08:00'));
  await page.goto(url);
  return page;
}

test('shows the next date, passages and photos', async (t) => {
  const page = await open(t, { timezoneId: 'Asia/Tokyo' });
  assert.match(await page.textContent('.next-date'), /In 6 days\s+Sunday, January 3 · 4 PM PT/);
  assert.equal(await page.getAttribute('.gathering-actions a[href$=".ics"]', 'href'), 'gatherings.ics');
  assert.match(await page.textContent('.study-session'), /May 3, 2026.*1 Thessalonians 5:11 \(NIV\)/s);
  assert.equal(await page.locator('.photo-tile img').count(), 2);
});

test('a photo opens, holds focus and gives it back', async (t) => {
  const page = await open(t);
  await page.locator('.photo-tile').nth(1).click();
  await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(() => document.activeElement.matches('.lightbox__close')));
  await page.keyboard.press('Escape');
  assert.ok(await page.isHidden('#lightbox'));
  assert.ok(await page.evaluate(() => document.activeElement === document.querySelectorAll('.photo-tile')[1]));
});

test('fits a phone and the menu opens', async (t) => {
  const page = await open(t, { viewport: { width: 360, height: 700 } });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.click('.nav__toggle');
  await page.click('#nav-panel a[href="#faqs"]');
  assert.equal(await page.getAttribute('.nav__toggle', 'aria-expanded'), 'false');
});

const prepare = url.replace('index.html', 'prepare.html');

test('a passage is read in context, marked, noted and still there after a reload', async (t) => {
  const page = await open(t);
  await page.click('.verse__prepare >> nth=1');
  await page.waitForSelector('[data-v="EPH 4:29"]');
  assert.equal(await page.locator('#reader .v').count(), 1);
  await page.click('text=Read the whole chapter');
  assert.equal(await page.locator('#reader .vn').count(), 32);
  await page.click('[data-v="EPH 4:29"] .vn');
  await page.fill('[aria-label="Note on Ephesians 4:29"]', 'speech that gives grace');
  await page.fill('[aria-label="What does it say?"]', '<b>Build up</b>');
  await page.reload();
  await page.waitForSelector('.v.is-marked');
  assert.equal(await page.inputValue('[aria-label="What does it say?"]'), '<b>Build up</b>');
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  const sheet = await page.innerText('#sheet');
  assert.match(sheet, /speech that gives grace/);
  assert.match(sheet, /<b>Build up<\/b>/);
  assert.ok(await page.isHidden('#study'));
});

test('a host’s link opens the study with its questions and none of their notes', async (t) => {
  const host = await open(t);
  await host.goto(prepare);
  await host.fill('#ref', 'Jo 3');
  await host.keyboard.press('Enter');
  assert.match(await host.textContent('#find-error'), /isn’t a book/);
  await host.fill('#ref', 'ps 1');
  await host.keyboard.press('Enter');
  await host.waitForSelector('.b-q2');
  await host.fill('[aria-label="What does it say?"]', 'private');
  await host.click('#host summary');
  await host.fill('#host-title', 'Two ways');
  await host.fill('#host-questions', 'What is the tree like?\n\nWho is the chaff?');
  const link = await host.inputValue('#host-link');
  const guest = await open(t, { viewport: { width: 360, height: 700 } });
  await guest.goto(link);
  await guest.waitForSelector('.b-q2');
  assert.equal(await guest.textContent('h1'), 'Two ways');
  assert.equal(await guest.locator('.prep-question').count(), 2);
  assert.equal(await guest.inputValue('[aria-label="What does it say?"]'), '');
  assert.ok(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await guest.goto('about:blank');
  await guest.goto(link.slice(0, -20));
  assert.match(await guest.textContent('#find-error'), /incomplete/);
});
