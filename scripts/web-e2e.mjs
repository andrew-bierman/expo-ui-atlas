import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const distDir = resolve('dist');
const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'application/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.ico', 'image/x-icon'],
  ['.svg', 'image/svg+xml'],
  ['.xml', 'application/xml; charset=utf-8'],
  ['.ttf', 'font/ttf'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);

function startStaticServer() {
  const indexHtml = readFileSync(join(distDir, 'index.html'));
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(
      new URL(req.url ?? '/', 'http://127.0.0.1').pathname,
    );
    const relativePath = pathname.replace(/^\/+/, '');
    const candidate = resolve(distDir, relativePath);
    if (
      candidate.startsWith(distDir) &&
      existsSync(candidate) &&
      statSync(candidate).isFile()
    ) {
      const contentType =
        mimeTypes.get(extname(candidate)) ?? 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(readFileSync(candidate));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(indexHtml);
  });
  return new Promise((resolveServer, rejectServer) => {
    server.once('error', rejectServer);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        rejectServer(new Error('Could not determine static server port'));
        return;
      }
      resolveServer({ server, port: address.port });
    });
  });
}

const { entries, legal } = JSON.parse(
  execFileSync('bun', ['scripts/web-routes.ts'], { encoding: 'utf8' }),
);

const { server, port } = await startStaticServer();
const origin = `http://127.0.0.1:${port}`;
const errors = [];
let currentRoute = '/';
let browser;

try {
  browser = await chromium.launch({
    headless: process.env.E2E_HEADED !== '1',
  });
  const page = await browser.newPage();
  page.on('pageerror', (error) => {
    errors.push(`[${currentRoute}] pageerror: ${error.message}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`[${currentRoute}] console.error: ${msg.text()}`);
    }
  });

  const visit = async (route, check) => {
    currentRoute = route;
    await page.goto(`${origin}${route}`, { waitUntil: 'networkidle' });
    await check();
  };

  const assertAbsent = async (forbiddenTexts) => {
    const bodyText = await page.locator('body').innerText();
    for (const text of forbiddenTexts) {
      if (bodyText.includes(text)) {
        throw new Error(`Unexpected "${text}" on ${currentRoute}`);
      }
    }
  };

  await visit('/', async () => {
    const search = page.getByPlaceholder(/^Search components/);
    await search.fill('zz-no-such-component');
    await page
      .getByText(/No matching components/)
      .first()
      .waitFor();
    await search.fill('');
    await page
      .getByText(new RegExp(`^${entries.length} collections$`))
      .first()
      .waitFor();
  });

  for (const entry of entries) {
    await visit(`/component/${entry.id}`, async () => {
      await page.getByText(entry.name, { exact: false }).first().waitFor();
      await page.locator(`a[href="/playground/${entry.id}"]`).waitFor();
      await page.locator(`a[href="/reference/${entry.id}"]`).waitFor();
      await assertAbsent([
        'This specimen could not render',
        'Component not found',
        'Uncharted territory',
      ]);
    });

    await visit(`/playground/${entry.id}`, async () => {
      await page.getByText('Live controls').first().waitFor();
      await page.locator(`a[href="/component/${entry.id}"]`).waitFor();
      await assertAbsent([
        'This specimen could not render',
        'Unavailable on this platform',
        'Uncharted territory',
      ]);
    });

    await visit(`/reference/${entry.id}`, async () => {
      await page
        .getByText(/Official Expo documentation/)
        .first()
        .waitFor();
      await page.locator(`a[href="/component/${entry.id}"]`).waitFor();
      await assertAbsent(['Component not found', 'Uncharted territory']);
    });
  }

  await visit('/guide', async () => {
    await page.getByText('Expo UI Atlas').first().waitFor();
    await page.getByText('Privacy policy').first().waitFor();
    await assertAbsent(['Uncharted territory']);
  });

  for (const doc of legal) {
    await visit(`/legal/${doc}`, async () => {
      await page.locator('a[href="/"]').waitFor();
      await assertAbsent(['Document not found', 'Uncharted territory']);
    });
  }

  const firstEntry = entries[0];
  await visit(`/playground/${firstEntry.id}`, async () => {
    await page.locator(`a[href="/component/${firstEntry.id}"]`).click();
    await page.waitForURL(`${origin}/component/${firstEntry.id}`);
    await page.locator(`a[href="/playground/${firstEntry.id}"]`).waitFor();
  });

  await visit(`/reference/${firstEntry.id}`, async () => {
    await page.locator(`a[href="/component/${firstEntry.id}"]`).click();
    await page.waitForURL(`${origin}/component/${firstEntry.id}`);
    await page.locator(`a[href="/reference/${firstEntry.id}"]`).waitFor();
  });

  if (errors.length > 0) {
    throw new Error(`Browser errors detected:\n${errors.join('\n')}`);
  }

  console.log(
    `Web E2E crawl passed: ${entries.length} entries (component, playground, reference), /guide, ${legal.length} legal routes, 0 console/page errors.`,
  );
} finally {
  server.close();
  await browser?.close();
}
