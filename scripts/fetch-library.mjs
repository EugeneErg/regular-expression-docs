// Writes docs/public/playground/library.json: the sources of the library, of the parser it
// reads patterns with and of regex-grammar, at their latest release, for the playground to load into PHP in the
// browser. LIBRARY_FROM=<dir> takes them from local clones (<dir>/<repo>) instead.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { owner } from './packages.mjs';

const repos = ['RegularExpression', 'peg-parser', 'regex-grammar'];
const local = process.env.LIBRARY_FROM;
const target = new URL('../docs/public/playground/', import.meta.url);

async function json(url) {
  const headers = { Accept: 'application/vnd.github+json' };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const response = await fetch(url, { headers });

  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }

  return response.json();
}

async function localFiles(root, dir = root) {
  const files = {};

  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);

    if (entry.isDirectory()) {
      Object.assign(files, await localFiles(root, path));
    } else if (entry.name.endsWith('.php')) {
      files[relative(root, path)] = await readFile(path, 'utf8');
    }
  }

  return files;
}

async function remoteFiles(repo) {
  const release = await json(`https://api.github.com/repos/${owner}/${repo}/releases/latest`);
  const tree = await json(`https://api.github.com/repos/${owner}/${repo}/git/trees/${release.tag_name}?recursive=1`);
  const files = {};

  for (const item of tree.tree) {
    if (item.type === 'blob' && item.path.startsWith('src/') && item.path.endsWith('.php')) {
      const url = `https://raw.githubusercontent.com/${owner}/${repo}/${release.tag_name}/${item.path}`;
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`${url}: ${response.status}`);
      }

      files[item.path.slice(4)] = await response.text();
    }
  }

  return { version: release.tag_name, files };
}

const library = {};

for (const repo of repos) {
  library[repo] = local
    ? { version: 'local', files: await localFiles(join(local, repo, 'src')) }
    : await remoteFiles(repo);
}

await mkdir(target, { recursive: true });
await writeFile(new URL('library.json', target), JSON.stringify(library));
console.log(repos.map((repo) => `${repo} ${library[repo].version}: ${Object.keys(library[repo].files).length} files`).join(', '));
