'use strict';
// Finds the pictures in the icons folder by itself, so PNG and SVG both work and no list has to be edited by hand.
// Cloudflare runs it after every upload (build command: node build.js). If a name has both, the SVG is used.
// It also copies the files of the website, and nothing else, to "dist". On a PC, "node build.js --lists" only updates the lists.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const at = f => path.join(__dirname, f), slash = d => d ? d + '/' : '';
const list = (dir, ok) => fs.readdirSync(at(dir), { withFileTypes: true }).filter(e => e.isFile() && ok.test(e.name)).map(e => slash(dir) + e.name).sort();

const pictures = new Map();
for (const dir of ['icons', 'icons/sketch']) if (fs.existsSync(at(dir)))
  for (const f of list(dir, /^[a-z0-9][a-z0-9-]*\.(png|svg|webp|jpe?g|ico)$/i)) {
    const name = f.replace(/\.\w+$/, '').toLowerCase();
    if (!pictures.has(name) || /\.svg$/i.test(f)) pictures.set(name, f);
  }
const icons = [...pictures.values()].sort(), logos = icons.filter(f => !/^icons\/app(-|\.)/i.test(f)).map(f => f.slice(6));

function change(file, find, to) {
  const old = fs.readFileSync(at(file), 'utf8'); if (!find.test(old)) throw new Error('Could not find the list in ' + file);
  fs.writeFileSync(at(file), old.replace(find, () => to));
}
change('store.js', /const LOGO_FILES = \[[^\]]*\];/, `const LOGO_FILES = ${JSON.stringify(logos).replace(/","/g, '", "')};`);

// everything the app needs to open without internet; a new VERSION makes phones look for new files.
// Each file gets a short mark of its content (#...), so a phone downloads only the files that changed.
const files = [...list('', /\.(js|css|webmanifest)$/).filter(f => !['sw.js', 'build.js'].includes(f)), ...list('fonts', /\.woff2$/), ...icons];
const mark = f => crypto.createHash('sha256').update(fs.readFileSync(at(f))).digest('hex').slice(0, 12);
const hash = crypto.createHash('sha256');
for (const f of ['index.html', ...files]) hash.update(f).update(fs.readFileSync(at(f)));
change('sw.js', /const FILES = \[[^\]]*\];/, `const FILES = ${JSON.stringify(['./', ...files.map(f => f + '#' + mark(f))]).replace(/","/g, '", "')};`);
hash.update(fs.readFileSync(at('sw.js'), 'utf8').replace(/VERSION = '\w+'/, ''));
change('sw.js', /VERSION = '\w+'/, `VERSION = '${hash.digest('hex').slice(0, 12)}'`);
console.log(`${logos.length} pictures (${logos.filter(f => /\.svg$/i.test(f)).length} SVG), ${files.length} files in all.`);

if (!process.argv.includes('--lists')) {
  fs.rmSync(at('dist'), { recursive: true, force: true });
  for (const f of ['index.html', 'sw.js', ...files, ...list('', /LICENSE\.txt$/), ...list('fonts', /LICENSE\.txt$/)]) {
    fs.mkdirSync(path.dirname(at('dist/' + f)), { recursive: true }); fs.copyFileSync(at(f), at('dist/' + f));
  }
  console.log('The website is ready in "dist".');
}
