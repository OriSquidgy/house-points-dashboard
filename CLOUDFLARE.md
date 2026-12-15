# Cloudflare hosting

This branch deploys as a Cloudflare Worker serving static assets. The browser
continues to fetch live scores from the existing Google Apps Script endpoint.
Python scripts are data maintenance tools and do not run on Cloudflare.

## GitHub deployment settings

- Repository: `OriSquidgy/house-points-dashboard`
- Production branch: `2026-dashboard`
- Root directory: `/`
- Build command: `npm run build`
- Deploy command: `npx cf deploy ./dist`
- Worker name: `house-points-dashboard`
- Node.js version: `22.23.0` (pinned in `.node-version`)

Connect the repository under Cloudflare Workers & Pages. Authorize Cloudflare's
GitHub integration for this repository if prompted. Pushes to `2026-dashboard`
then build and deploy the site automatically. Disable builds for other branches
unless preview deployments are wanted.

## Local build and manual deployment

```sh
npm ci
npm run build
npx cf deploy ./dist --dry-run
```

For manual deployment, authenticate with `npx cf auth login`, then run
`npm run deploy`. The generated `dist/` directory includes the dashboard at `/`,
the existing `/templates/index.html` URL, house pages, static assets, and year
data. It excludes Python files, dependencies, Git history, and credentials.
