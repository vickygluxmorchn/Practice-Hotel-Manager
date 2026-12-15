import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const UI = 'http://localhost:5173';
const API = 'http://127.0.0.1:8000/api/ops';
const results = [];
const pageErrors = [];
const check = (name, ok, extra = '') => { results.push({ name, ok, extra }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function bodyHas(page, text) {
  return page.evaluate((t) => document.body.innerText.includes(t), text);
}
async function waitForText(page, text, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { if (await bodyHas(page, text)) return true; await sleep(200); }
  return false;
}
async function clickButton(page, text) {
  const handles = await page.$$('button, a, [role=button]');
  for (const h of handles) {
    const t = await page.evaluate((el) => (el.innerText || el.textContent || '').trim(), h);
    if (t === text || (t && t.includes(text))) { await h.click(); return true; }
  }
  return false;
}
async function apiGet(path, token) {
  const r = await fetch(`${API}/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  return r.json();
}
async function token(username, password) {
  const r = await fetch(`${API}/token/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
  return { status: r.status, body: await r.json() };
}

const browser = await puppeteer.launch({
  args: chromium.args, executablePath: await chromium.executablePath(), headless: true, defaultViewport: { width: 1400, height: 900 },
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));

  // 1. Signed out, the dashboard sends you to the sign-in page
  await page.goto(`${UI}/admin.html`, { waitUntil: 'networkidle0' });
  check('signed-out admin redirects to login', page.url().endsWith('/login.html'), page.url());

  // 2. Wrong password shows a readable message
  await page.type('#kc-user', 'manager');
  await page.type('#kc-pass', 'wrong-password');
  await page.click('.kc-login-submit');
  const wrong = await waitForText(page, 'Invalid username or password.');
  check('wrong password shows readable error', wrong);

  // 3. Right password opens the dashboard
  await page.goto(`${UI}/login.html`, { waitUntil: 'networkidle0' });
  await page.type('#kc-user', 'manager');
  await page.type('#kc-pass', 'Luxmor#2026');
  await page.click('.kc-login-submit');
  await page.waitForFunction(() => location.pathname.endsWith('/admin.html'), { timeout: 15000 });
  check('valid sign-in opens the manager', page.url().endsWith('/admin.html'));
  check('order queue shows demo orders', await waitForText(page, 'Meera Iyer'));

  // 4. Accept a New order from its details
  const acceptClicked = await page.evaluate(() => {
    const row = [...document.querySelectorAll('tr')].find((r) => r.innerText && r.innerText.includes('Meera Iyer'));
    const btn = row && row.querySelector('.view-order-btn');
    if (!btn) return false;
    btn.click();
    return true;
  });
  check('opened order details for Meera Iyer (DEMO-1001)', acceptClicked);
  if (await waitForText(page, 'Accept Order', 5000)) {
    await clickButton(page, 'Accept Order');
  }
  await sleep(1500);
  const afterAccept = await apiGet('orders/', (await token('manager', 'Luxmor#2026')).body.access);
  const demo1 = afterAccept.find((o) => o.platform_order_id === 'DEMO-1001');
  check('accepting in the UI updates the server', demo1 && demo1.status === 'ORDER_ACCEPTED', demo1 && demo1.status);

  // 5. Create a new order through the form
  check('clicked New Order', await clickButton(page, 'New Order'));
  await page.waitForSelector('input[placeholder="Enter customer name"]');
  await page.type('input[placeholder="Enter customer name"]', 'Browser Test Customer');
  await page.type('input[placeholder="Enter phone number"]', '9123456789');
  await page.type('input[placeholder="Enter delivery address"]', '1, Test Street');
  await page.evaluate(() => {
    const sel = [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.text === 'Select branch'));
    sel.setAttribute('data-e2e', 'branch');
  });
  await page.select('select[data-e2e=branch]', '1');
  await page.waitForFunction(() => !document.body.innerText.includes('Loading menu items'), { timeout: 15000 });
  await page.waitForSelector('button[aria-label^="Add "]');
  await page.click('button[aria-label^="Add "]');
  await sleep(300);
  await page.click('button[type=submit].new-order-btn');
  check('order success message shows', await waitForText(page, 'Order created successfully!', 15000));
  const after = await apiGet('orders/', (await token('manager', 'Luxmor#2026')).body.access);
  check('new order saved on server', after.some((o) => o.customer_name === 'Browser Test Customer'), `${after.length} orders total`);

  // 6. Other modules load their data
  const pages = [
    ['Stock Management', 'Basmati Rice'],
    ['Delivery Partners', 'Swift Riders'],
    ['Staff Accounts', 'Create kitchen login'],
    ['Settings', 'Cafe Profile'],
    ['Kitchen Operations', 'Kitchen Dashboard'],
    ['Dashboard', 'Total Orders'],
  ];
  for (const [nav, expect] of pages) {
    await clickButton(page, nav);
    const ok = await waitForText(page, expect, 10000);
    check(`module "${nav}" shows "${expect}"`, ok);
  }
  await clickButton(page, 'Delivery Partners');
  check('riders listed under delivery partners', await waitForText(page, 'Arun Kumar', 10000));

  // 7. Logout returns to sign-in and the dashboard is locked again
  await clickButton(page, 'Logout');
  await page.waitForFunction(() => location.pathname.endsWith('/login.html'), { timeout: 10000 });
  check('logout returns to sign-in', page.url().endsWith('/login.html'));

  // 8. Partner account cannot sign in to the manager
  const partner = await token('swiftriders', 'Partner#2026');
  check('partner login is refused by the manager API', partner.status === 401);
} catch (e) {
  check('e2e run completed without exception', false, e.message);
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (pageErrors.length) console.log('Uncaught page errors:', pageErrors.slice(0, 5));
process.exit(failed.length ? 1 : 0);
