import {readFileSync, writeFileSync} from 'node:fs';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const literal = file => JSON.stringify(read(file)).replaceAll('<', '\\u003c');
const license = read('LICENSE').trim();
const html = read('web/template.html')
  .replace('// CORE', () => read('lib/audit.mjs').replace(/^export /gm, ''))
  .replace('// FIXTURES', () => 'const sample = ' + literal('examples/contacts.csv') +
    ', blocked = ' + literal('examples/exclusions.csv') + ';')
  .replace('// UI', () => read('web/ui.js'));
writeFileSync(new URL('../RosterLint.html', import.meta.url), html.replace('<html lang="en">', '<html lang="en">\n<!--\n' + license + '\n-->'));
