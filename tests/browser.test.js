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
