import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright';

const server = spawn('python3', [
  '-u',
  '-m',
  'http.server',
  '0',
  '--directory',
  'dist',
  '--bind',
  '127.0.0.1',
]);
let browser;
try {
  const [line] = await once(server.stdout, 'data');
  const port = /port (\d+)/.exec(String(line))?.[1];
  if (!port) throw new Error('Could not start web export');
  browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:' + port);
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
  console.log('Web catalog search and recovery passed');
} finally {
  server.kill();
  await browser?.close();
}
