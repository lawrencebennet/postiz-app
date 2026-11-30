// Browser QA for the PED calendar month navigation (LOCAL ONLY). usage: node neptive/dev/qa-calendar.mjs
// Seeds the 3-month Casa Pandora plan (seed-calendar.sh), then drives agency + client portal at 1440x900 and 390x844:
// walks every month forward and back, checks the limits, the counts, the Rome-midnight cases and the keyboard.
// Shots + log in neptive/dev/.data/shots/calendar/. Needs the local stack (stack.sh up + app) and system chromium.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';

const require = createRequire(os.homedir() + '/.local/share/mise/installs/npm-playwright/latest/node_modules/');
const { chromium } = require('playwright');
const ROOT = new URL('../../', import.meta.url).pathname;
const SHOTS = process.env.PZN_SHOTS || new URL('./.data/shots/calendar/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const BASE = process.env.PZN_BASE || 'http://localhost:4200';
const DB = process.env.PZN_DB || 'postiz-db';
const ORG = 'd6d585e7-d225-4225-9f96-d8b595c53d72';
const CUSTOMER = 'fd131113-859b-4d55-9567-4c4d4ce68352';
const CLIENT_USER = 'b5d2d89c-20f1-489c-9152-729e88f40890';
const log = [];
let failures = 0;
const say = (line) => { log.push(line); console.log(line); };
const check = (ok, what) => { if (!ok) failures += 1; say(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };

const psql = (sql) =>
  execFileSync('docker', ['exec', '-i', 'pzn-postgres', 'psql', '-U', 'postiz-app', '-d', DB, '-At', '-c', sql]).toString().trim();
execFileSync(ROOT + 'neptive/dev/seed-calendar.sh', { stdio: 'pipe', env: { ...process.env, PZN_DB: DB } });
function magicLink() {
  const token = crypto.randomBytes(24).toString('hex');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  psql(`insert into neptive_magic_links(id,"tokenHash","clientUserId","customerId","orgId","expiresAt") values (gen_random_uuid()::text,'${hash}','${CLIENT_USER}','${CUSTOMER}','${ORG}', now() + interval '1 hour')`);
  return token;
}

const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const settle = async (page, ms = 1200) => { await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(ms); };
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
async function shot(page, name) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: SHOTS + name + '.png' });
  say(`shot ${name}.png  horizontal overflow: ${await overflow(page)}px`);
}
const newSession = async (viewport, role) => {
  const mobile = viewport.width < 500;
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, timezoneId: process.env.PZN_TZ || 'America/New_York' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => say('PAGEERROR ' + e.message.slice(0, 200)));
  page.on('console', (m) => m.type() === 'error' && say(`CONSOLE ${role} ` + m.text().slice(0, 200)));
  if (role === 'agency') {
    await page.goto(BASE + '/auth/login', { waitUntil: 'networkidle' });
    await page.fill('input[name="email"]', 'admin@neptive.com');
    await page.fill('input[name="password"]', process.env.ADMIN_PASSWORD || 'neptive-local-admin');
    await page.click('button[type="submit"]');
    await page.waitForURL((u) => !u.pathname.startsWith('/auth'), { timeout: 60000 }).catch(() => {});
  } else {
    await page.goto(`${BASE}/portal/magic/${magicLink()}`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /continue|continua/i }).click();
    await page.waitForURL(/\/portal$/, { timeout: 30000 }).catch(() => {});
  }
  return { ctx, page };
};
const hideInspector = async (page) => {
  const hide = page.getByText('Hide Inspector for a day');
  if (await hide.count()) await hide.first().click().catch(() => {});
};

const MONTHS = ['Novembre 2026', 'Dicembre 2026', 'Gennaio 2027', 'Febbraio 2027', 'Marzo 2027'];
const COUNTS = { 'Novembre 2026': 2, 'Dicembre 2026': 3, 'Gennaio 2027': 2, 'Febbraio 2027': 0, 'Marzo 2027': 1 };
const LABEL = (n) => (n === 0 ? 'Nessun contenuto' : n === 1 ? '1 contenuto' : `${n} contenuti`);

async function walk(page, cal, prefix, where) {
  const title = cal.getByRole('group', { name: 'Mese del calendario' });
  const prev = cal.getByRole('button', { name: /^Mese precedente/ });
  const next = cal.getByRole('button', { name: /^Mese successivo/ });
  const chips = cal.getByRole('group', { name: 'Vai al mese' });
  await title.waitFor({ timeout: 20000 });
  const current = async () => (await title.innerText()).replace(/\s+/g, ' ');
  // the plan is Nov-Jan, today (2026-11-30 or later) may or may not be inside: just read where it opened
  say(`${where}: opened on "${await current()}"`);
  // chips: Nov..Mar, with counts
  const chipText = (await chips.getByRole('button').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '));
  say(`${where}: chips ${JSON.stringify(chipText)}`);
  check(chipText.length === MONTHS.length, `${where}: one chip per reachable month (Nov-Mar, March only because an item sits there)`);
  check(/1 nov 2026 → 31 gen 2027/i.test(await cal.innerText()), `${where}: period label is Rome time, whatever the browser zone (${process.env.PZN_TZ || 'America/New_York'})`);
  // go to the first month by the previous button, never past it
  for (let i = 0; i < 6 && (await prev.isEnabled()); i += 1) await prev.click();
  check(/Novembre 2026/.test(await current()), `${where}: previous stops at Novembre 2026`);
  check(await prev.isDisabled(), `${where}: previous disabled on the first month`);
  let n = 0;
  for (const month of MONTHS) {
    check((await current()).startsWith(month), `${where}: header shows ${month}`);
    check((await current()).includes(LABEL(COUNTS[month])), `${where}: ${month} says "${LABEL(COUNTS[month])}"`);
    const cards = await cal.locator('[data-day] button, [data-day] [role=button]').count();
    check(cards === COUNTS[month], `${where}: ${month} grid holds ${COUNTS[month]} cards (found ${cards})`);
    if (month === 'Febbraio 2027') check(await cal.getByText(/Nessun contenuto in febbraio 2027/).isVisible(), `${where}: empty month says so`);
    if (month === 'Gennaio 2027') check((await current()).length > 0 && !(await cal.getByText('Fuori dal periodo del piano').count()), `${where}: Gennaio is inside the period`);
    if (month === 'Marzo 2027') check(await cal.getByText('Fuori dal periodo del piano').isVisible(), `${where}: Marzo flagged as outside the period`);
    if (month === 'Dicembre 2026') {
      const first = await cal.locator('[data-day="2026-12-01"]').innerText();
      const lastNov = await cal.locator('[data-day="2026-12-31"]').innerText();
      check(/00:30/.test(first), `${where}: 1 dicembre 00:30 Roma is on 1 dicembre (cell: ${first.replace(/\s+/g, ' ').slice(0, 60)})`);
      check(!/00:30/.test(lastNov), `${where}: 31 dicembre has no 00:30 item`);
    }
    if (month === 'Novembre 2026') {
      const last = await cal.locator('[data-day="2026-11-30"]').innerText();
      check(/23:30/.test(last), `${where}: 30 novembre 23:30 Roma stays on 30 novembre`);
    }
    if (month === 'Gennaio 2027') {
      const first = await cal.locator('[data-day="2027-01-01"]').innerText();
      check(/00:30/.test(first), `${where}: 1 gennaio 00:30 Roma is on 1 gennaio (year change)`);
    }
    await cal.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 0));
    await shot(page, `${prefix}-${String(++n).padStart(2, '0')}-${month.toLowerCase().replace(' ', '-')}`);
    if (month !== MONTHS.at(-1)) await next.click();
  }
  check(await next.isDisabled(), `${where}: next disabled on the last month`);
  // back with the chips and with the keyboard
  await chips.getByRole('button', { name: /^Dicembre 2026/ }).click();
  check((await current()).startsWith('Dicembre 2026'), `${where}: chip jumps to Dicembre 2026`);
  check((await chips.getByRole('button', { name: /^Dicembre 2026/ }).getAttribute('aria-pressed')) === 'true', `${where}: active chip has aria-pressed`);
  await next.focus();
  await page.keyboard.press('Enter');
  check((await current()).startsWith('Gennaio 2027'), `${where}: keyboard Enter on "Mese successivo" moves forward`);
  await prev.focus();
  await page.keyboard.press('Space');
  check((await current()).startsWith('Dicembre 2026'), `${where}: keyboard Space on "Mese precedente" moves back`);
}

// ---- agency, 1440
{
  const { ctx, page } = await newSession({ width: 1440, height: 900 }, 'agency');
  await page.goto(`${BASE}/agency/${CUSTOMER}/ped`, { waitUntil: 'networkidle' });
  await settle(page, 2500);
  await hideInspector(page);
  const cal = page.locator('div.min-w-0').filter({ has: page.getByRole('group', { name: 'Vai al mese' }) }).last();
  await walk(page, cal, '1440-agency', 'agency 1440');
  // the two-month plan has no chips
  const two = page.getByRole('group', { name: 'Mese del calendario' });
  say(`agency 1440: calendars on the page ${await two.count()}, chip groups ${await page.getByRole('group', { name: 'Vai al mese' }).count()}`);
  await ctx.close();
}
// ---- portal, 1440 (calendar sits in a collapsed <details>)
{
  const { ctx, page } = await newSession({ width: 1440, height: 900 }, 'client');
  await page.goto(`${BASE}/portal/ped`, { waitUntil: 'networkidle' });
  await settle(page, 2000);
  const details = page.locator('details').filter({ has: page.locator('[aria-label="Vai al mese"]') });
  await details.locator('summary').click();
  await walk(page, details, '1440-portal', 'portal 1440');
  await ctx.close();
}
// ---- phones: the list shows every item of the plan
{
  const agency = await newSession({ width: 390, height: 844 }, 'agency');
  await agency.page.goto(`${BASE}/agency/${CUSTOMER}/ped`, { waitUntil: 'networkidle' });
  await settle(agency.page, 2500);
  await hideInspector(agency.page);
  const group = agency.page.getByRole('group', { name: 'Mese del calendario' });
  check((await group.first().isVisible().catch(() => false)) === false, 'agency 390: month controls hidden with the grid');
  await shot(agency.page, '390-agency-ped-top');
  const list = agency.page.locator('div.md\\:hidden.flex.flex-col').filter({ hasText: 'Novembre: apertura del mese' }).first();
  const cards = await list.locator('button, [role=button]').count();
  say(`agency 390: mobile list cards ${cards}`);
  check(cards >= 8, 'agency 390: mobile list holds all 8 dated items of the 3-month plan (Nov..Mar) + the undated one');
  await list.scrollIntoViewIfNeeded();
  await shot(agency.page, '390-agency-ped-list');
  await agency.ctx.close();

  const client = await newSession({ width: 390, height: 844 }, 'client');
  await client.page.goto(`${BASE}/portal/ped`, { waitUntil: 'networkidle' });
  await settle(client.page, 2000);
  await shot(client.page, '390-portal-ped-top');
  const feed = await client.page.getByText('Novembre: apertura del mese').count();
  check(feed > 0, 'portal 390: the slot feed lists the plan items (calendar hidden on phones)');
  await client.page.getByText('Marzo 2027').first().scrollIntoViewIfNeeded().catch(() => {});
  await shot(client.page, '390-portal-ped-feed');
  await client.ctx.close();
}
await browser.close();
writeFileSync(SHOTS + 'log.txt', log.join('\n') + '\n');
say(failures ? `\n${failures} FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
