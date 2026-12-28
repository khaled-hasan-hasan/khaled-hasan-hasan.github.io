// Writes the dashboard into one HTML file that opens without the internet: the data, the code, the look and the fonts.
import { engine } from './board.js';

const here = new URL('.', import.meta.url), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let parts;

/** The page's own files, fetched while there is a connection, so saving works without one. */
export const ready = () => (parts ??= (async () => {
  const text = async u => { const r = await fetch(new URL(u, here)); if (!r.ok) throw new Error(u); return r.text(); };
  const data = async u => { const r = await fetch(new URL(u, here)); if (!r.ok) throw new Error(u); return base64(new Uint8Array(await r.arrayBuffer())); };
  const [site, dash, own, words, board, save] = await Promise.all(['../site.css', '../dash/dash.css', 'instant.css', 'words.js', 'board.js', 'save.js'].map(text)), fonts = {};
  await Promise.all([...site.matchAll(/url\((\/assets\/fonts\/[\w-]+\.woff2)\)/g)].map(async ([, u]) => { fonts[u] = await data(u); }));
  return { css: [site, dash, own], fonts, words, board, open: /^export function open[\s\S]*?\n}\n/m.exec(save)[0] };
})().catch(e => { parts = undefined; throw e; }));

function base64(b) { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }

/** Arrays of numbers go into one block of bytes behind a description of everything else. Whole numbers take less room. */
export function pack(value) {
  const blocks = []; let at = 0;
  const thin = a => { if (a instanceof Int32Array) { let lo = 0, hi = 0; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } if (lo >= 0 && hi < 256) return Uint8Array.from(a); if (lo >= 0 && hi < 65536) return Uint16Array.from(a); } return a; };
  const head = JSON.stringify(value, (_, v) => {
    if (!ArrayBuffer.isView(v)) return v;
    const a = thin(v), pad = (8 - (at % 8)) % 8; if (pad) { blocks.push(new Uint8Array(pad)); at += pad; }
    blocks.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); const o = { $: a.constructor.name, at, n: a.length }; at += a.byteLength; return o;
  }), text = new TextEncoder().encode(head), start = Math.ceil((4 + text.length) / 8) * 8, out = new Uint8Array(start + at);
  new DataView(out.buffer).setUint32(0, text.length, true); out.set(text, 4); let to = start; for (const b of blocks) { out.set(b, to); to += b.length; }
  return out;
}
export function open(buffer) {
  const size = new DataView(buffer).getUint32(0, true), start = Math.ceil((4 + size) / 8) * 8, kinds = { Float64Array, Int32Array, Uint16Array, Uint8Array, Int8Array };
  return JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)), (_, v) => (v && v.$ && kinds[v.$] ? new kinds[v.$](buffer, start + v.at, v.n) : v));
}

/** The whole file as text. */
export async function file({ t, p, name }, lang, state, made) {
  const { css, fonts, words, board, open: opener } = await ready(), ar = lang === 'ar', data = { t, p, name }, first = engine(data, lang, { fixed: true });
  const zipped = new Uint8Array(await new Response(new Blob([pack({ ...data, state })]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()), plain = s => s.replace(/^import .*$/gm, '').replace(/^export /gm, '');
  const arabic = ar || /[\u0600-\u06ff]/.test(name + JSON.stringify(t.cols.map(c => [c.name, c.list?.slice(0, 500)]))), look = css.join('\n').replace(/@font-face \{[^}]*url\((\/assets\/fonts\/([\w-]+)\.woff2)\)[^}]*\}/g, (rule, u, f) => ((ar ? /alexandria|plexmono-400/ : arabic ? /archivo|alexandria-ar|plexmono-400/ : /archivo|plexmono-400/).test(f) ? rule.replace(u, `data:font/woff2;base64,${fonts[u]}`) : '')).replace(/url\(\/[^)]*\)/g, 'none');
  return `<!DOCTYPE html>
<html lang="${lang}"${ar ? ' dir="rtl"' : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex">
<title>${esc(name)}</title>
<style>
${look.replace(/<\//g, '<\\/')}
body { background: var(--bg); } .bi-file { max-width: 1900px; margin: 0 auto; padding: 12px; } .bi-file footer { margin: 12px 0 0; padding: 0; border: 0; background: none; font-size: 14px; color: var(--soft); }
</style>
</head>
<body>
<main class="bi-file"><div class="bi" id="bi"><div class="bi-app">${first.html({ ...first.first, ...state })}</div></div>
<footer>${made}</footer></main>
<script type="text/plain" id="data">${base64(zipped)}</script>
<script type="module">
${(plain(words) + plain(board) + plain(opener)).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')}
const zipped = Uint8Array.from(atob(document.getElementById('data').textContent), c => c.charCodeAt(0));
const all = open(await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
board(document.getElementById('bi'), all, ${JSON.stringify(lang)}, { fixed: true, state: all.state });
document.body.dataset.ready = 1;
</script>
</body>
</html>
`;
}
