import { chromium } from '../../a1-mini-demo/node_modules/playwright/index.mjs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));
const browsersDir = path.resolve(root, '../../a1-mini-demo/.playwright-browsers');
process.env.PLAYWRIGHT_BROWSERS_PATH ||= browsersDir;

const ids = ['fig_pipeline', 'fig_layers', 'fig_budget', 'fig_conflation', 'fig_layer_table'];
const names = {
  fig_pipeline: 'methodology_pipeline.png',
  fig_layers: 'methodology_two_layers.png',
  fig_budget: 'methodology_budget_table.png',
  fig_conflation: 'motivation_conflation.png',
  fig_layer_table: 'motivation_layer_table.png',
};

const executablePath = path.join(browsersDir, 'chromium_headless_shell-1255', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
const browser = await chromium.launch({ headless: true, executablePath });
const page = await browser.newPage({ deviceScaleFactor: 2 });
await page.goto(pathToFileURL(path.join(root, 'figures.html')).href);
await page.waitForLoadState('load');

for (const id of ids) {
  const el = page.locator('#' + id);
  await el.screenshot({ path: path.join(root, names[id]) });
  console.log('wrote', names[id]);
}
await browser.close();
