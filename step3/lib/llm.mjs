import fs from 'node:fs';
import path from 'node:path';

// Price table (CNY per 1M tokens) — public snapshot 2026-11, for reporting only.
// Marked as estimate; actual billing comes from provider invoices.
const PRICE = {
  deepseek: { in: 2, out: 8, note: 'deepseek beta, peak rate estimate' },
  glm: { in: 0, out: 0, note: 'glm-4.7-flash free tier' },
  qwen: { in: 0.4, out: 1.6, note: 'qwen3-coder-flash estimate' }
};

export function estimateCost(provider, usage) {
  const p = PRICE[provider] || { in: 0, out: 0 };
  const inp = usage?.prompt_tokens || 0;
  const out = usage?.completion_tokens || 0;
  return {
    inputTokens: inp,
    outputTokens: out,
    estimatedCNY: +(inp / 1e6 * p.in + out / 1e6 * p.out).toFixed(6),
    priceNote: p.note
  };
}

export async function complete(cfg, messages, temperature = 0, maxTokens = 8192) {
  const started = Date.now();
  const resp = await fetch(`${cfg.base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify({ model: cfg.model, temperature, max_tokens: maxTokens, messages })
  });
  const text = await resp.text();
  if (!resp.ok) {
    const err = new Error(`API ${resp.status}: ${text.slice(0, 400)}`);
    err.status = resp.status;
    err.body = text.slice(0, 500);
    throw err;
  }
  const data = JSON.parse(text);
  return {
    content: data.choices?.[0]?.message?.content || '',
    finish: data.choices?.[0]?.finish_reason || null,
    usage: data.usage || {},
    elapsedMs: Date.now() - started
  };
}

// DeepSeek beta caps output; prefix-continue until </html> or budget.
export async function completeHtml(cfg, messages, { temperature = 0, maxContinuations = 6 } = {}) {
  const t0 = Date.now();
  let r = await complete(cfg, messages, temperature);
  let content = r.content;
  let usage = { ...r.usage };
  let finish = r.finish;
  let continuations = 0;
  while ((finish === 'length' || !/<\/html>/i.test(content)) && continuations < maxContinuations && cfg.base.includes('deepseek.com')) {
    continuations++;
    const next = await complete(cfg, [...messages, { role: 'assistant', content, prefix: true }], temperature);
    content += next.content;
    finish = next.finish;
    for (const k of Object.keys(next.usage || {})) {
      if (typeof next.usage[k] === 'number') usage[k] = (typeof usage[k] === 'number' ? usage[k] : 0) + next.usage[k];
    }
  }
  return { content, finish, usage, continuations, elapsedMs: Date.now() - t0 };
}

export function feedbackMessages(systemPrompt, brokenHtml, report, mode) {
  const errs = [...(report.pageErrors || []), ...(report.consoleErrors || [])];
  const parts = [
    'You are fixing a broken single-file three.js HTML scene.',
    'TASK (must still be satisfied exactly):', systemPrompt,
    '',
    'Browser errors:',
    errs.length ? errs.map(e => `- ${e}`).join('\n') : '- (none)'
  ];
  if (mode === 'diag') {
    parts.push('Rendered diagnostics measured by the harness in an isolated browser:');
    parts.push(JSON.stringify({
      gates: report.gates,
      webglDrawCalls: report.diagnostics?.webglDrawCalls,
      webglTriangles: report.diagnostics?.webglTriangles,
      animationFrames: report.diagnostics?.animationFrames,
      distinctFrames: report.diagnostics?.distinctFrames,
      adjacentFrameDiffRatios: report.diagnostics?.adjacentFrameDiffRatios,
      cameraDragDiffRatio: report.diagnostics?.cameraDragDiffRatio,
      sourceViolations: report.diagnostics?.sourceViolations
    }, null, 2));
  }
  parts.push('', 'Broken HTML (current version):', brokenHtml, '',
    'Return ONE complete, runnable HTML file that fixes the problems and satisfies the task.',
    'Keep all geometry procedural. No SVG, no 2D canvas, no external models.',
    'Return only the HTML inside a single ```html code block.');
  return [{ role: 'user', content: parts.join('\n') }];
}
