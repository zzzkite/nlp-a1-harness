import { chromium } from '../../a1-mini-demo/node_modules/playwright/index.mjs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));
const browsersDir = path.resolve(root, '../../a1-mini-demo/.playwright-browsers');
const executablePath = path.join(browsersDir, 'chromium_headless_shell-1255', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');

const ids = ['fig_gates', 'fig_model', 'fig_arms'];
const names = {
  fig_gates: 'gates_vs_success.png',
  fig_model: 'h2_by_model.png',
  fig_arms: 'h1_h2_across_arms.png',
};

const browser = await chromium.launch({ headless: true, executablePath });
const page = await browser.newPage({ deviceScaleFactor: 2 });
await page.goto(pathToFileURL(path.join(root, 'results.html')).href);
await page.waitForLoadState('load');

for (const id of ids) {
  const el = page.locator('#' + id);
  await el.screenshot({ path: path.join(root, names[id]) });
  console.log('wrote', names[id]);
}
await browser.close();
