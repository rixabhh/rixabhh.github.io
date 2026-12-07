import type { APIRoute } from 'astro';
import { site } from '../data/site';
import { recruiterAnswers } from '../data/recruiter-answers';
import { getPublishedProjects, getPublishedWork } from '../lib/portfolio-content';
import { buildPortfolioChunks } from '../lib/portfolio-kb-builder';

export const prerender = true;

export const GET: APIRoute = async () => {
  const [work, projects] = await Promise.all([getPublishedWork(), getPublishedProjects()]);
  const chunks = buildPortfolioChunks(work, projects, site);

  const starterResponses = Object.fromEntries(recruiterAnswers.map(({ query, answer, sources }) => [
    query,
    {
      answer,
      sources: sources.map(({ url, title }) => {
        const source = chunks.find((chunk) => chunk.url === url && (!title || chunk.title === title));
        if (!source) throw new Error(`Recruiter answer "${query}" references missing portfolio content: ${url}`);
        return { title: source.title, url: source.url, company: source.company };
      }),
    },
  ]));

  return new Response(JSON.stringify({ chunks, starterResponses }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
