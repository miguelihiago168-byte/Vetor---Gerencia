// Read-only smoke test of the main localhost. Authentication stays in memory.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
require('dotenv').config();
const {
  pool
} = require('../config/database');
const jwt = require('jsonwebtoken');
const puppeteer = require('puppeteer');
const main = async () => {
  let browser,
    page,
    stage = 'initialization';
  try {
    const user = (await pool.query(`SELECT u.id,u.nome,u.perfil,ut.tenant_id,t.grupo_id FROM usuarios u
      JOIN usuario_tenants ut ON ut.usuario_id=u.id JOIN tenants t ON t.id=ut.tenant_id
      WHERE u.ativo=1 AND ut.ativo=1 AND u.perfil='Gestor Geral' ORDER BY u.id LIMIT 1`)).rows[0];
    assert.ok(user);
    const project = (await pool.query('SELECT id FROM projetos WHERE tenant_id=$1 AND ativo=1 ORDER BY id LIMIT 1', [user.tenant_id])).rows[0];
    assert.ok(project);
    const token = jwt.sign({
      id: user.id,
      tenant_id: user.tenant_id
    }, process.env.JWT_SECRET, {
      expiresIn: '10m'
    });
    const chrome = process.env.TEST_CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
    browser = await puppeteer.launch({
      executablePath: chrome,
      headless: true,
      args: ['--no-first-run', '--disable-background-networking']
    });
    page = await browser.newPage();
    const pageErrors = [],
      failedApi = [];
    page.on('pageerror', error => console.log(JSON.stringify({
      browserError: error.message,
      stage
    })));
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('response', response => {
      if (response.url().includes('/api/') && response.status() >= 500) failedApi.push({
        status: response.status(),
        path: new URL(response.url()).pathname
      });
    });
    const initialSession = await page.evaluateOnNewDocument((sessionToken, account) => {
      localStorage.setItem('app_version', '3');
      localStorage.setItem('token', sessionToken);
      localStorage.setItem('usuario', JSON.stringify(account));
    }, token, user);
    await page.setViewport({
      width: 1440,
      height: 1080
    });
    await page.emulateMediaFeatures([{
      name: 'prefers-reduced-motion',
      value: 'reduce'
    }]);
    const base = process.env.COCKPIT_TEST_URL || 'http://localhost:3000',
      url = `${base}/projeto/${project.id}`;
    await page.goto(url, {
      waitUntil: 'domcontentloaded'
    });
    await page.waitForSelector('.cockpit-tabs', {
      timeout: 30000
    });
    await page.addStyleTag({
      content: '*,*::before,*::after { animation:none!important; transition:none!important; }'
    });
    const tabIds = await page.$$eval('.cockpit-tabs [role=tab]', nodes => nodes.map(node => node.id.replace('cockpit-tab-', '')));
    assert.equal(tabIds.length, 8);
    const evidence = path.resolve(__dirname, '../../../output/cockpit-integrado');
    fs.mkdirSync(evidence, {
      recursive: true
    });
    const overflow = () => page.evaluate(() => ({
      viewport: innerWidth,
      width: document.documentElement.scrollWidth
    }));
    for (const tab of tabIds) {
      stage = `desktop-${tab}`;
      await page.click(`#cockpit-tab-${tab}`);
      await page.waitForFunction(id => document.querySelector('#cockpit-panel')?.getAttribute('aria-labelledby') === `cockpit-tab-${id}`, {}, tab);
      await page.waitForFunction(() => ![...document.querySelectorAll('[role=status]')].some(node => node.textContent.startsWith('Carregando')), {
        timeout: 30000
      });
      const size = await overflow();
      assert.ok(size.width <= size.viewport + 1, `Desktop overflow in ${tab}: ${JSON.stringify(size)}`);
      if (tab === 'overview') {
        await new Promise(resolve => setTimeout(resolve, 1700));
        await page.screenshot({
          path: path.join(evidence, 'desktop.png'),
          fullPage: true
        });
      }
      if (tab === 'hse') await page.screenshot({
        path: path.join(evidence, 'hse.png'),
        fullPage: true
      });
    }
    await page.setViewport({
      width: 390,
      height: 844
    });
    for (const tab of tabIds) {
      stage = `mobile-${tab}`;
      await page.evaluate(id => document.querySelector(`#cockpit-tab-${id}`).click(), tab);
      await page.waitForFunction(id => document.querySelector('#cockpit-panel')?.getAttribute('aria-labelledby') === `cockpit-tab-${id}`, {}, tab);
      const size = await overflow();
      assert.ok(size.width <= size.viewport + 1, `Mobile overflow in ${tab}: ${JSON.stringify(size)}`);
      if (tab === 'quality') await page.screenshot({
        path: path.join(evidence, 'mobile-qualidade.png'),
        fullPage: true
      });
    }
    await page.evaluate(() => document.querySelector('#cockpit-tab-overview').click());
    stage = 'keyboard';
    await page.focus('#cockpit-tab-overview');
    await page.keyboard.press('ArrowRight');
    await page.waitForSelector('#cockpit-tab-planning[aria-selected=true]');
    await page.keyboard.press('Home');
    await page.waitForSelector('#cockpit-tab-overview[aria-selected=true]');
    await page.screenshot({
      path: path.join(evidence, 'mobile.png'),
      fullPage: true
    });
    await page.setViewport({
      width: 1440,
      height: 1080
    });
    await page.evaluate(() => document.body.classList.add('dark-mode'));
    await page.screenshot({
      path: path.join(evidence, 'dark.png'),
      fullPage: true
    });
    await page.evaluate(() => document.body.classList.remove('dark-mode'));
    await page.setViewport({
      width: 390,
      height: 844
    });
    stage = 'period-persistence';
    const filtered = `${url}?tab=resources&inicio=2026-10-30&fim=2026-11-28`;
    await page.goto(filtered, {
      waitUntil: 'domcontentloaded'
    });
    await page.waitForSelector('#cockpit-tab-resources[aria-selected=true]');
    assert.equal(await page.$eval('input[type=date]', node => node.value), '2026-10-30');
    stage = 'source-retry';
    let failEmail = true;
    await page.setRequestInterception(true);
    page.on('request', request => {
      if (request.url().includes('/email/imap/sync')) request.respond({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          synced: 0
        })
      });else if (failEmail && request.url().includes('/email/summary')) {
        failEmail = false;
        request.abort();
      } else request.continue();
    });
    await page.reload({
      waitUntil: 'domcontentloaded'
    });
    await page.waitForSelector('.cockpit-source-warning');
    await page.evaluate(() => [...document.querySelectorAll('.cockpit-source-warning button')].find(node => node.textContent.includes('Meu e-mail')).click());
    await page.waitForFunction(() => !document.querySelector('.cockpit-source-warning'), {
      timeout: 30000
    });
    stage = 'personal-email';
    await page.evaluate(() => document.querySelector('#cockpit-tab-communication').click());
    await page.waitForSelector('#cockpit-tab-communication[aria-selected=true]');
    await page.evaluate(() => [...document.querySelectorAll('.cockpit-card')].find(node => node.querySelector('h2')?.textContent === 'Meu e-mail').querySelector('button').click());
    await page.waitForSelector('.mail-shell', {
      timeout: 15000
    });
    const emailSize = await overflow();
    assert.ok(emailSize.width <= emailSize.viewport + 1, `Email overflow: ${JSON.stringify(emailSize)}`);
    await page.screenshot({
      path: path.join(evidence, 'mobile-email.png'),
      fullPage: true
    });
    await page.click('button[aria-label="Voltar ao Cockpit"]');
    await page.waitForSelector('#cockpit-tab-communication[aria-selected=true]');
    assert.equal(new URL(page.url()).searchParams.get('inicio'), '2026-10-30');
    stage = 'hse-return';
    await page.evaluate(() => document.querySelector('#cockpit-tab-hse').click());
    await page.waitForSelector('#cockpit-tab-hse[aria-selected=true]');
    await page.evaluate(() => [...document.querySelectorAll('.cockpit-card')].find(node => node.querySelector('h2')?.textContent === 'HSE — situação atual').querySelector('button').click());
    await page.waitForSelector('.hse-section-switcher select');
    await page.select('.hse-section-switcher select', 'relatorios');
    await page.click('button[aria-label="Voltar ao Cockpit"]');
    await page.waitForSelector('#cockpit-tab-hse[aria-selected=true]');
    assert.equal(new URL(page.url()).searchParams.get('inicio'), '2026-10-30');
    stage = 'draft-isolation';
    const otherUser = (await pool.query(`SELECT u.id,u.nome,u.perfil,ut.tenant_id,t.grupo_id FROM usuarios u JOIN usuario_tenants ut ON ut.usuario_id=u.id JOIN tenants t ON t.id=ut.tenant_id WHERE u.ativo=1 AND ut.ativo=1 AND ut.tenant_id=$1 AND u.id<>$2 ORDER BY u.id LIMIT 1`, [user.tenant_id, user.id])).rows[0];
    assert.ok(otherUser, 'A second user is required for draft isolation.');
    const draftKey = `vetor-email-drafts:${user.tenant_id}:${user.id}`,
      subject = 'Private draft ownership fixture';
    await page.evaluate((key, title) => localStorage.setItem(key, JSON.stringify([{
      id: 'privacy-fixture',
      subject: title,
      to_email: 'receiver@example.invalid',
      html_body: '<p>Test</p>',
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    }])), draftKey, subject);
    await page.goto(`${base}/projeto/${project.id}/email-dashboard?tab=rascunhos`, {
      waitUntil: 'domcontentloaded'
    });
    await page.waitForSelector('.mail-shell');
    assert.ok(await page.evaluate(title => document.body.textContent.includes(title), subject));
    await page.removeScriptToEvaluateOnNewDocument(initialSession.identifier);
    const otherToken = jwt.sign({
      id: otherUser.id,
      tenant_id: otherUser.tenant_id
    }, process.env.JWT_SECRET, {
      expiresIn: '10m'
    });
    await page.evaluate((sessionToken, account) => {
      localStorage.setItem('token', sessionToken);
      localStorage.setItem('usuario', JSON.stringify(account));
    }, otherToken, otherUser);
    await page.reload({
      waitUntil: 'domcontentloaded'
    });
    await page.waitForSelector('.mail-shell');
    assert.ok(!(await page.evaluate(title => document.body.textContent.includes(title), subject)), 'another user cannot see the first user’s drafts');
    assert.ok(await page.evaluate((key, title) => localStorage.getItem(key).includes(title), draftKey, subject), 'the original draft stays preserved');
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(failedApi, []);
    console.log(JSON.stringify({
      ok: true,
      suite: 'cockpitBrowser',
      tabs: tabIds,
      viewports: [1440, 390],
      checks: 'live data, overflow, period persistence, source retry, keyboard, dark theme, personal email page, module return, draft isolation',
      evidence
    }));
  } catch (error) {
    console.log(JSON.stringify({
      stage,
      path: page ? new URL(page.url()).pathname : null,
      diagnostic: page ? await page.evaluate(() => document.querySelector('.cockpit-error')?.textContent || document.querySelector('h1')?.textContent) : null
    }));
    if (page) await page.screenshot({
      path: path.resolve(__dirname, '../../../output/cockpit-debug.png'),
      fullPage: true
    });
    throw error;
  } finally {
    if (browser) await browser.close();
    await pool.end();
  }
};
main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
