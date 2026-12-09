export const site = {
  name: 'Rishabh Singh',
  title: 'Technical & AI Product Management',
  tagline: 'I take AI workflows and platform integrations from product requirements through launch.',
  role: 'Associate Product Manager & Analyst',
  company: 'Amkette (EvoFox)',
  location: 'Delhi, India',
  email: 'pro.rishabhsingh@gmail.com',
  bio: 'I’m an Associate Product Manager & Analyst at Amkette (EvoFox). I own the roadmap for an AI-powered D2C support and operations platform and take features from *requirements and prototypes* through launch. My work spans AI ticket triage, Meta messaging, Shopify integrations, and mobile Tasks for repair and logistics.',
  education: {
    intro: 'I study data science alongside my work in product.',
    items: [{
      title: 'B.Tech in Computer Science & Engineering (Data Science)',
      place: 'Shobhit Institute of Engineering & Technology',
      period: 'Expected 2027',
      circled: true,
    }],
  },
  traits: ['discovery', 'prototyping', 'AI workflows', 'APIs', 'rollout', 'measurement'],
  facts: [
    { doodle: 'globe', text: 'Map who owns each handoff before writing the spec.' },
    { doodle: 'pencil', text: 'Prototype what happens when the usual flow fails.' },
    { doodle: 'book', text: 'Set scoring criteria before comparing model outputs.' },
  ],
  availability: `I’m open to associate, technical, and AI product management roles, plus freelance work on B2B SaaS and AI products.

I also offer portfolio reviews, job-search guidance, and mock interviews for students and early-career professionals.`,
  opportunities: [
    { title: 'Associate Product Manager and Product Manager roles', detail: 'Technical product management, AI, and B2B SaaS in India or internationally', icon: 'briefcase' },
    { title: 'Freelance product consulting', detail: 'B2B SaaS and AI product strategy', icon: 'users' },
    { title: 'Early-career mentorship', detail: 'CS students and professionals exploring product, AI, analytics, or consulting', icon: 'graduation-cap' },
  ],
  skills: [
    {
      title: 'Product discovery and delivery',
      items: [
        'Discovery, requirements gathering and analysis, and competitive research',
        'PRDs, technical specifications, user stories, and acceptance criteria',
        'Roadmaps, prioritization, backlog grooming, and sprint planning',
        'Stakeholder alignment, prototyping, usability reviews, and UAT',
        'Release planning, rollout, onboarding, and go-to-market',
      ],
    },
    {
      title: 'AI products and evaluation',
      items: [
        'AI prototyping, conversational AI, agent workflows, and human escalation',
        'Multi-provider LLM integrations, prompt design, and A/B testing',
        'AI evals, labeled test sets, scoring rubrics, and LLM-as-judge',
        'Tool calling, RAG, embeddings, and vector search',
        'Guardrails, observability, and quality, latency, and cost trade-offs',
      ],
    },
    {
      title: 'Platform and integrations',
      items: [
        'REST APIs, API contracts, webhooks, and authentication',
        'Internal platform design, multi-tenant SaaS, and role-based access',
        'Workflow automation, state-machine design, and exception handling',
        'Meta messaging, Shopify apps, and CRM automation',
        'Platform compliance, developer app reviews, and approvals',
        'Production QA and end-to-end integration rollout',
        'Browser-local processing, serverless workflows, and CI/CD',
      ],
    },
    {
      title: 'Product analytics',
      items: [
        'KPI design, experimentation, funnel analysis, and conversion optimization',
        'Event instrumentation, attribution, and identity resolution',
        'Data validation, ETL, and reporting dashboards',
        'SQL, spreadsheets, and Python analysis',
      ],
    },
  ],
  tools: [
    {
      title: 'Planning and design',
      tools: [
        ['Jira', 'jira'], ['Linear', 'linear'], ['Figma', 'figma'],
        ['Notion', 'notion'], ['GitHub Projects', 'github'],
      ],
    },
    {
      title: 'AI and model providers',
      tools: [
        ['OpenAI & Codex', 'openai'], ['Claude Code', 'claude'], ['Gemini', 'googlegemini'],
        ['Groq'], ['OpenRouter', 'openrouter'],
      ],
    },
    {
      title: 'Platforms and APIs',
      tools: [
        ['Meta Graph API', 'meta'], ['WhatsApp Business', 'whatsapp'], ['Shopify', 'shopify'],
        ['Zoho CRM & Deluge', 'zoho'], ['Cloudflare Workers, Pages & KV', 'cloudflare'],
        ['Postman', 'postman'], ['MSG91', 'msg91'], ['Kaleyra'], ['Delhivery'],
      ],
    },
    {
      title: 'Data and analytics',
      tools: [
        ['Excel'], ['Power BI', 'powerbi'], ['Tableau'],
        ['Metabase', 'metabase'], ['Google Analytics', 'googleanalytics'], ['MySQL', 'mysql'],
        ['Python', 'python'], ['pandas', 'pandas'], ['NumPy', 'numpy'],
      ],
    },
    {
      title: 'Engineering',
      tools: [
        ['GitHub', 'github'], ['GitHub Actions', 'githubactions'], ['Docker', 'docker'],
        ['TypeScript', 'typescript'], ['JavaScript', 'javascript'], ['HTML', 'html5'], ['CSS', 'css'],
        ['React', 'react'], ['Vite', 'vite'], ['Svelte', 'svelte'], ['Astro', 'astro'],
        ['Rust', 'rust'], ['Tauri', 'tauri'], ['Flask', 'flask'],
      ],
    },
  ],
  links: {
    linkedin: 'https://www.linkedin.com/in/rishabbh/',
    x: 'https://x.com/rixabhh',
    github: 'https://github.com/rixabhh',
    resume: 'https://drive.google.com/file/d/1ZvMGnkjhFGcPoe7IJmHbj8NHi1t6ANlO/view?usp=sharing',
    booking: 'https://cal.com/rixabhh/connect',
  },
} as const;
