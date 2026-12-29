import { readFile, stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';

const distDir = path.resolve('dist');
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

async function resolveAssetPath(requestUrl) {
  const pathname = new URL(requestUrl ?? '/', 'http://127.0.0.1').pathname;
  const relativePath = decodeURIComponent(pathname).replace(/^\/+/, '');
  const candidate = path.resolve(distDir, relativePath || 'index.html');
  if (candidate !== distDir && !candidate.startsWith(`${distDir}${path.sep}`)) {
    return path.join(distDir, 'index.html');
  }
  try {
    const info = await stat(candidate);
    if (info.isFile()) return candidate;
  } catch {
    // Fall back to SPA entry point for client-side routes.
  }
  return path.join(distDir, 'index.html');
}

const server = http.createServer(async (req, res) => {
  try {
    const filePath = await resolveAssetPath(req.url);
    const body = await readFile(filePath);
    const ext = path.extname(filePath);
    res.writeHead(200, {
      'Content-Type': mimeTypes[ext] ?? 'application/octet-stream',
    });
    res.end(body);
  } catch (error) {
    res.writeHead(500);
    res.end(String(error));
  }
});

let browser;
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Could not start web export server');
  }
  const baseUrl = `http://127.0.0.1:${address.port}`;

  browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (error) => {
    pageErrors.push(error.message || String(error));
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });

  // 1. Home search empty state and clearing search.
  await page.goto(baseUrl);
  const search = page.getByPlaceholder(/^Search components/);
  await search.fill('zz-no-such-component');
  await page
    .getByText(/No matching components/)
    .first()
    .waitFor();
  await search.fill('');
  await page
    .getByText(/^13 collections$/)
    .first()
    .waitFor();

  // 2. Navigate to universal Button detail and verify summary + examples.
  await page
    .getByText(/^Button$/)
    .first()
    .click();
  await page
    .getByText(
      /Filled, outlined, text, and disabled actions with live feedback/,
    )
    .first()
    .waitFor();
  await page.getByText(/^1\. /).first().waitFor();

  // 3. Open Customize and Docs routes and verify content renders.
  await page
    .getByText(/^Customize$/)
    .first()
    .click();
  await page.getByText('Live controls').first().waitFor();

  await page.goto(`${baseUrl}/reference/universal-button`);
  await page
    .getByText(/Official Expo documentation · SDK/)
    .first()
    .waitFor();
  await page.getByText('Open official page ↗').first().waitFor();

  // 4. Native-only route on web shows not-found notice.
  await page.goto(`${baseUrl}/component/swiftui-text`);
  await page.getByText('Component not found').first().waitFor();
  await page
    .getByText('Return to the catalog to keep exploring.')
    .first()
    .waitFor();

  // 5. Guide and Legal routes render expected headings/text.
  await page.goto(`${baseUrl}/guide`);
  await page
    .getByText(
      'Explore native components, ready-made variants, and optional customization.',
    )
    .first()
    .waitFor();
  await page.getByText('Try, customize, compare.').first().waitFor();

  await page.goto(`${baseUrl}/legal/privacy`);
  await page.getByText('Expo UI Atlas privacy policy').first().waitFor();

  await page.goto(`${baseUrl}/legal/notices`);
  await page.getByText('Open-source notices').first().waitFor();
  await page.getByText('Export dependency notices').first().waitFor();

  // 6. Missing route shows not-found notice.
  await page.goto(`${baseUrl}/does-not-exist`);
  await page.getByText('Uncharted territory').first().waitFor();
  await page.getByText('This page does not exist.').first().waitFor();

  // 7. Assert zero uncaught pageerror or console errors.
  if (pageErrors.length > 0) {
    throw new Error(`Uncaught pageerror(s): ${pageErrors.join(' | ')}`);
  }
  if (consoleErrors.length > 0) {
    throw new Error(`Console error(s): ${consoleErrors.join(' | ')}`);
  }

  console.log(
    'Web E2E passed: search, detail, playground, docs, guide, legal, and not-found routes',
  );
} finally {
  await browser?.close();
  server.close();
}
