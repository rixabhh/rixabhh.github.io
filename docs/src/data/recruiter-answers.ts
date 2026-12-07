export interface RecruiterAnswer {
  query: string;
  answer: string;
  sources: Array<{ url: string; title?: string }>;
}

export const recruiterAnswers: RecruiterAnswer[] = [
  {
    query: 'What does Rishabh do?',
    answer: 'Rishabh is an Associate Product Manager & Analyst at Amkette (EvoFox). He owns the roadmap for an AI-powered support and operations platform, taking features from requirements and prototypes through launch. His work includes AI ticket triage, Meta messaging, Shopify integrations, and mobile Tasks for repair and logistics.',
    sources: [
      { url: '/#hello' },
      { url: '/work/cx-platform/' },
      { url: '/work/mobile-tasks/' },
    ],
  },
  {
    query: 'Why hire Rishabh Singh?',
    answer: 'Rishabh takes product work from requirements through rollout and ties delivery to outcomes. At Amkette (EvoFox), he owned the AI support platform roadmap; after rollout, CSAT rose from below 60% to above 80%. At EshopBox, his WhatsApp workflow automated 40% of first-line support queries.',
    sources: [
      { url: '/work/cx-platform/' },
      { url: '/work/whatsapp-sales-bot/' },
    ],
  },
  {
    query: 'What is he best at?',
    answer: 'Rishabh’s strengths are AI product evaluation (labeled test sets, scoring rubrics, LLM-as-judge), workflow design, and platform delivery. Examples include repair tasks replacing spreadsheets and paper handoffs, plus production integrations across Meta, Shopify, and Zoho CRM.',
    sources: [
      { url: '/#skills', title: 'AI products and evaluation' },
      { url: '/work/mobile-tasks/' },
      { url: '/work/cx-platform/' },
      { url: '/work/whatsapp-sales-bot/' },
    ],
  },
  {
    query: 'What has he built and shipped?',
    answer: 'At Amkette (EvoFox), Rishabh shipped an AI-powered customer support platform and a mobile Tasks workflow for repair and logistics. At EshopBox, his WhatsApp bot automated 40% of first-line support queries. He also built Flick, a desktop AI writing assistant in Rust, Tauri, and Svelte.',
    sources: [
      { url: '/work/cx-platform/' },
      { url: '/work/mobile-tasks/' },
      { url: '/work/whatsapp-sales-bot/' },
      { url: '/work/flick/' },
    ],
  },
  {
    query: 'How technical is he as a PM?',
    answer: 'Rishabh bridges product specs and technical delivery: API contracts, webhooks, state machines, exception handling, and production QA. His shipped work spans Meta, Shopify, Zoho CRM, and Flick (Rust, Tauri, Svelte); his AI toolkit includes RAG, embeddings, vector search, and LLM-as-judge.',
    sources: [
      { url: '/#skills', title: 'Platform and integrations' },
      { url: '/#skills', title: 'AI products and evaluation' },
      { url: '/work/flick/' },
      { url: '/work/whatsapp-sales-bot/' },
    ],
  },
  {
    query: 'What roles is he looking for right now?',
    answer: 'Rishabh is open to Associate Product Manager and Product Manager roles in technical product management, AI, and B2B SaaS in India or internationally. He is also available for freelance B2B SaaS/AI consulting and early-career mentorship.',
    sources: [
      { url: '/contact/' },
    ],
  },
];
