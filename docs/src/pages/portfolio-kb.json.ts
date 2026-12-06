import type { APIRoute } from 'astro';
import { site } from '../data/site';
import { getPublishedProjects, getPublishedWork } from '../lib/portfolio-content';
import { retrieveChunks, synthesizeAnswer, type KBCategory, type KBChunk } from '../lib/rag-retriever';

export const prerender = true;

const starters = [
  'Why hire Rishabh Singh?',
  'What is he best at?',
  'What has he built and shipped?',
  'How technical is he as a PM?',
  'What roles is he looking for right now?',
];

const sourcesFor = (chunks: KBChunk[]) => [...new Map(chunks.map((chunk) => [
  chunk.url,
  { title: chunk.title, url: chunk.url, company: chunk.company },
])).values()];

const cleanText = (value: string) =>
  value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+.*$/gm, ' ')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/[#>*_`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function splitSentences(value: string): string[] {
  return value
    .replace(/\bB\.Tech\b/gi, 'B-Tech')
    .match(/[^.!?]+[.!?]?/g)
    ?.map((sentence) => sentence.replace(/\bB-Tech\b/gi, 'B.Tech').trim())
    .filter(Boolean) ?? [];
}

function createVoiceSummary(content: string): string {
  const sentences = splitSentences(content.replace(/;\s+/g, '. '));
  const selected: string[] = [];
  let wordCount = 0;
  for (const value of sentences) {
    const sentence = value.trim();
    const sentenceWords = sentence.split(/\s+/);
    if (sentenceWords.length < 6) continue;
    if (wordCount + sentenceWords.length > 45) break;
    selected.push(sentence);
    wordCount += sentenceWords.length;
    if (selected.length === 2) break;
  }
  if (selected.length) return selected.join(' ');
  return content.trim().split(/\s+/).slice(0, 40).join(' ').replace(/[.,;:]+$/, '') + '.';
}

function createChunks(category: KBCategory, title: string, url: string, raw: string, options: {
  section?: string;
  company?: string;
  role?: string;
  period?: string;
  impact?: string;
  keywords?: string[];
} = {}): KBChunk[] {
  const text = cleanText(raw);
  const sentences = splitSentences(text);
  const parts: string[] = [];
  let current = '';
  let previousSentence = '';
  for (const sentence of sentences) {
    const cleanSentence = sentence.trim();
    const words = cleanSentence.split(/\s+/);
    if (current && current.split(/\s+/).length + words.length > 100) {
      parts.push(current);
      current = previousSentence.split(/\s+/).length <= 24 ? previousSentence : '';
    }
    while (words.length > 100) {
      const piece = words.splice(0, 100).join(' ');
      current = [current, piece].filter(Boolean).join(' ');
      parts.push(current);
      current = '';
    }
    current = [current, words.join(' ')].filter(Boolean).join(' ');
    previousSentence = cleanSentence;
  }
  if (current) parts.push(current);
  return parts.filter(Boolean).map((content, index) => ({
    id: `${category}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${index + 1}`,
    category,
    title,
    ...(options.section ? { section: options.section } : {}),
    url,
    ...(options.company ? { company: options.company } : {}),
    ...(options.role ? { role: options.role } : {}),
    ...(options.period ? { period: options.period } : {}),
    ...(options.impact ? { impact: options.impact } : {}),
    keywords: options.keywords ?? [],
    content,
    voiceSummary: createVoiceSummary(content),
  }));
}

function markdownSections(body: string): Array<{ title: string; content: string }> {
  const sections: Array<{ title: string; content: string[] }> = [];
  let current = { title: 'Overview', content: [] as string[] };
  for (const line of body.split(/\r?\n/)) {
    const heading = line.match(/^#{2,3}\s+(.+)$/);
    if (heading) {
      if (current.content.some((part) => part.trim())) sections.push(current);
      current = { title: heading[1].trim(), content: [] };
    } else {
      current.content.push(line);
    }
  }
  if (current.content.some((part) => part.trim())) sections.push(current);
  return sections.map(({ title, content }) => ({ title, content: content.join('\n') }));
}

export const GET: APIRoute = async () => {
  const chunks: KBChunk[] = [];
  const [work, projects] = await Promise.all([getPublishedWork(), getPublishedProjects()]);

  for (const entry of work) {
    const { title, company, role, timeline, summary, cardSummary, impact, tags = [], areas } = entry.data;
    const url = `/work/${entry.slug}/`;
    const options = {
      company,
      role,
      period: timeline,
      impact: impact || undefined,
      keywords: [...tags, ...areas],
    };
    chunks.push(...createChunks('work', title, url, cardSummary || summary || '', {
      ...options,
      section: 'Overview',
    }));
    if (impact && impact !== summary) {
      chunks.push(...createChunks('work', title, url, impact, {
        ...options,
        section: 'Outcome',
      }));
    }
    for (const section of markdownSections(entry.body)) {
      chunks.push(...createChunks('work', title, url, section.content, {
        ...options,
        section: section.title,
      }));
    }
  }
  for (const entry of projects) {
    const { title, summary, tagline, kind, folioSummary, note, tags } = entry.data;
    const url = `/projects/#${entry.data.route}`;
    chunks.push(...createChunks('project', title, url,
      [summary, folioSummary].filter(Boolean).join('. '), {
        section: 'Overview',
        keywords: tags,
      }));
    chunks.push(...createChunks('project', title, url,
      [tagline, kind, note, tags.join(', ')].filter(Boolean).join('. '), {
        section: 'Details',
        keywords: tags,
      }));
  }

  chunks.push(...createChunks('bio', 'About Rishabh Singh', '/#hello',
    `${site.name}. ${site.role} at ${site.company}, ${site.location}. ${site.bio}`,
    { section: 'Profile', company: site.company, role: site.role, keywords: ['Rishabh Singh', 'rixabhh', 'product manager', 'AI'] }));
  chunks.push(...createChunks('bio', 'Education', '/#education',
    `${site.education.intro} ${site.education.items.map(({ title, place, period }) => `${title}, ${place}, ${period}`).join('. ')}`,
    { section: 'Education', keywords: ['education', 'computer science', 'data science'] }));
  chunks.push(...createChunks('bio', 'How I work', '/#facts',
    site.facts.map(({ text }) => text).join(' '),
    { section: 'Approach', keywords: ['product delivery', 'handoffs', 'prototyping', 'evaluation'] }));
  for (const skill of site.skills) {
    chunks.push(...createChunks('skills', skill.title, '/#skills',
      `${skill.items.join('. ')}.`, {
        section: skill.title,
        keywords: [skill.title, 'skills', 'product', 'technical', 'AI'],
      }));
  }
  for (const group of site.tools) {
    chunks.push(...createChunks('skills', 'Tools and technology', '/#skills',
      `${group.tools.map(([name]) => name).join(', ')}.`, {
        section: group.title,
        keywords: [group.title, 'tools', 'technology', 'stack', 'engineering'],
      }));
  }
  chunks.push(...createChunks('contact', 'Contact and availability', '/contact/',
    `${site.availability} Opportunities: ${site.opportunities.map(({ title, detail }) => `${title}: ${detail}`).join('. ')}. Email: ${site.email}. Book a call: ${site.links.booking}.`,
    { section: 'Availability', keywords: ['contact', 'email', 'roles', 'job', 'freelance', 'mentorship'] }));

  const starterResponses = Object.fromEntries(starters.map((question) => {
    const matches = retrieveChunks(question, chunks);
    return [question, {
      answer: synthesizeAnswer(matches, question),
      sources: sourcesFor(matches.slice(0, 2)),
    }];
  }));

  return new Response(JSON.stringify({ chunks, starterResponses }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
