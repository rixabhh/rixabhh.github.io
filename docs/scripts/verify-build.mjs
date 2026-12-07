import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPublishedWork } from './lib/source-content.mjs';

const docsRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distRoot = join(docsRoot, 'dist');
const failures = [];

async function readRequiredFile(relativePath) {
  const path = join(distRoot, relativePath);
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      failures.push(`Missing dist/${relativePath}`);
      return null;
    }
    throw error;
  }
}

function decodeHtml(value) {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function plainText(value) {
  return decodeHtml(value.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function collectPersonNodes(value, people = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectPersonNodes(item, people);
    return people;
  }
  if (!value || typeof value !== 'object') return people;
  const types = Array.isArray(value['@type']) ? value['@type'] : [value['@type']];
  if (types.includes('Person')) people.push(value);
  if (value['@graph']) collectPersonNodes(value['@graph'], people);
  return people;
}

const indexHtml = await readRequiredFile('index.html');
if (indexHtml) {
  const h1 = indexHtml.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  if (!h1) {
    failures.push('dist/index.html must contain an h1 for Rishabh Singh');
  } else {
    const accessibleName = h1.match(/<span\b(?=[^>]*class=["'][^"']*\bsr-only\b[^"']*["'])[^>]*>([\s\S]*?)<\/span>/i)?.[1];
    const headingText = accessibleName ? plainText(accessibleName) : plainText(h1);
    if (headingText !== 'Rishabh Singh') {
      failures.push(`Homepage h1 text must be exactly "Rishabh Singh"; found "${headingText}"`);
    }
    if (accessibleName && !/aria-hidden=["']true["']/i.test(h1)) {
      failures.push('Decorative split-letter h1 content must be hidden from assistive technology');
    }
  }

  const jsonLdScripts = [...indexHtml.matchAll(/<script\b(?=[^>]*type=["']application\/ld\+json["'])[^>]*>([\s\S]*?)<\/script>/gi)];
  const personSchemas = [];
  for (const [index, match] of jsonLdScripts.entries()) {
    let schema;
    try {
      schema = JSON.parse(match[1]);
    } catch (error) {
      failures.push(`Invalid JSON-LD in script ${index + 1}: ${error.message}`);
      continue;
    }
    if (typeof schema['@context'] !== 'string' || !schema['@context'].startsWith('https://schema.org')) {
      failures.push(`JSON-LD script ${index + 1} is missing a schema.org @context`);
    }
    personSchemas.push(...collectPersonNodes(schema));
  }
  if (!personSchemas.some(({ name }) => name === 'Rishabh Singh')) {
    failures.push('Homepage must contain a valid schema.org Person with name "Rishabh Singh"');
  }
}

const [sitemapXml, robotsTxt, knowledgeBase] = await Promise.all([
  readRequiredFile('sitemap.xml'),
  readRequiredFile('robots.txt'),
  readRequiredFile('portfolio-kb.json'),
]);

if (sitemapXml) {
  const sitemapUrls = [...sitemapXml.matchAll(/<loc>(.*?)<\/loc>/gi)]
    .map(([, url]) => decodeHtml(url.trim()));
  if (!sitemapUrls.length) failures.push('dist/sitemap.xml contains no <loc> URLs');

  const publishedWork = await loadPublishedWork(docsRoot);
  for (const { slug } of publishedWork) {
    const expectedPath = `/work/${slug}/`;
    if (!sitemapUrls.some((value) => {
      try {
        return new URL(value).pathname === expectedPath;
      } catch {
        return false;
      }
    })) {
      failures.push(`Published case study is missing from sitemap.xml: ${expectedPath}`);
    }
  }
}

if (robotsTxt !== null && !robotsTxt.trim()) failures.push('dist/robots.txt is empty');

try {
  const files = await readdir(distRoot);
  if (!files.some((name) => /^google.*\.html$/i.test(name))) {
    failures.push('Missing dist/google*.html Search Console verification file');
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

if (knowledgeBase !== null) {
  try {
    const parsed = JSON.parse(knowledgeBase);
    if (!Array.isArray(parsed.chunks)) failures.push('dist/portfolio-kb.json must contain a chunks array');
  } catch (error) {
    failures.push(`Invalid dist/portfolio-kb.json: ${error.message}`);
  }
  const { size } = await stat(join(distRoot, 'portfolio-kb.json'));
  if (size > 40 * 1024) failures.push(`portfolio-kb.json is ${size} bytes; maximum is 40 KiB`);
}

if (failures.length) {
  for (const failure of failures) console.error(`FAIL: ${failure}`);
  console.error(`Build verification failed with ${failures.length} issue(s).`);
  process.exitCode = 1;
} else {
  console.log('Build verification passed: homepage h1, Person JSON-LD, sitemap, robots, verification file, and knowledge base.');
}
