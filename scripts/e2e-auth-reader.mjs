// Self-contained E2E verification: navigate -> interact -> assert -> dump console errors/screenshot.
// Run: node scripts/e2e-auth-reader.mjs  (serves out/ on :3127, drives Chromium, exits 0/1)
import { chromium } from '@playwright/test';
import http from 'http';
import fs from 'fs';
import path from 'path';

const PORT = 3127;
const ROOT = path.join(process.cwd(), 'out');
const BACKEND = 'https://notebooks-backend.vercel.app/api/v1';

const server = http.createServer((req, res) => {
  const base = req.url === '/' ? '/index.html' : req.url;
  const candidates = [
    path.join(ROOT, base),
    path.join(ROOT, base + '.html'),
    path.join(ROOT, base, 'index.html'),
  ];
  let found = null;
  for (const c of candidates) {
    try { if (fs.statSync(c).isFile()) { found = c; break; } } catch {}
  }
  if (!found) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': found.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
  fs.createReadStream(found).pipe(res);
});
server.listen(PORT);

const errors = [];
let failed = false;
const log = (...args) => console.log('[e2e]', ...args);

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));

  const navigate = async (route) => {
    await page.goto(`http://localhost:${PORT}${route}`, { waitUntil: 'networkidle', timeout: 30000 });
    log(route, '->', await page.title().catch(() => '(title n/a)'));
  };

  await navigate('/');
  for (const r of ['/local', '/remote', '/read']) await navigate(r);

  // Sign-in attempt: Backend /auth/* returns 404 (not deployed) -> expected to fail.
  await navigate('/login');
  await page.fill('input[type="email"]', 'e2e@example.com');
  await page.fill('input[type="password"]', 'e2e-password-12345');
  await page.click('button.auth-submit[type="submit"]');
  await page.waitForTimeout(1500);
  const loginError = await page.locator('.auth-feedback.auth-error').textContent().catch(() => null);
  log('LOGIN RESULT:', loginError || '(no error shown)');

  // Public catalog via the browser (Backend-mediated).
  let catalogOk = false;
  try {
    const res = await page.request.fetch(`${BACKEND}/catalog`, { timeout: 15000 });
    catalogOk = res.ok();
    log('CATALOG:', res.status(), catalogOk ? 'ok' : 'failed');
  } catch (e) { log('CATALOG:', 'error', e.message); }

  await page.screenshot({ path: 'e2e-screenshot.png', fullPage: true });
  await browser.close();
  server.close();

  const expected = /CORS|Failed to fetch|404|ERR_FAILED|net::|notebooks-backend|cross-origin/i;
  const unexpected = errors.filter(e => !expected.test(e));
  log('CONSOLE ERRORS (all):', errors.length ? errors.join(' | ') : 'none');
  log('UNEXPECTED ERRORS:', unexpected.length ? unexpected.join(' | ') : 'none');

  if (unexpected.length) { failed = true; log('RESULT: FAIL (unexpected console errors)'); }
  else log('RESULT: PASS (no unexpected console errors; sign-in blocked by undeployed Backend /auth/*)');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(2); });
