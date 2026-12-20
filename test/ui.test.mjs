// Exercise the standalone script with in-memory controls. No browser or network needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync('RosterLint.html','utf8');
function setup() {
  let output;
  class Control {
    children = [];
    files = [];
    value = '';
    textContent = '';
    append(x) { this.children.push(x); }
    replaceChildren() { this.children = []; }
    setAttribute(k,v) { this[k] = v; }
    click() { return this.onclick?.(); }
    insertRow() { const node = new Control(); this.append(node); return node; }
    insertCell() { const node = this.insertRow(); node.cellIndex = this.children.length-1; return node; }
  }
  const ui = Object.fromEntries([...html.matchAll(/ id="(\w+)"/g)].map(m => [m[1],new Control()]));
  const document = { getElementById: id => ui[id], createElement: () => new Control() };
  const URL = { createObjectURL(blob) { output = blob; return 'blob:test'; } };
  runInNewContext(html.split('<script>')[1].split('</script>')[0],
    { document, URL, Blob, TextDecoder, setTimeout() {} });
  return { ui, download: () => output.text() };
}
const file = text => new Blob([text]);
test('sample, filters, search, unfiltered export and reset', async () => {
  const {ui,download} = setup();
  ui.demo.click();
  assert.equal(ui.body.children.length,12);
  ui.counts.children.find(b => b.value === 'Blocked').click();
  assert.equal(ui.body.children.length,4);
  ui.search.value = 'luma'; ui.search.oninput();
  assert.equal(ui.body.children.length,3);
  ui.save.click();
  assert.equal((await download()).trim().split('\r\n').length,13);
  ui.clear.click();
  assert.equal(ui.results.hidden,true);
  assert.equal(ui.body.children.length,0);
});
test('import, pagination and invalidation on exclusion error', async () => {
  const {ui} = setup();
  await ui.run.click();
  assert.match(ui.msg.textContent,/Choose/);
  ui.contacts.files = [file('email,status\n'+'a@b.co,new\n'.repeat(26))];
  ui.exclude.files = [file('email\na@b.co')];
  await ui.run.click();
  assert.equal(ui.body.children.length,25);
  ui.next.click();
  assert.equal(ui.body.children.length,1);
  assert.equal(ui.body.children[0].children[2].children[0].textContent,'Blocked');
  ui.prev.click();
  assert.equal(ui.body.children.length,25);
  ui.exclude.files = [file('email\ninvalid')];
  await ui.run.click();
  assert.equal(ui.results.hidden,true);
  assert.match(ui.msg.textContent,/Exclusions/);
});
test('clearing while a file is loading discards stale results', async () => {
  const {ui} = setup();
  ui.contacts.files = [file('email,status\na@b.co,new')];
  const pending = ui.run.click();
  ui.clear.click();
  await pending;
  assert.equal(ui.results.hidden,true);
});
