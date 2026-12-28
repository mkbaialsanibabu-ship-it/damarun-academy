# DAMARUN AI

**ONE AI · ONE WORKSPACE**

DAMARUN AI is the AI workspace in this repository. The production entry page redirects users to the student workspace.

## Main routes

- `/` — redirects to the student workspace
- `/student.html` — DAMARUN AI workspace
- `/api/chat` — authenticated AI chat endpoint
- `/api/github` — authenticated GitHub repository read/edit endpoint

## Cloudflare Pages deployment

This project is deployed from the GitHub `main` branch.

- Build command: `npm install`
- Build output directory: `/`
- Deployments are triggered by commits pushed to `main`.

After changing a Cloudflare Pages secret, trigger a new deployment so the runtime receives the updated value. GitHub commits do not store or transfer Cloudflare secret values.

## Server-side secrets

Configure secrets in the Cloudflare Pages project settings. Never put secret values in frontend code or commit them to this repository.

- `OPENAI_API_KEY` — optional primary text-chat provider; when present, DAMARUN uses streamed OpenAI text responses first. The key is read only on the server.
- `OPENAI_MODEL` — optional model override; defaults to `gpt-5.4-mini`.
- `GEMINI_API_KEY` — Gemini fallback and multimodal image/PDF analysis.
- `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `SAMBANOVA_API_KEY` — optional text-provider fallbacks.
- `TAVILY_API_KEY` — optional live web search.
- `GITHUB_TOKEN` — fine-grained GitHub token for the repository integration

The GitHub token should be restricted to this repository and granted only the required Contents read/write permission.

## Important production safeguards

- Keep authentication and authorization checks on the server.
- Do not treat browser-only state as a secure database.
- Do not claim a payment is complete until a trusted server-side verification confirms it.
- Do not claim external VTU delivery or other third-party actions unless a real provider integration confirms success.
- Keep API keys and payment credentials out of public files.

## Local development

Install dependencies with `npm install`. Run the project with a Cloudflare Pages-compatible local development workflow so the Functions routes and environment bindings are available.
