import { chromium } from '../../a1-mini-demo/node_modules/playwright/index.mjs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));
const browsersDir = path.resolve(root, '../../a1-mini-demo/.playwright-browsers');
process.env.PLAYWRIGHT_BROWSERS_PATH ||= browsersDir;

const jobs = [
  {
    html: 'figures.html',
    figures: {
      fig_pipeline: 'methodology_pipeline.png',
      fig_layers: 'methodology_two_layers.png',
      fig_budget: 'methodology_budget_table.png',
      fig_conflation: 'motivation_conflation.png',
      fig_layer_table: 'motivation_layer_table.png',
    },
  },
  {
    html: 'results.html',
    figures: {
      fig_gates: 'gates_vs_success.png',
      fig_model: 'h2_by_model.png',
      fig_arms: 'h1_h2_across_arms.png',
    },
  },
];

const executablePath = path.join(browsersDir, 'chromium_headless_shell-1255', 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
const browser = await chromium.launch({ headless: true, executablePath });
const page = await browser.newPage({ deviceScaleFactor: 2 });

for (const job of jobs) {
  await page.goto(pathToFileURL(path.join(root, job.html)).href);
  await page.waitForLoadState('load');
  for (const [id, name] of Object.entries(job.figures)) {
    await page.locator('#' + id).screenshot({ path: path.join(root, name) });
    console.log('wrote', name);
  }
}
await browser.close();
