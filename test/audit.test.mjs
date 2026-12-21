import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse, decode, audit, report, MAX_BYTES } from '../lib/audit.mjs';

const read = path => readFileSync(path, 'utf8');
const sample = 'examples/contacts.csv', list = 'examples/exclusions.csv';
const run = (...args) => spawnSync(process.execPath, ['cli.mjs', ...args], { encoding:'utf8' });
const check = (s, excluded) => audit('email,status\n' + s, excluded);
const decision = s => check(s).rows.map(r => r.decision);
test('sample reconciles with all five categories', () => {
  const { counts, rows } = audit(read(sample), read(list));
  assert.deepEqual(counts, { Review:3, Blocked:4, Held:3, Duplicate:1, Invalid:1 });
  assert.equal(rows.length, 12);
  assert.equal(rows[1].source, 'Contacts 9');
  assert.equal(rows[5].source, 'Exclusions 2');
});
test('BOM, CRLF, commas, escaped quotes and multiline records', () => {
  const text = '\uFEFFCompany,Status, EMAIL\r\n"A, ""B""\r\nC",new,Hi@b.co\r\n';
  assert.equal(parse(text)[1][0], 'A, "B"\r\nC');
  assert.equal(audit(text).counts.Review, 1);
});
test('refuse broken quotes and records of different widths', () => {
  for (const bad of ['a,b,c','"a"x,b','"a,b','a"b,c','a']) assert.throws(() => check(bad), /Record 2/);
});
test('refuse missing, empty and ambiguous columns', () => {
  for (const bad of ['email\na@b.co','email,status,EMAIL\na,b,c','email,status,\na,b,c','','email,status'])
    assert.throws(() => audit(bad));
});
test('bad UTF-8, NUL and oversized input', () => {
  assert.throws(() => decode(Uint8Array.of(255)));
  assert.throws(() => decode(new Uint8Array(MAX_BYTES+1)));
  assert.throws(() => check('foo,\0'));
});
test('case folding and trim preserve original display casing', () => {
  const { rows } = check(' Jo@X.co ,new\njo@x.co,');
  assert.equal(rows[0].email, 'Jo@X.co');
  assert.equal(rows[1].decision, 'Duplicate');
  assert.equal(rows[1].source, 'Contacts 2');
});
test('aliases and different mailboxes stay separate', () => {
  assert.deepEqual(decision('a@x.co,\na+b@x.co,\nb@x.co,'), ['Review','Review','Review']);
});
test('late opt-out supersedes bounce and prior contact in every order', () => {
  const permutations = a => a.length ? a.flatMap((x,i) =>
    permutations(a.filter((_,j) => j !== i)).map(rest => [x,...rest])) : [[]];
  for (const statuses of permutations(['new','replied','opt_out','bounce','unknown'])) {
    const {rows} = check(statuses.map(s => 'a@x.co,'+s).join('\n'));
    assert.ok(rows.every(r => r.decision === 'Blocked' && r.reason === 'Opt-out' &&
      r.source === 'Contacts '+(statuses.indexOf('opt_out')+2)));
  }
});
test('all exclusion addresses block, regardless of other fields', () => {
  const {rows} = check('foo@x.co,new\nfoo@x.co,opt out','email,status\nFOO@X.co,new');
  assert.ok(rows.every(r => r.reason === 'Excluded address'));
});
test('unreadable exclusions stop processing', () => {
  for (const bad of ['email\n','email\nwrong','address\nfoo@x.co','email\na@b.co\n\n'])
    assert.throws(() => check('foo@x.co,new', bad), /Exclusions/);
});
test('unknown and contacted statuses hold the entire group', () => {
  for (const status of ['yes','rewritten','sent','replied','contacted','toString'])
    assert.deepEqual(decision('a@b.co,new\na@b.co,'+status), ['Held','Held']);
});
test('conservative address syntax', () => {
  for (const address of ['', 'x@localhost', 'a..b@c.co', 'a@@b.co', 'a@-b.co', '.a@x.co', 'x y@z.co', 'x@a.1'])
    assert.deepEqual(decision(address+','), ['Invalid']);
});
test('reported columns omit unrelated private fields and quote formulas', () => {
  const { rows } = audit('email,status,extra\n"=1+1",,PRIVATE\n+test@x.co,,PRIVATE');
  const csv = report(rows);
  assert.ok(!csv.includes('PRIVATE'));
  assert.equal(parse(csv)[1][1], "'=1+1");
  assert.equal(parse(csv)[2][1], "'+test@x.co");
});
test('accept 50,000 records and stop at 50,001', () => {
  const text = 'a@b.co,new\n'.repeat(50000);
  assert.equal(check(text).counts.Duplicate, 49999);
  assert.throws(() => check(text+'x@x.co,new'), /50,000/);
});
test('CLI normal summary never includes email addresses', () => {
  const out = run(sample, '--exclude', list);
  assert.equal(out.status, 0);
  assert.equal(JSON.parse(out.stdout).Blocked, 4);
  assert.ok(!out.stdout.includes('@'));
});
test('strict CLI returns one for findings', () => assert.equal(run(sample,'--strict').status, 1));
test('CLI input errors return two and no partial summary', () => {
  for (const args of [[sample,'--exclude'],[sample,'--bad'],[sample,'--strict','--strict'],['missing.csv']]) {
    const out = run(...args);
    assert.equal(out.status, 2);
    assert.equal(out.stdout, '');
  }
});
test('report creation is explicit and existing files are never overwritten', () => {
  const dir = mkdtempSync(join(tmpdir(),'rosterlint-'));
  try {
    const target = join(dir, 'report.csv');
    assert.equal(run(sample,'--report',target).status, 0);
    assert.equal(run(sample,'--exclude',list,'--report',target).status, 2);
    assert.equal(read(target),report(audit(read(sample)).rows));
  } finally { rmSync(dir, {recursive:true, force:true}); }
});
test('opt-out and complaint aliases override every earlier record', () => {
  for (const value of ['opted out', 'OPTED_OUT', 'do not email','do-not-send','unsub','spam complaint']) {
    const {rows} = check('a@b.co,new\na@b.co,' + value);
    assert.ok(rows.every(r => r.decision === 'Blocked' && r.source === 'Contacts 3'), value);
  }
});
test('stop on separate suppression columns rather than silently ignoring them', () => {
  for (const name of ['Opted Out','Unsubscribed','Do Not Contact','emailOptOut','bounce_status','DNC','consent','suppressed','do_not_email','HasOptedOutOfEmail']) {
    assert.throws(() => audit('email,status,'+name+'\na@b.co,new,1'), /Map the separate/, name);
  }
  assert.equal(audit('email,status,company\na@b.co,new,Alder').counts.Review,1);
  assert.equal(check('a@b.co,new','email,opt_out\na@b.co,no').counts.Blocked,1);
});
test('temporary delivery failures and hard bounces have distinct reasons', () => {
  for (const value of ['delivery delayed','temporary failure','mailbox full','deferred']) {
    const {rows} = check('a@b.co,sent\na@b.co,'+value);
    assert.ok(rows.every(r => r.decision === 'Held' && r.reason === 'Delivery issue' && r.source === 'Contacts 3'));
  }
  assert.equal(check('a@b.co,hard bounced').rows[0].reason, 'Bounce');
  assert.equal(check('a@b.co,soft bounce').rows[0].decision, 'Blocked');
});
test('status spelling variants do not outrank explicit exclusion', () => {
  const {rows} = check('a@b.co,mailbox full\na@b.co,spam complaint','email\na@b.co');
  assert.ok(rows.every(r => r.reason === 'Excluded address'));
});
test('leading non-ASCII whitespace cannot hide spreadsheet formulas', () => {
  for (const marker of ['=', '+', '-', '@', '＝', '＋', '－', '＠']) {
    const {rows} = check('\u200b'+marker+'sum(1),new');
    assert.ok(parse(report(rows))[1][1].startsWith("'"));
  }
});
test('recognize restriction dates, prefixes and mail flags without rejecting unrelated dates', () => {
  for (const h of ['Opt Out Date','Unsubscribe Date','Do Not Mail','Email Unsubscribed','Is Unsubscribed',
    'emailOptOutTimestamp','Has Marketing Consent','is_email_unsubscribed_at','unsubscribe flag']) {
    assert.throws(() => audit('email,status,'+h+'\na@example.org,new,yes'), /Map the separate/, h);
  }
  assert.equal(audit('email,status,Signup Date,Company,Email Type\na@example.org,new,2026-01-01,Alder,office').counts.Review,1);
});
