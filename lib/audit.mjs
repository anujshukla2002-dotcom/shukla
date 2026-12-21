// Keep the same decision rules in the browser, CLI and library.
export const MAX_BYTES = 5 * 1024 * 1024;
export function decode(bytes) {
  if (bytes.byteLength > MAX_BYTES) throw Error('Each file must be 5 MiB or smaller.');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw Error('Save the file as UTF-8 CSV.'); }
}

// Strict CSV. Reject damaged records rather than shift a suppression into another field.
export function parse(text) {
  if (typeof text !== 'string' || text.includes('\0')) throw Error('Expected UTF-8 CSV text.');
  text = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], cell = '', quoted = false, closed = false;
  const fail = message => { throw Error('Record ' + (rows.length + 1) + ': ' + message); };
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === undefined) fail('Unclosed quote.');
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === ',' || c === '\n' || c === '\r' || c === undefined) {
      row.push(cell);
      if (row.length > 256) fail('Limit is 256 columns.');
      cell = ''; closed = false;
      if (c === ',') continue;
      if (c === '\r' && text[i+1] === '\n') i++;
      if (c === undefined && row.length === 1 && row[0] === '' &&
          (i === 0 || /[\r\n]/.test(text[i-1]))) break;
      if (rows.length && row.length !== rows[0].length) fail('Column count differs from header.');
      if (rows.length >= 50001) fail('Limit is 50,000 data records.');
      rows.push(row); row = [];
    } else if (closed) fail('Unexpected text after a quoted field.');
    else if (c === '"') {
      if (cell) fail('Unexpected quote.');
      quoted = true;
    } else cell += c;
  }
  return rows;
}

const restrictionHeaders = new Set([
  'optout', 'optedout', 'emailoptout', 'optedoutofemail', 'hasoptedoutofemail',
  'unsubscribed', 'unsubscribedat', 'unsubscribe', 'dnc', 'donotcontact', 'donotemail',
  'donotmail', 'donotsend', 'bounced', 'bouncestatus', 'hardbounce', 'softbounce', 'emailbounced',
  'suppressed', 'suppression', 'consent', 'emailconsent', 'marketingconsent', 'spamcomplaint'
]);

// Handle common flag prefixes and date suffixes without matching unrelated words.
function isRestriction(header) {
  const name = header.replace(/[^a-z0-9]/g, '');
  const base = name.replace(/^(?:is|has)?(?:email|marketing)?/, '')
    .replace(/(?:at|date|timestamp|flag|status)$/, '');
  return restrictionHeaders.has(name) || restrictionHeaders.has(base);
}

function read(text, exclusions) {
  const [head, ...rows] = parse(text);
  const headers = head?.map(x => x.trim().toLowerCase()) ?? [];
  if (new Set(headers).size !== headers.length || headers.includes(''))
    throw Error('Use unique, nonempty column names.');
  const e = headers.indexOf('email'), s = headers.indexOf('status');
  if (e < 0 || (!exclusions && s < 0))
    throw Error(exclusions ? 'An email header is required.' : 'Use email,status headers. Leave status values blank if unknown.');
  // Refuse common split CRM fields. A blank status can otherwise mask a restriction.
  if (!exclusions && headers.some(isRestriction))
    throw Error('Map the separate consent or suppression column into status or exclusions before checking. Remove the mapped column.');
  if (!rows.length) throw Error('No data rows found.');
  return rows.map((row, i) => ({
    record: i + 2, email: row[e].trim(), key: row[e].trim().toLowerCase(),
    status: exclusions ? 'excluded' : row[s].trim().toLowerCase().replace(/[ _-]+/g, '-')
  }));
}

function valid(email) {
  if (email.length > 254 || /[^\x21-\x7e]/.test(email)) return false;
  const [local, domain, extra] = email.split('@');
  if (!local || !domain || extra !== undefined || local.length > 64 ||
      local.startsWith('.') || local.endsWith('.') || local.includes('..') ||
      !/^[a-zA-Z0-9.!#$%&'*+/=?^_\x60{|}~-]+$/.test(local)) return false;
  const labels = domain.split('.');
  return labels.length > 1 && /^[a-z]{2,63}$/i.test(labels.at(-1)) &&
    labels.every(s => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(s));
}

// Smaller priority wins. A later opt-out must override every earlier copy.
const rules = [
  ['Blocked', 'Excluded address', ['excluded']],
  ['Blocked', 'Opt-out', [
    'opt-out','opted-out','optout','unsubscribed','unsubscribe','unsub',
    'do-not-contact','do-not-email','do-not-send','dnc'
  ]],
  ['Blocked', 'Complaint', ['spam-complaint','complained']],
  ['Blocked', 'Bounce', ['bounce','bounced','hard-bounce','soft-bounce','hard-bounced','soft-bounced','email-bounced']],
  ['Held', 'Delivery issue', ['delivery-delayed','temporary-failure','mailbox-full','inbox-full','deferred']],
  ['Held', 'Already contacted', ['sent','contacted','replied']],
  ['Held', 'Unrecognized status', []],
  ['Review', 'Check permission', ['', 'new']]
];
const unknown = rules.findIndex(([, , names]) => !names.length);
const priorities = new Map(rules.flatMap(([, , names], i) => names.map(n => [n, i])));

export function audit(contacts, exclusions = null) {
  const records = read(contacts, false);
  const evidence = new Map();
  if (exclusions !== null) {
    try {
      for (const r of read(exclusions, true)) {
        if (!valid(r.email)) throw Error('Invalid email in record ' + r.record + '.');
        if (!evidence.has(r.key)) evidence.set(r.key, { priority: 0, source: 'Exclusions ' + r.record });
      }
    } catch (e) { throw Error('Exclusions: ' + e.message); }
  }
  for (const r of records) {
    const priority = priorities.get(r.status) ?? unknown;
    if (priority < (evidence.get(r.key)?.priority ?? Infinity))
      evidence.set(r.key, { priority, source: 'Contacts ' + r.record });
  }
  const counts = { Review: 0, Blocked: 0, Held: 0, Duplicate: 0, Invalid: 0 };
  const rows = records.map(({ record, key, email }) => {
    const { priority, source } = evidence.get(key);
    let [decision, reason] = rules[priority];
    if (!valid(email)) {
      decision = 'Invalid'; reason = 'Check address';
    } else if (decision === 'Review' && source !== 'Contacts ' + record) {
      decision = 'Duplicate'; reason = 'Repeated address';
    }
    counts[decision]++;
    return { record, email, decision, reason, source: decision === 'Invalid' ? 'Contacts ' + record : source };
  });
  return { counts, rows };
}

// Quote every field. Prefix formula-like input for common spreadsheet readers.
function field(value) {
  let s = String(value);
  if (/^[\s\p{C}]*[=+@\-＝＋＠－]/u.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function report(rows) {
  const columns = ['record', 'email', 'decision', 'reason', 'source'];
  return [columns.join(','), ...rows.map(r => columns.map(k => field(r[k])).join(','))].join('\r\n') + '\r\n';
}
