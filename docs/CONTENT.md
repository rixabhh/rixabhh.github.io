# Portfolio content editing

The Keystatic editor manages case studies and projects stored in this repository. It runs locally because the public site is a static GitHub Pages deployment; no admin or API route is published with the site.

## Set up the editor

1. Create a GitHub OAuth App for local development. Use `http://127.0.0.1:4321` as its homepage URL and `http://127.0.0.1:4321/api/keystatic/github/oauth/callback` as its authorization callback URL.
2. Create `docs/.env.local` with the app credentials and a private Keystatic secret (at least 32 characters):

   ```dotenv
   KEYSTATIC_GITHUB_CLIENT_ID=your-client-id
   KEYSTATIC_GITHUB_CLIENT_SECRET=your-client-secret
   KEYSTATIC_SECRET=your-private-secret
   ```

3. From `docs`, run `npm run dev -- --host 127.0.0.1`, then open `http://127.0.0.1:4321/keystatic`.
4. Sign in with an account that can write to this repository. Save edits in Keystatic; GitHub-backed storage commits them to the repository. Pushes to `main` trigger the existing GitHub Pages deployment.

Keep `.env.local` private; it is ignored by Git. Never put OAuth credentials in public site code or in a `PUBLIC_` environment variable.

## Publishing content

- Case studies and projects are drafts until **Published** is enabled.
- Published case studies appear on the home page and the case-study index; their order is controlled by **Display order**.
- Published projects appear on the projects page. Enable **Show on homepage** to include a project in the home-page folio.
- Project preview images are uploaded to `docs/public/images`.
- Biography, education, skills, navigation, contact details, and other page copy are still maintained in the source files; they are not yet part of the editor.

The existing Umami and Microsoft Clarity integrations remain unchanged. This first step does not add a custom analytics dashboard or identify individual visitors. A production-hosted CMS would require a server-side host and a separate access-control decision; do not expose Keystatic's API on the public static site.

## SEO and portfolio assistant

- Each production build creates `sitemap.xml`, `robots.txt`, and `portfolio-kb.json` as static files. The sitemap and assistant knowledge base include only published case studies and projects; the knowledge base also reads the shared biography, education, skills, tools, availability, and contact data in `src/data/site.ts`.
- Keep the Google Search Console verification HTML file in `public/` with its original filename and contents. Astro copies it to the root of `dist/` during the build.
- Five common recruiter prompts use concise, editorially written answers with links to supporting portfolio content. Other questions retrieve excerpts locally and select extractive answers from unchanged source sentences; no generative model writes responses. When `PUBLIC_ASSISTANT_WORKER_URL` is configured, the browser sends a redacted question and the retrieved public excerpts to the Cloudflare Worker, where Workers AI selects sentence IDs; the Worker returns only exact source sentences. The Worker does not store raw questions. If it is unavailable or cannot return evidence, the browser uses its local fallback.
- The local fallback uses `Xenova/all-MiniLM-L6-v2` in a browser Web Worker through Transformers.js v3, with the q8 ONNX model (~22.97 MB, pinned to revision `751bff37182d3f1213fa05d7196b954e230abad9`). It loads only when a freeform question needs a local answer and is reused for that page session; the browser may cache model files. Model files come from Hugging Face and runtime files from a public CDN. The interface describes answers as grounded in published portfolio content. If model loading or inference fails, the source-based answer remains visible.
- Freeform summarization splits retrieved chunks into sentences, filters short and first-person fragments, removes exact and near-duplicate sentences before embedding the question and candidates in one batch, then uses maximal marginal relevance to select evidence. Selected sentences retain their source links. `npm run test:summary` covers overlapping-chunk deduplication, source attribution, MMR ordering, empty input, fragment filtering, and first-person filtering.
- Before each Pages build, `npm run eval:rag` checks 20 recruiter-style retrieval queries and seven answer-quality cases against the same source-driven chunk builder and retriever used by the assistant. It requires at least 90% Recall@3, valid internal citations, third-person wording, and the expected facts without calling an LLM.
- After `npm run build`, `npm run verify:seo` checks the generated homepage heading, Person JSON-LD, sitemap coverage, required static files, and the knowledge-base size. CI also runs an offline Lychee check over built HTML before deployment.

Submit `https://rixabhh.github.io/sitemap.xml` in Google Search Console after deployment. Search indexing and rankings are controlled by search engines and cannot be guaranteed by the build.
