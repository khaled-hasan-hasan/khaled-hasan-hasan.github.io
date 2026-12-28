// Reads and tidies the files away from the page, so the page never freezes. It makes no requests.
import { read, csv } from './read.js';
import { shape } from './shape.js';
import { plan } from './plan.js';

const SAID = ['old', 'locked', 'web', 'pdf', 'binary', 'unknown', 'damaged', 'empty', 'unsaved'], FULL = /memory|allocation|string length|array length|array buffer/i;
let sheets = [], file = '';

onmessage = async ({ data: m }) => {
  try {
    if (m.files) {
      const all = [];
      for (const f of m.files) {
        const list = await read(f.name, await f.arrayBuffer()), base = f.name.replace(/\.[^.]*$/, '');
        for (const s of list) all.push(m.files.length > 1 ? { ...s, name: list.length > 1 ? `${base}, ${s.name}` : base } : s);
      }
      [sheets, file] = [all, m.name];
    } else if (m.text !== undefined) [sheets, file] = [[{ ...csv(m.text), name: m.name }], ''];
    postMessage({ id: m.id, step: 1 });
    const t = shape(sheets, { pick: m.pick, file, monthFirst: m.monthFirst }), p = plan(t, m.want);
    const bytes = [t.line, t.leaf, p.clock, ...t.cols.flatMap(c => [c.data, c.codes, c.asCodes])].filter(a => a?.buffer).map(a => a.buffer);
    postMessage({ id: m.id, t, p }, [...new Set(bytes)]);
  } catch (e) { postMessage({ id: m.id, error: SAID.includes(e.message) ? e.message : FULL.test(e?.message) ? 'big' : 'damaged', detail: String(e?.stack ?? e) }); }
};
