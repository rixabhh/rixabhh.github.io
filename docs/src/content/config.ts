import { defineCollection, z } from 'astro:content';

const workCollection = defineCollection({
  type: 'content',
  schema: z.object({
    route: z.string(),
    order: z.number(),
    published: z.boolean().default(false),
    title: z.string(),
    company: z.string().optional(),
    role: z.string().optional(),
    timeline: z.string().optional(),
    status: z.string().optional(),
    summary: z.string().optional(),
    cardSummary: z.string().nullish(),
    impact: z.string().nullish(),
    areas: z.array(z.string()).default([]),
    tags: z.array(z.string()).optional(),
  }),
});

const projectsCollection = defineCollection({
  type: 'data',
  schema: z.object({
    route: z.string(),
    order: z.number(),
    published: z.boolean().default(false),
    featured: z.boolean().default(false),
    title: z.string(),
    summary: z.string(),
    tags: z.array(z.string()),
    href: z.string().url(),
    tagline: z.string(),
    kind: z.string(),
    folioSummary: z.string(),
    note: z.string(),
    tag: z.string(),
    image: z.string(),
    imageAlt: z.string(),
    accent: z.string(),
    homepageHref: z.string().url(),
    linkLabel: z.string(),
    captureLabel: z.string(),
  }),
});

export const collections = {
  work: workCollection,
  projects: projectsCollection,
};
