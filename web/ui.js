const el = id => document.getElementById(id);
let sampleMode = false;
let data, active = 'All', page = 0, generation = 0;
const size = 25;
function reset() {
  generation++;
  data = null;
  el('results').hidden = true;
  el('demo').hidden = false;
  el('mode').hidden = true;
  sampleMode = false;
  el('note').textContent = el('range').textContent = '';
  el('body').replaceChildren();
  el('counts').replaceChildren();
  el('msg').textContent = el('search').value = '';
  page = 0;
  active = 'All';
  el('run').disabled = false;
}
function render() {
  const needle = el('search').value.trim().toLowerCase();
  const subset = data.rows.filter(r => (active === 'All' || active === r.decision) &&
    (r.email + ' ' + r.reason).toLowerCase().includes(needle));
  const offset = page * size;
  el('body').replaceChildren();
  for (const r of subset.slice(offset, offset + size)) {
    const tr = el('body').insertRow();
    for (const value of [r.record, r.email || '(blank)', r.decision, r.reason, r.source]) {
      const cell = tr.insertCell();
      const span = document.createElement('span');
      span.textContent = value;
      if (cell.cellIndex === 2) span.className = 'tag ' + r.decision;
      cell.append(span);
    }
  }
  for (const b of el('counts').children) b.setAttribute('aria-pressed', b.value === active);
  el('prev').disabled = !page;
  el('next').disabled = offset + size >= subset.length;
  el('empty').hidden = subset.length > 0;
  el('pager').hidden = subset.length <= size;
  el('inspect').textContent = needle === 'info@luma.example' ? 'Show all records' : 'Show both records';
  el('range').textContent = subset.length ?
    (offset+1) + '–' + Math.min(offset+size, subset.length) + ' of ' + subset.length : 'No matching rows';
}
function show(result, title, hasList) {
  data = result;
  sampleMode = title === 'Sample results';
  el('mode').textContent = sampleMode ? 'Sample data' : 'Local file';
  el('mode').className = sampleMode ? 'badge' : 'badge local';
  el('mode').hidden = false;
  el('demo').hidden = sampleMode;
  el('walk').hidden = !sampleMode;
  el('note').textContent = (hasList ? 'Exclusions applied. ' : 'No exclusions file supplied. ') +
    'Review means you still need to check permission.' +
    (result.counts.Invalid ? ' Check invalid records for missed opt-outs.' : '');
  for (const [label, n] of Object.entries({ All: data.rows.length, ...data.counts })) {
    const b = document.createElement('button');
    b.value = label;
    b.textContent = label;
    const count = document.createElement('strong');
    count.textContent = n;
    b.append(count);
    b.onclick = () => { active = label; page = 0; render(); };
    el('counts').append(b);
  }
  el('results').hidden = false;
  render();
  if (!sampleMode) el('heading').focus?.();
}
async function fileText(file) {
  if (file.size > MAX_BYTES) throw Error('Each file must be 5 MiB or smaller.');
  return decode(await file.arrayBuffer());
}
el('contacts').onchange = el('exclude').onchange = reset;
el('clear').onclick = () => { el('contacts').value = el('exclude').value = ''; reset(); };
el('demo').onclick = () => { el('clear').click(); show(audit(sample, blocked), 'Sample results', true); };
el('run').onclick = async () => {
  reset();
  const id = generation, file = el('contacts').files[0], list = el('exclude').files[0];
  if (!file) { el('msg').textContent = 'Choose a contacts CSV first.'; return; }
  el('run').disabled = true;
  try {
    const a = await fileText(file), b = list ? await fileText(list) : null;
    if (id === generation) {
      const result = audit(a, b);
      el('importer').close?.();
      show(result, 'Your results', !!list);
    }
  } catch (e) { if (id === generation) el('msg').textContent = e.message; }
  finally { if (id === generation) el('run').disabled = false; }
};
function download(name, csv, type = 'text/csv;charset=utf-8') {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(new Blob([csv], {type}));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
el('template').onclick = () => download('contacts-template.csv', 'email,status\r\n');
el('save').onclick = () => download('rosterlint-report.csv', report(data.rows));
el('search').oninput = () => { page = 0; render(); };
el('prev').onclick = () => { page--; render(); };
el('next').onclick = () => { page++; render(); };
el('open').onclick = () => {
  el('contacts').value = el('exclude').value = el('msg').textContent = '';
  el('importer').showModal();
};
el('cancel').onclick = () => el('importer').close();
el('importer').onclose = () => { generation++; el('run').disabled = false; };
el('inspect').onclick = () => {
  if (!sampleMode) return;
  const target = 'info@luma.example';
  el('search').value = el('search').value.trim().toLowerCase() === target ? '' : target;
  active = 'All';
  page = 0;
  render();
};

// Only fixed choices enter a feedback draft. Do not read files or results here.
function buildFeedback() {
  const workflow = el('workflow').value;
  const outcome = el('outcome').value;
  const title = workflow + ' · ' + outcome;
  const body = ['RosterLint 0.1.1', 'Workflow — ' + workflow, 'Outcome — ' + outcome,
    '', 'Environment or browser', '', 'What I expected', '', 'What happened',
    '', 'Optional steps with fictional data only'].join('\n');
  el('draft').value = body;
  el('openIssue').href = 'https://github.com/anujshukla2002-dotcom/shukla/issues/new?title=' +
    encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
}
el('workflow').onchange = el('outcome').onchange = buildFeedback;
el('feedback').onclick = () => { buildFeedback(); el('feedbackBox').showModal(); };
el('dismiss').onclick = () => el('feedbackBox').close();
el('saveFeedback').onclick = () => download('rosterlint-feedback.txt', el('draft').value, 'text/plain;charset=utf-8');
el('demo').click();
