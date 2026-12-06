import type { APIRoute } from 'astro';
import { getPublishedWork } from '../lib/portfolio-content';

export const prerender = true;

const escapeXml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = async ({ site }) => {
  const origin = site ?? new URL('https://rixabhh.github.io');
  const work = await getPublishedWork();
  const routes = [
    '/',
    '/projects/',
    '/work/',
    '/contact/',
    '/uses/',
    ...work.map(({ slug }) => `/work/${slug}/`),
  ];
  const urls = [...new Set(routes)].map((route) => {
    const loc = escapeXml(new URL(route, origin).href);
    return `  <url><loc>${loc}</loc></url>`;
  });

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
