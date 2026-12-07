import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parse } from 'yaml';

async function listFiles(directory, extension) {
  const names = await readdir(directory);
  return names
    .filter((name) => name.endsWith(extension))
    .sort()
    .map((name) => join(directory, name));
}

export async function loadPublishedWork(docsRoot) {
  const directory = join(docsRoot, 'src', 'content', 'work');
  const entries = await Promise.all((await listFiles(directory, '.md')).map(async (path) => {
    const source = await readFile(path, 'utf8');
    const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    if (!frontmatter) throw new Error(`Missing YAML frontmatter in ${path}`);

    return {
      slug: relative(directory, path).replace(/\\/g, '/').replace(/\.md$/, ''),
      data: parse(frontmatter[1]),
      body: frontmatter[2],
    };
  }));
  return entries
    .filter(({ data }) => data.published === true)
    .sort((a, b) => a.data.order - b.data.order);
}

export async function loadPublishedProjects(docsRoot) {
  const directory = join(docsRoot, 'src', 'content', 'projects');
  const entries = await Promise.all((await listFiles(directory, '.json')).map(async (path) => ({
    data: JSON.parse(await readFile(path, 'utf8')),
  })));
  return entries
    .filter(({ data }) => data.published === true)
    .sort((a, b) => a.data.order - b.data.order);
}
