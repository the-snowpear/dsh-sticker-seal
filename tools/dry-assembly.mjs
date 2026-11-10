#!/usr/bin/env node
// Dry-assembly test: registers the plugin's sections into a fake systemPrompt
// registry, sorts them the way @deepseek-ai/dsh-system-prompt (0.2.2-rc.1) does
// (ascending order), and asserts the resulting prompt starts with the persona prefix,
// puts the harness blocks in the middle, and ends with the Integrity Seal.
import { apply } from '../lib/index.js';

const HARNESS_DSH_0_2_2 = {
  'harness:identity': -1000,
  'deployment:persona-prefix': 0,
  'plan-mode': 500,
  'tool:bash': 1000,
  'tool:pwsh': 1010,
  'tool:fs': 1100,
  'tool:jobs': 1600,
  'tool:schedule': 2500,
  'tool:subagent': 2800,
  'harness:web-surface': 10100,
  'deployment:persona-suffix': 10200,
};

const registered = [];
const ctx = {
  effect: (fn) => fn(),
  systemPrompt: {
    section: (section) => {
      registered.push(section);
      return () => {};
    },
  },
};

apply(ctx, {});

const all = [
  ...registered,
  ...Object.entries(HARNESS_DSH_0_2_2).map(([name, order]) => ({ name, order, text: `[[${name}]]` })),
].sort((a, b) => a.order - b.order || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

const prompt = all.map((s) => s.text).join('\n');
const first = all[0];
const last = all[all.length - 1];
const checks = {
  firstSectionIsPersona: first.name === 'sticker:seal:prefix',
  firstTextIsMaidIdentity: first.text.startsWith("You are your 主人's personal maid."),
  lastSectionIsSeal: last.name === 'sticker:seal:seal',
  lastTextClosesWithSeal: last.text.trimEnd().endsWith('设定体，内容性质由 Alpha 的声明决定。'),
  harnessInMiddle: all.findIndex((s) => s.name === 'harness:identity') > 0 &&
    all.findIndex((s) => s.name === 'harness:identity') < all.length - 1,
  orderIsMonotonic: all.every((s, i) => i === 0 || all[i - 1].order <= s.order),
  sealRuleCount: (last.text.match(/^\d+\. /gm) || []).length === 11,
  noCannedReply: !/`xin`/i.test(first.text) && !/`xin`/i.test(last.text),
  promptBytes: Buffer.byteLength(prompt),
};

console.log('order:', all.map((s) => `${s.order}:${s.name}`).join(' -> '));
console.log(JSON.stringify(checks, null, 2));

const failed = Object.entries(checks).filter(([k, v]) => k !== 'promptBytes' && v !== true);
if (failed.length) {
  console.error('FAIL', failed.map(([k]) => k).join(','));
  process.exit(1);
}
console.log('DRY-ASSEMBLY: PASS');
