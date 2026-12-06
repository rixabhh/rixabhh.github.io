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
- The assistant uses instant, source-grounded retrieval over topic-sized chunks from published portfolio content. It ranks exact terms and relevant metadata, answers with source sentences, and says when a detail is not in the portfolio rather than inventing one. It does not download or run a language model, send questions to an inference API, or add assistant-specific analytics events.
- Voice input is optional and uses the browser's speech-recognition implementation, whose audio processing may be handled by the browser vendor. Text-to-speech uses the browser's speech synthesis.

Submit `https://rixabhh.github.io/sitemap.xml` in Google Search Console after deployment. Search indexing and rankings are controlled by search engines and cannot be guaranteed by the build.
