# DAMARUN ACADEMY

**Build your skills. Create your future.**

A mobile-first bilingual (English/Hausa) learning platform foundation for website development, mobile app development, and AI/no-code building.

## Current features
- Responsive landing page
- English/Hausa language switch
- Learning-path overview
- Learning methodology and calls to action

## Run locally
Open `index.html` in a browser. No build step is required for the current static landing page.

## Cloudflare Pages
Connect this repository to Cloudflare Pages:
- Production branch: `main`
- Build command: `npm install`
- Build output directory: `/`

The install step is required so Cloudflare Pages can bundle the server-side Functions dependencies declared in `package.json`.

## DAMARUN AI web search
The server-side chat function can use Tavily for live web searches. Configure `TAVILY_API_KEY` as a Cloudflare Pages secret (never in frontend code), then deploy the `main` branch again so the runtime receives the secret.

## Production work still required
This repository currently contains the landing-page foundation, not a complete learning management system. Before accepting students or payments, add and test:
- Secure authentication and user profiles
- Database-backed courses, lessons, quizzes and progress
- Server-side authorization and admin roles
- Verified payment provider integration and webhook validation
- Certificate generation and verification
- Privacy, terms, accessibility and security review

Never store payment secrets or privileged keys in frontend files.