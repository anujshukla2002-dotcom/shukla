#!/usr/bin/env node
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { audit, decode, MAX_BYTES, report } from './lib/audit.mjs';
const usage = 'node cli.mjs contacts.csv [--exclude list.csv] [--report new.csv] [--strict]';
function load(file) {
  let bytes;
  try {
    const stat = statSync(file);
    if (!stat.isFile() || stat.size > MAX_BYTES) throw Error();
    bytes = readFileSync(file);
  } catch { throw Error('Supply a readable file up to 5 MiB.'); }
  return decode(bytes);
}
function main([file, ...args]) {
  if (file === '--help') return console.log(usage);
  if (!file || file.startsWith('-')) throw Error(usage);
  const opts = new Map();
  while (args.length) {
    const flag = args.shift();
    if (opts.has(flag)) throw Error(usage);
    if (flag === '--strict') opts.set(flag, true);
    else if (['--exclude', '--report'].includes(flag) && args[0] && !args[0].startsWith('-'))
      opts.set(flag, args.shift());
    else throw Error(usage);
  }
  const { counts, rows } = audit(load(file), opts.has('--exclude') ? load(opts.get('--exclude')) : null);
  if (opts.has('--report')) {
    try { writeFileSync(opts.get('--report'), report(rows), { flag: 'wx', mode: 0o600 }); }
    catch { throw Error('Could not create report. Choose a new file in a writable directory.'); }
  }
  console.log(JSON.stringify({ total: rows.length, ...counts }));
  if (opts.has('--strict') && counts.Review !== rows.length) process.exitCode = 1;
}
try { main(process.argv.slice(2)); }
catch (e) { console.error(e.message); process.exitCode = 2; }
