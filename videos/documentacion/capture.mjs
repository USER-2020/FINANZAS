import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { scenes } from './shots.mjs';

function findTarget({ selector, text }) {
    const normalize = value => value.replace(/\s+/g, ' ').trim().toLowerCase();
    return [...document.querySelectorAll(selector)].find(element => {
        const rect = element.getBoundingClientRect();
        return rect.width && rect.height && (!text || normalize(element.textContent).includes(normalize(text)));
    });
}

async function elementOn(page, target) {
    const element = await page.waitForFunction(findTarget, { timeout: 6500 }, target);
    return element.asElement();
}

async function uploadReceipt(page) {
    await page.evaluate(async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 500;
        canvas.height = 350;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, 500, 350);
        ctx.fillStyle = '#182130';
        ctx.font = '24px monospace';
        ['MERCADO DEMO', 'COMPROBANTE DE EJEMPLO', '1 x Mercado   $185.000', 'TOTAL         $185.000'].forEach((line, i) => ctx.fillText(line, 32, 55 + i * 62));
        const image = await new Promise(resolve => canvas.toBlob(resolve));
        const transfer = new DataTransfer();
        transfer.items.add(new File([image], 'factura-demo.png', { type: 'image/png' }));
        const input = document.querySelector('[role="dialog"] input[type="file"]');
        input.files = transfer.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
    });
}

async function actionOn(page, action) {
    if (action.click) {
        const element = await elementOn(page, action.click);
        await element.click();
        await element.dispose();
    } else if (action.fill) {
        const element = await elementOn(page, action.fill);
        await element.click({ clickCount: 3 });
        await page.keyboard.press('Backspace');
        await element.type(action.value);
        await element.dispose();
    } else if (action.wait) {
        await (await elementOn(page, action.wait)).dispose();
    } else if (action.select) {
        const element = await elementOn(page, action.select);
        await element.select(action.value);
        await element.dispose();
    } else if (action.receipt) {
        await uploadReceipt(page);
    } else if (action.accept) {
        page.once('dialog', dialog => dialog.accept());
    } else if (action.play) {
        await page.$eval('main video', async video => {
            video.muted = true;
            await video.play();
        });
    }
}

async function reservePort() {
    const listener = createServer();
    await new Promise((resolve, reject) => {
        listener.once('error', reject);
        listener.listen(0, '127.0.0.1', resolve);
    });
    const { port } = listener.address();
    await new Promise(resolve => listener.close(resolve));
    return port;
}

export async function capture(root, cli, project, chapters) {
    const require = createRequire(join(dirname(cli), '../package.json'));
    const puppeteer = require('puppeteer-core');
    const database = join(project, 'documentation.sqlite');
    const tourSource = readFileSync(join(root, 'resources/js/lib/driverTours.ts'), 'utf8');
    const tourVersion = tourSource.match(/driverTourVersion = '([^']+)'/)[1];
    const port = await reservePort();
    const base = `http://127.0.0.1:${port}`;
    const env = {
        ...process.env, APP_ENV: 'testing', APP_DEBUG: 'false', APP_URL: base, ASSET_URL: base,
        APP_KEY: `base64:${randomBytes(32).toString('base64')}`, DB_URL: '', DB_CONNECTION: 'sqlite',
        DB_DATABASE: database, DOCUMENTATION_DB: database, DOCUMENTATION_TOUR_VERSION: tourVersion,
        APP_CONFIG_CACHE: join(project, 'config.php'), SESSION_DRIVER: 'cookie', SESSION_DOMAIN: '',
        SESSION_SECURE_COOKIE: 'false', MAIL_MAILER: 'array', CACHE_DRIVER: 'array', QUEUE_CONNECTION: 'sync',
    };
    writeFileSync(database, '');
    execFileSync('php', ['videos/documentacion/demo.php'], { cwd: root, env, stdio: 'inherit' });
    const server = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', 'public', 'videos/documentacion/serve-demo.php'], {
        cwd: root, env, stdio: ['ignore', 'ignore', 'ignore'],
    });

    let browser;
    try {
        for (let tries = 0; ; tries++) {
            try {
                const response = await fetch(`${base}/login`);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                break;
            } catch (error) {
                if (tries >= 25) throw error;
                await delay(200);
            }
        }

        browser = await puppeteer.launch({
            executablePath: process.env.DOCUMENTATION_CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'],
        });
        const pages = new Map();
        async function pageFor(profile) {
            if (pages.has(profile)) return pages.get(profile);
            const context = await browser.createBrowserContext();
            const page = await context.newPage();
            page.on('pageerror', error => console.error(error.message));
            page.on('response', response => {
                if (response.status() >= 400) console.error(`HTTP ${response.status()} ${new URL(response.url()).pathname}`);
            });
            await page.setViewport({ width: 1360, height: 920, deviceScaleFactor: 1 });
            await page.setBypassServiceWorker(true);
            await page.setRequestInterception(true);
            page.on('request', request => {
                const url = request.url();
                if (url === `${base}/api/invoices/scan`) {
                    return request.respond({ contentType: 'application/json', body: JSON.stringify({
                        success: true, invoice: {
                            merchant: 'Mercado demo', nit: null, invoice_number: 'DEMO-001', date: new Date().toISOString().slice(0, 10),
                            total: 185000, subtotal: 185000, tax: null, discount: null, confidence: 0.98, raw_text: 'MERCADO DEMO',
                            requires_review: false, items: [{ description: 'Mercado', quantity: 1, unit_price: 185000, total: 185000 }],
                        },
                    }) });
                }
                return url.startsWith(`${base}/`) || /^(data|blob):/.test(url) ? request.continue() : request.abort();
            });
            if (profile !== 'guest') {
                await page.goto(`${base}/login`, { waitUntil: 'networkidle0' });
                const emails = {
                    super: 'superadmin@finanzas.test',
                    onboarding: 'guia@finanzas.test',
                    recurringOnboarding: 'guia-recurrente@finanzas.test',
                };
                await page.type('#email', emails[profile] ?? 'admin@finanzas.test');
                await page.type('#password', 'password');
                await page.click('button[type="submit"]');
                await page.waitForFunction(() => location.pathname === '/dashboard');
            }
            pages.set(profile, page);
            return page;
        }

        for (const [index, { guide, flowIndex }] of chapters.entries()) {
            const scene = scenes[guide.id]?.[flowIndex];
            if (!scene || scene.shots.length !== 2) throw new Error(`Faltan tomas de ${guide.id}/${flowIndex + 1}`);
            console.log(`Capturando ${guide.id}/${flowIndex + 1}`);
            let path = scene.path;
            let page;
            async function open(nextPath) {
                path = nextPath;
                const profile = ['/login', '/forgot-password'].includes(path) ? 'guest' : scene.profile ?? guide.scope ?? 'tenant';
                page = await pageFor(profile);
                const response = await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' });
                if (response && !response.ok) throw new Error(`${path}: HTTP ${response.status()}`);
                try {
                    await page.waitForFunction(() => document.querySelector('#app')?.children.length > 0, { timeout: 7000 });
                } catch (error) {
                    const scripts = await page.$$eval('script[src]', elements => elements.map(element => element.src));
                    throw new Error(`${path} no se montó. Scripts: ${scripts.join(', ')}`, { cause: error });
                }
                await delay(370);
            }
            await open(path);
            for (const [step, entry] of scene.shots.entries()) {
                try {
                    if (entry.path) await open(entry.path);
                    const shot = entry.path ? entry.shots[0] : entry;
                    for (const action of shot.actions) await actionOn(page, action);
                    const element = await elementOn(page, shot.focus);
                    await element.evaluate(node => {
                        document.querySelector('[data-documentation-focus]')?.removeAttribute('data-documentation-focus');
                        node.setAttribute('data-documentation-focus', '');
                        node.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
                    });
                    await page.addStyleTag({ content: '[data-documentation-focus] { outline: 3px solid #76f2cd !important; outline-offset: 4px; }' });
                    await delay(240);
                    await page.screenshot({ path: join(project, `shot-${index}-${step}.jpg`), type: 'jpeg', quality: 88 });
                    await element.dispose();
                } catch (error) {
                    await page.screenshot({ path: join(dirname(project), 'finanzas-documentacion-error.jpg') });
                    throw new Error(`${guide.id}/${flowIndex + 1}, toma ${step + 1}: ${JSON.stringify(entry.focus ?? entry.path)}`, { cause: error });
                }
            }
        }
    } finally {
        await browser?.close();
        server.kill();
    }
}
