// Writes site/: a page for every address of the old site that sends the reader to the same page of
// https://eugeneerg.github.io/docs/regex/, where the documentation lives now.
import { mkdir, writeFile } from 'node:fs/promises';

const target = 'https://eugeneerg.github.io/docs/regex/';

// old page (without .html) → new page, relative to the target
const pages = {
  '': '',
  'guide/why': 'why',
  'guide/comparison': 'comparison',
  'guide/getting-started': 'getting-started',
  'guide/generating': 'generating',
  'guide/matching': 'matching',
  'guide/syntax-tree': 'syntax-tree',
  'guide/analysing': 'analysing',
  'guide/ecmascript': 'ecmascript',
  'guide/recipes': 'recipes',
  'guide/upgrading': 'packages/regular-expression',
  'playground': 'playground',
  'packages/': 'packages/',
  'packages/index': 'packages/',
  'packages/regular-expression': 'packages/regular-expression',
  'packages/regex-grammar': 'packages/regex-grammar',
  'packages/peg-parser': 'packages/peg-parser',
};

function page(to, script) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Moved to eugeneerg.github.io/docs/regex</title>
<link rel="canonical" href="${to}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${to}">
<script>${script}</script>
</head>
<body>
<p>The documentation of regular-expression has moved: <a href="${to}">${to}</a>.</p>
</body>
</html>
`;
}

// the anchor of the old address goes along
const keepHash = (to) => `location.replace(${JSON.stringify(to)} + location.hash);`;

for (const [from, to] of Object.entries(pages)) {
  const file = from === '' || from.endsWith('/') ? `site/${from}index.html` : `site/${from}.html`;
  await mkdir(file.slice(0, file.lastIndexOf('/')), { recursive: true });
  await writeFile(file, page(target + to, keepHash(target + to)));
}

// any other address: the same path under the new site, or its home
const fallback = `var map = ${JSON.stringify(pages)};
var path = location.pathname.replace(/^\\/regular-expression-docs\\/?/, '').replace(/\\.html$/, '');
location.replace(${JSON.stringify(target)} + (map[path] !== undefined ? map[path] : '') + location.hash);`;
await writeFile('site/404.html', page(target, fallback));

console.log(`${Object.keys(pages).length} pages and 404.html written to site/.`);
