// Writes docs/packages/<slug>.md from the readme of every package, so a package is documented in one
// place: its repository. READMES_FROM=<dir> takes the readmes from local clones (<dir>/<repo>) instead.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { groups, owner, packages } from './packages.mjs';

const target = new URL('../docs/packages/', import.meta.url);
const local = process.env.READMES_FROM;

async function readme(repo) {
  for (const file of ['README.md', 'readme.md']) {
    if (local) {
      try {
        return { text: await readFile(join(local, repo, file), 'utf8'), file };
      } catch {
        continue;
      }
    }

    const response = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/main/${file}`);

    if (response.ok) {
      return { text: await response.text(), file };
    }
  }

  throw new Error(`${repo} has no README.md or readme.md on main`);
}

// relative links and images point into the repository (images as raw files)
function absolute(markdown, repo) {
  return markdown.replace(/\]\(([^)\s]+)\)/g, (match, url) => {
    if (/^([a-z]+:|#|\/)/i.test(url)) {
      return match;
    }

    const kind = /\.(png|jpe?g|gif|svg|webp)$/i.test(url) ? 'raw' : 'blob';

    return `](https://github.com/${owner}/${repo}/${kind}/main/${url.replace(/^\.\//, '')})`;
  });
}

await mkdir(target, { recursive: true });

for (const pkg of packages) {
  const { text, file } = await readme(pkg.repo);
  const source = `https://github.com/${owner}/${pkg.repo}`;
  const page = [
    '---',
    `title: ${JSON.stringify(pkg.name)}`,
    `editLink: false`,
    '---',
    '',
    // readmes are not Vue templates: "{{ }}" and the like are text
    '<div v-pre>',
    '',
    absolute(text, pkg.repo).trim(),
    '',
    '</div>',
    '',
    '---',
    '',
    `<small>From the [${file}](${source}/blob/main/${file}) of [${owner}/${pkg.repo}](${source}) · \`composer require ${pkg.name}\`</small>`,
    '',
  ].join('\n');

  await writeFile(new URL(`${pkg.slug}.md`, target), page);
}

const index = ['# Packages', '', 'Every package has its own repository and release; its page here is its readme.', ''];

for (const group of groups) {
  index.push(`## ${group.title}`, '', '| Package | |', '|---|---|');

  for (const pkg of group.packages) {
    index.push(`| [\`${pkg.name}\`](./${pkg.slug}) | ${pkg.summary} |`);
  }

  index.push('');
}

await writeFile(new URL('index.md', target), index.join('\n'));
console.log(`${packages.length} package pages written.`);
