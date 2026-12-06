import { config, fields } from '@keystatic/core';

export default config({
  storage: {
    kind: 'github',
    repo: 'rixabhh/rixabhh.github.io',
  },
  ui: {
    brand: {
      name: 'Rishabh Portfolio',
    },
    navigation: {
      Content: ['work', 'projects'],
    },
  },
  collections: {
    work: {
      label: 'Case studies',
      path: 'src/content/work/*',
      format: { contentField: 'content' },
      slugField: 'route',
      columns: ['title', 'company', 'published'],
      schema: {
        route: fields.text({
          label: 'URL slug',
          validation: { isRequired: true },
        }),
        order: fields.integer({
          label: 'Display order',
          defaultValue: 100,
          validation: { isRequired: true, min: 0 },
        }),
        published: fields.checkbox({
          label: 'Published',
          defaultValue: false,
        }),
        title: fields.text({
          label: 'Title',
          validation: { isRequired: true },
        }),
        company: fields.text({ label: 'Company or project' }),
        role: fields.text({ label: 'Role' }),
        timeline: fields.text({ label: 'Timeline' }),
        status: fields.text({ label: 'Status' }),
        summary: fields.text({
          label: 'Case study description',
          multiline: true,
          validation: { isRequired: true },
        }),
        cardSummary: fields.text({
          label: 'Case study card summary',
          multiline: true,
          validation: { isRequired: true },
        }),
        impact: fields.text({ label: 'Impact', multiline: true }),
        areas: fields.multiselect({
          label: 'Work filters',
          options: [
            { label: 'AI & integrations', value: 'ai' },
            { label: 'Product delivery', value: 'delivery' },
            { label: 'Data & analytics', value: 'data' },
          ],
        }),
        tags: fields.array(
          fields.text({ label: 'Tag', validation: { isRequired: true } }),
          { label: 'Tags', itemLabel: (props) => props.value },
        ),
        content: fields.document({
          label: 'Case study',
          formatting: true,
          links: true,
          images: { directory: 'public/images', publicPath: '/images/' },
        }),
      },
    },
    projects: {
      label: 'Projects',
      path: 'src/content/projects/*',
      format: 'json',
      slugField: 'route',
      columns: ['title', 'featured', 'published'],
      schema: {
        route: fields.text({
          label: 'URL slug',
          validation: { isRequired: true },
        }),
        order: fields.integer({
          label: 'Display order',
          defaultValue: 100,
          validation: { isRequired: true, min: 0 },
        }),
        published: fields.checkbox({
          label: 'Published',
          defaultValue: false,
        }),
        featured: fields.checkbox({
          label: 'Show on homepage',
          defaultValue: false,
        }),
        title: fields.text({
          label: 'Title',
          validation: { isRequired: true },
        }),
        summary: fields.text({
          label: 'Project card summary',
          multiline: true,
          validation: { isRequired: true },
        }),
        tags: fields.array(
          fields.text({ label: 'Technology or tag', validation: { isRequired: true } }),
          { label: 'Tags', itemLabel: (props) => props.value },
        ),
        href: fields.url({
          label: 'Project source or repository URL',
          validation: { isRequired: true },
        }),
        tagline: fields.text({ label: 'Homepage tagline', validation: { isRequired: true } }),
        kind: fields.text({ label: 'Homepage category', validation: { isRequired: true } }),
        folioSummary: fields.text({
          label: 'Homepage description',
          multiline: true,
          validation: { isRequired: true },
        }),
        note: fields.text({ label: 'Homepage note', validation: { isRequired: true } }),
        tag: fields.text({ label: 'Homepage handwritten tag', validation: { isRequired: true } }),
        image: fields.image({
          label: 'Homepage preview image',
          directory: 'public/images',
          publicPath: '/images/',
          validation: { isRequired: true },
        }),
        imageAlt: fields.text({ label: 'Preview image description', validation: { isRequired: true } }),
        accent: fields.text({ label: 'Preview accent color', validation: { isRequired: true } }),
        homepageHref: fields.url({ label: 'Homepage button URL', validation: { isRequired: true } }),
        linkLabel: fields.text({ label: 'Homepage button label', validation: { isRequired: true } }),
        captureLabel: fields.text({ label: 'Preview image caption', validation: { isRequired: true } }),
      },
    },
  },
  singletons: {},
});
