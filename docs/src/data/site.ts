export const site = {
  name: 'Rishabh Singh',
  title: 'Technical & AI Product Management',
  tagline: 'I take AI workflows and platform integrations from product requirements through launch.',
  role: 'Associate Product Manager & Analyst',
  company: 'Amkette (EvoFox)',
  email: 'pro.rishabhsingh@gmail.com',
  links: {
    linkedin: 'https://www.linkedin.com/in/rishabbh/',
    x: 'https://x.com/rixabhh',
    github: 'https://github.com/rixabhh',
    resume: 'https://drive.google.com/file/d/1BkGt-pKW2ul_CN8VJvTmEt4ZycwVoEkV/view',
  },
} as const;

export const workItems = [
  {
    slug: 'cx-platform',
    company: 'Amkette (EvoFox)',
    title: 'AI-powered customer support platform',
    summary: 'Owned the roadmap and delivery of a direct-to-consumer support platform, including multichannel intake, AI triage, and Meta integrations.',
    impact: 'CSAT rose from below 60% to above 80% after rollout',
    areas: ['ai', 'delivery'],
  },
  {
    slug: 'mobile-tasks',
    company: 'Amkette (EvoFox)',
    title: 'Mobile Tasks for repair and logistics',
    summary: 'Took a role-based task module from requirements and prototype to production, rollout, and team onboarding.',
    impact: 'Replaced spreadsheet and paper handoffs',
    areas: ['delivery'],
  },
  {
    slug: 'whatsapp-sales-bot',
    company: 'EshopBox',
    title: 'WhatsApp Sales Discovery Bot',
    summary: 'Shipped a conversational sales workflow with prompt A/B tests, webhook failure handling, and CRM integration.',
    impact: '40% of L1 support queries automated',
    areas: ['ai'],
  },
  {
    slug: 'llm-lead-scoring',
    company: 'EshopBox',
    title: 'AI lead scoring',
    summary: 'Built a scheduled, multi-provider workflow in Zoho CRM and defined the scoring rubric with Sales.',
    impact: 'Ranked leads for sales follow-up',
    areas: ['ai', 'data'],
  },
  {
    slug: 'identity-resolution',
    company: 'EshopBox',
    title: 'CRM attribution and identity resolution',
    summary: 'Traced a signup attribution bug and rolled out a shared event schema and identity resolution layer.',
    impact: 'CRM data accuracy restored to 95%',
    areas: ['data'],
  },
  {
    slug: 'kiosk-flow',
    company: 'EshopBox',
    title: 'Seller lead capture kiosk',
    summary: 'Designed an in-store flow for collecting seller information and handing leads to Sales.',
    areas: ['delivery'],
  },
  {
    slug: 'flick',
    company: 'Independent project',
    title: 'Flick',
    summary: 'Designed and shipped a desktop AI writing assistant that works in the apps people already use.',
    impact: 'Public desktop release',
    areas: ['ai'],
  },
];

export const projects = [
  {
    slug: 'flick',
    title: 'Flick',
    summary: 'Rewrite selected text, draft a reply, or dictate from the app you are already in. Use your own AI provider key.',
    tags: ['Rust', 'Tauri', 'Svelte'],
    href: 'https://github.com/rixabhh/flick',
  },
  {
    slug: 'toolzi',
    title: 'Toolzi',
    summary: '40+ browser tools for PDFs, images, and text. Core tools process files on the device with no uploads or sign-up.',
    tags: ['React', 'TypeScript', 'Cloudflare'],
    href: 'https://github.com/rixabhh/Toolzi',
  },
  {
    slug: 'the-algorithm',
    title: 'The Algorithm',
    summary: 'Analyze conversation exports locally and choose whether to generate an AI report with your own API key.',
    tags: ['Browser-local processing', 'LLMs'],
    href: 'https://github.com/rixabhh/TheAlgorithm',
  },
];

export const usesCategories = [
  { title: 'Product', items: ['Discovery and requirements analysis', 'PRDs and technical specifications', 'Roadmap and release planning in Linear', 'Prototyping and onboarding'] },
  { title: 'AI', items: ['Agent workflows and human escalation', 'Multi-provider LLM integration', 'Prompt design and A/B testing', 'Scoring and evaluation criteria'] },
  { title: 'Integrations', items: ['REST APIs and webhooks', 'Meta Graph API and Shopify', 'Zoho Deluge and Cloudflare Workers', 'Production QA and platform reviews'] },
  { title: 'Data', items: ['SQL and Python', 'Product metrics and event tracking', 'Attribution and identity resolution'] },
];
