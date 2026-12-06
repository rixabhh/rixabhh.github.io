import { getCollection } from 'astro:content';

export async function getPublishedWork() {
  return (await getCollection('work'))
    .filter(({ data }) => data.published)
    .sort((a, b) => a.data.order - b.data.order);
}

export async function getPublishedProjects() {
  return (await getCollection('projects'))
    .filter(({ data }) => data.published)
    .sort((a, b) => a.data.order - b.data.order);
}
