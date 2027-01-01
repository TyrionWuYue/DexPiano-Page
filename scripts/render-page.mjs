// Shared by the local preview and GitHub Pages. Keep the source files separate.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../dist/' + path, import.meta.url), 'utf8');
const scripts = [];
const pageSource = read('index.html');
if (!pageSource.includes('data-src="fk/index.html"') ||
    !existsSync(new URL('../dist/fk/index.html', import.meta.url))) {
  throw new Error('Missing the interactive world model demo or its iframe');
}
// The iframe is cached separately from the main page.
const demoHash = createHash('sha256').update(read('fk/index.html')).digest('hex').slice(0, 10);
const page = pageSource
  .replace('data-src="fk/index.html"', `data-src="fk/index.html?content=${demoHash}"`)
  .replace('<link rel="stylesheet" href="styles.css">', () => '<style>\n' + read('styles.css') + '</style>')
  .replace(/<script defer src="([\w./-]+\.js)"><\/script>/g, (_, path) => {
    const source = read(path);
    if (/<\/script/i.test(source)) throw new Error('Script cannot be inlined: ' + path);
    scripts.push('<script>\n' + source + '</script>');
    return '';
  });
if (!scripts.length || !page.includes('<style>') || !page.includes('</body>')) {
  throw new Error('Expected a stylesheet, deferred scripts and a closing body tag');
}
// Send the opening frames with the document, even on a cold media cache.
const withCovers = page.replace(/assets\/preview\/(?:minute-waltz|loop|loop-mobile)\.webp/g, path =>
  'data:image/webp;base64,' + readFileSync(new URL('../dist/' + path, import.meta.url)).toString('base64'));
const revision = process.env.GITHUB_SHA || 'local';
process.stdout.write(withCovers
  .replace('</head>', () => '<meta name="revision" content="' + revision + '">\n</head>')
  .replace('</body>', () => scripts.join('\n') + '\n</body>'));
