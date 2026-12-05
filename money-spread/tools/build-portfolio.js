/*
 * Writes a minified copy of the app for the portfolio's prototype frame.
 *   npm run build:portfolio -- <out dir>     (default: ../../portfolio/public/assets/money-spread/app)
 * JS and CSS are minified with esbuild; index.html loses its comments and indentation; fonts are copied as-is.
 * The readable source stays here. Edit it here, then rebuild.
 */
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const src = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(src, '../../portfolio/public/assets/money-spread/app'));
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });

const min = (file, loader) => {
  const code = fs.readFileSync(path.join(src, file), 'utf8');
  const res = esbuild.transformSync(code, { loader, minify: true, legalComments: 'none', target: 'es2020' });
  fs.writeFileSync(path.join(out, file), res.code);
  console.log(`${file}: ${code.length} -> ${res.code.length} bytes`);
};
min('app.js', 'js');
min('random-person.js', 'js');
min('styles.css', 'css');
min('fonts.css', 'css');

const html = fs.readFileSync(path.join(src, 'index.html'), 'utf8')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\n\s*/g, '\n')
  .replace(/>\n</g, '><')
  .trim();
fs.writeFileSync(path.join(out, 'index.html'), html + '\n');
console.log(`index.html: -> ${html.length} bytes`);

for (const f of fs.readdirSync(path.join(src, 'fonts'))) fs.copyFileSync(path.join(src, 'fonts', f), path.join(out, 'fonts', f));
console.log(`Wrote ${out}`);
