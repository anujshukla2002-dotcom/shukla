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
test('reject split restrictions and clear the previous result before showing the error', async () => {
  const {ui} = setup();
  ui.demo.click();
  ui.contacts.files = [file('email,status,Unsubscribed\na@b.co,new,yes')];
  await ui.run.click();
  assert.equal(ui.results.hidden,true);
  assert.match(ui.msg.textContent,/Map the separate/);
  assert.equal(ui.range.textContent,'');
  assert.equal(ui.body.children.length,0);
});
test('delivery problems are searchable without changing the exported evidence', async () => {
  const {ui,download} = setup();
  ui.contacts.files = [file('email,status\na@b.co,sent\na@b.co,inbox full\nb@b.co,new')];
  await ui.run.click();
  ui.search.value = 'delivery issue'; ui.search.oninput();
  assert.equal(ui.body.children.length,2);
  ui.save.click();
  const csv = await download();
  assert.equal(csv.trim().split('\r\n').length,4);
  assert.equal(csv.match(/Delivery issue/g).length,2);
});
test('embedded HTML displays markup-like input as plain text', async () => {
  const {ui} = setup();
  ui.contacts.files = [file('email,status\n<img src=x>,new')];
  await ui.run.click();
  const cell = ui.body.children[0].children[1].children[0];
  assert.equal(cell.textContent,'<img src=x>');
  assert.equal(cell.children.length,0);
});
test('opens on a working demo and traces the opt-out to its source', () => {
  const {ui} = setup();
  assert.equal(ui.body.children.length,12);
  ui.inspect.click();
  assert.equal(ui.body.children.length,2);
  for (const row of ui.body.children) {
    assert.equal(row.children[2].children[0].textContent,'Blocked');
    assert.equal(row.children[4].children[0].textContent,'Contacts 9');
  }
  ui.inspect.click();
  assert.equal(ui.body.children.length,12);
});
test('feedback draft omits the file, search, row content and counts', async () => {
  const {ui,download} = setup();
  ui.contacts.files = [file('email,status\nprivate@example.org,new')];
  await ui.run.click();
  ui.search.value = 'confidential';
  ui.workflow.value = 'CSV import';
  ui.outcome.value = 'Unexpected decision';
  ui.workflow.onchange();
  const url = new URL(ui.openIssue.href);
  assert.equal(url.hostname,'github.com');
  assert.equal(url.searchParams.get('body'),ui.draft.value);
  assert.doesNotMatch(decodeURIComponent(url.href),/confidential|private@example|record 2/i);
  ui.saveFeedback.click();
  assert.equal(await download(),ui.draft.value);
  assert.equal(ui.walk.hidden,true);
});
