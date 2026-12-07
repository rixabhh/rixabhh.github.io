# Portfolio assistant Worker

The Worker is a separate API for the public GitHub Pages portfolio. It is not an admin API and does not host or modify the portfolio.

## Public-repository security

- Assume everything in this public repository—including source code, configuration, and workflow details—is visible. Security must not depend on keeping implementation details secret.
- Never commit Cloudflare API tokens, Worker secrets, `.env` files, or `.dev.vars`. Local secret files are ignored by Git; production values belong in GitHub Actions Secrets or Cloudflare Worker Secrets.
- The Worker endpoint is public. CORS is not authentication; server-side validation and quotas protect its AI resources. Do not send private information in assistant questions.

The application quotas protect AI usage, but cannot prevent all traffic from reaching Cloudflare’s edge. Keep Cloudflare abuse controls and account alerts enabled.

## Deploy from GitHub

1. In Cloudflare, create an API token with permission to deploy Workers and manage the `Workers AI` and `Durable Objects` bindings for this account.
2. Add repository Actions secrets:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
3. Push the Worker files to `main`. The `Deploy portfolio assistant Worker` workflow runs tests and deploys it.
   If either secret is missing, tests still run and deployment is skipped with a workflow notice.
4. After the first deployment, add a random secret of at least 32 characters in the Worker’s Cloudflare dashboard under **Settings → Variables and Secrets**, or run:

   ```powershell
   npx wrangler secret put IP_HASH_SECRET --config workers/portfolio-assistant/wrangler.toml
   ```

5. Add the Actions repository variable `PUBLIC_ASSISTANT_WORKER_URL` with the full endpoint URL, for example:

   ```text
   https://rixabhh-portfolio-assistant.<your-workers-subdomain>.workers.dev/v1/answer
   ```

   The exact subdomain is shown in the Cloudflare dashboard after the first deployment.
6. Rerun the existing `Deploy to GitHub Pages` workflow so the static site build includes the Worker URL. `/health` returns `ok` once its bindings and secret are configured.

If `PUBLIC_ASSISTANT_WORKER_URL` is unset, the portfolio continues using its existing on-device summarizer.

## Local preview

Run the Worker and site in separate terminals. The Worker defaults to the production origin; for local browser testing, pass a development override with `SITE_ORIGIN = "http://localhost:4321"` and use the local Worker endpoint as `PUBLIC_ASSISTANT_WORKER_URL`. Do not commit the local override or secret.

Run the isolated tests with:

```powershell
npm test --prefix workers/portfolio-assistant
```
