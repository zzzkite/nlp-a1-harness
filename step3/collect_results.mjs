import fs from 'node:fs';
import path from 'node:path';
import { root, sha } from './lib/common.mjs';

const trialsDir = path.join(root, 'trials');
const outDir = path.join(root, 'out');
fs.mkdirSync(outDir, { recursive: true });

const rows = [];
const failures = [];
for (const dir of fs.readdirSync(trialsDir)) {
  const summaryPath = path.join(trialsDir, dir, 'summary.json');
  if (!fs.existsSync(summaryPath)) continue;
  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const meta = JSON.parse(fs.readFileSync(path.join(trialsDir, dir, 'meta.json'), 'utf8'));
  const g = summary.finalGates || {};
  const row = {
    prompt: meta.prompt,
    model: meta.provider + '/' + meta.model,
    condition: meta.condition,
    prompt_sha256: meta.prompt_sha256,
    calls: summary.callsUsed,
    selected: summary.selected?.label,
    launch: g.launch ?? null,
    console: g.console ?? null,
    render: g.render ?? null,
    controls: g.controls ?? null,
    compliant: g.compliant ?? null,
    gatesPassed: g.passed ?? null,
    allGates: g.allPass ?? false,
    pageErrors: g.pageErrors ?? null,
    consoleErrors: g.consoleErrors ?? null,
    drawCalls: g.drawCalls ?? null,
    triangles: g.triangles ?? null,
    distinctFrames: g.distinctFrames ?? null,
    cameraMoved: g.cameraMoved ?? null,
    costCNY: summary.totalCost?.estimatedCNY ?? null,
    timeSec: +(summary.elapsedMs / 1000).toFixed(1),
    success: summary.success === true
  };
  rows.push(row);
  if (!row.success) {
    failures.push({
      trial: dir,
      prompt: row.prompt,
      model: row.model,
      condition: row.condition,
      category: row.pageErrors > 0 ? 'runtime error'
        : !row.launch ? 'launch failure'
        : !row.render ? 'no render (drawCalls=0)'
        : !row.controls ? 'controls dead'
        : !row.compliant ? 'source violates constraints'
        : 'other',
      detail: { pageErrorTexts: g.pageErrorTexts, gates: g }
    });
  }
}

rows.sort((a, b) => `${a.prompt}_${a.model}_${a.condition}`.localeCompare(`${b.prompt}_${b.model}_${b.condition}`));

// CSV
const cols = ['prompt', 'model', 'condition', 'calls', 'selected', 'launch', 'console', 'render', 'controls', 'compliant', 'gatesPassed', 'allGates', 'pageErrors', 'consoleErrors', 'drawCalls', 'triangles', 'distinctFrames', 'cameraMoved', 'costCNY', 'timeSec', 'success'];
const csv = [cols.join(','), ...rows.map(r => cols.map(c => {
  const v = r[c];
  return typeof v === 'string' && /[",]/.test(v) ? `"${v.replaceAll('"', '""')}"` : String(v ?? '');
}).join(','))].join('\n');
fs.writeFileSync(path.join(outDir, 'results_table.csv'), csv, 'utf8');

// Markdown
let md = '# A1 Results table (automated gates)\n\n';
md += 'Matched budget: 3 model calls per condition. one-shot = 3 independent samples (temp 0.8), best by gate count; repair = 1 generation (temp 0.8) + 2 diagnostic repairs (temp 0), final version.\n\n';
md += '`success` here means all automated gates G1–G5 pass. Visual criteria H1–H3 are in the blinded rubric pack (`blind_pack/`) and are **not** reflected in this table.\n\n';
md += '| prompt | model | condition | calls | gates | launch | render | controls | drawCalls | distinctFrames | cost(CNY) | time(s) | success |\n';
md += '|---|---|---|---|---|---|---|---|---|---|---|---|---|\n';
for (const r of rows) {
  md += `| ${r.prompt} | ${r.model} | ${r.condition} | ${r.calls} | ${r.gatesPassed}/5 | ${r.launch} | ${r.render} | ${r.controls} | ${r.drawCalls} | ${r.distinctFrames} | ${r.costCNY} | ${r.timeSec} | ${r.success} |\n`;
}
md += '\n## Failure taxonomy\n\n';
if (failures.length === 0) md += 'No failures among completed trials.\n';
else {
  const byCat = {};
  for (const f of failures) (byCat[f.category] ||= []).push(f);
  for (const [cat, items] of Object.entries(byCat)) {
    md += `### ${cat} (${items.length})\n\n`;
    for (const it of items) md += `- ${it.trial} — ${it.prompt}/${it.model}/${it.condition}${it.detail.pageErrorTexts?.length ? `: ${it.detail.pageErrorTexts.join('; ')}` : ''}\n`;
    md += '\n';
  }
}
md += '\n## Prompt integrity\n\n';
for (const p of ['main', 'animal', 'vehicle']) {
  const f = path.join(root, 'prompts', p === 'main' ? 'main.txt' : `variant_${p}.txt`);
  if (fs.existsSync(f)) md += `- ${p}: ${sha(fs.readFileSync(f, 'utf8'))}\n`;
}
fs.writeFileSync(path.join(outDir, 'results_table.md'), md, 'utf8');

fs.writeFileSync(path.join(outDir, 'failures.json'), JSON.stringify(failures, null, 2), 'utf8');
console.log(`[collect] ${rows.length} trials collected -> results_table.csv / results_table.md / failures.json`);
const byModel = {};
for (const r of rows) {
  const k = `${r.model}|${r.condition}`;
  (byModel[k] ||= []).push(r.success);
}
console.log('[collect] success by model/condition:');
for (const [k, v] of Object.entries(byModel)) console.log(`  ${k}: ${v.filter(Boolean).length}/${v.length}`);
