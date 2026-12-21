// Build a local, no-server test page that exercises the compiled HTML at several widths.
import {readFileSync,writeFileSync} from 'node:fs';
const source = readFileSync(new URL('../RosterLint.html',import.meta.url),'utf8');
const widths = [320,390,760,761,1280];
const testScript = `
const check = (ok, message) => { if (!ok) throw Error(message); };
const fits = () => {
  check(document.documentElement.scrollWidth <= innerWidth, 'Page exceeds viewport');
  for (const item of document.querySelectorAll('button, td, label')) {
    if (!item.offsetWidth) continue;
    check(item.scrollWidth <= item.clientWidth + 1, 'Clipped ' + item.tagName + ' ' + item.textContent.slice(0,32));
  }
};
let retries = 0;
function measure() {
if (!innerWidth || !document.body.offsetWidth) {
  if (++retries < 15) setTimeout(measure, 80);
  return;
}
try {
  fits();
  el('demo').click();
  check(el('body').rows.length === 12, 'Sample import');
  check((getComputedStyle(el('body').rows[0]).display === 'grid') === (innerWidth <= 760), 'Breakpoint');
  fits();
  el('counts').querySelector('[value="Blocked"]').click();
  check(el('body').rows.length === 4, 'Blocked filter');
  el('search').value = 'luma';
  el('search').dispatchEvent(new Event('input'));
  check(el('body').rows.length === 3, 'Search result');
  fits();
  el('clear').click();
  check(el('results').hidden && !el('body').rows.length, 'Clear');
  el('demo').click();
  parent.postMessage({width:innerWidth,result:'PASS'},'*');
} catch (e) {
  parent.postMessage({width:innerWidth,result:'FAIL · ' + e.message},'*');
}
}
setTimeout(measure, 80);
`;
const fixture = source.replace('</script>', () => '\n' + testScript + '\n</script>');
const encoded = JSON.stringify(fixture).replaceAll('<','\\u003c');
const page = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RosterLint layout check</title>
<style>
body{max-width:1300px;margin:20px auto;padding:12px;background:#f6f8f7;color:#113535;font:16px/1.5 system-ui}
summary{cursor:pointer;padding:12px;font-weight:bold}details{background:white;margin:10px 0;border-radius:10px}
div{overflow:auto}iframe{display:block;border:0;height:950px}p{max-width:680px}
</style>
<h1>RosterLint layout check</h1>
<p>This local check uses fictional data. Each size tests page width, text clipping, result layout, filters and reset. Expand a row to inspect the sample. A pending check is inconclusive.</p>
<main></main>
<script>
const tests = new Map();
window.addEventListener('message', e => {
  const test = tests.get(e.source);
  if (!test || typeof e.data?.result !== 'string') return;
  test.label.textContent = test.width + ' px · ' + (test.width === e.data.width ? e.data.result : 'Check actual width ' + e.data.width);
});
for (const width of ${JSON.stringify(widths)}) {
  const panel = document.createElement('details');
  const label = document.createElement('summary');
  label.textContent = width + ' px · Pending';
  const area = document.createElement('div');
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox','allow-scripts');
  frame.width = width;
  frame.title = width + ' pixel test';
  panel.open = true;
  area.append(frame);
  panel.append(label, area);
  document.querySelector('main').append(panel);
  tests.set(frame.contentWindow,{width,label});
  frame.srcdoc = ${encoded};
}
</script></html>`;
writeFileSync(new URL('../layout-check.html',import.meta.url),page);
