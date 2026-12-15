# Cloudflare hosting

This branch deploys as a Cloudflare Worker serving static assets. The browser
continues to fetch live scores from the existing Google Apps Script endpoint.
Python scripts are data maintenance tools and do not run on Cloudflare.

## Automatic deployment from GitHub

The `.github/workflows/deploy-cloudflare.yml` workflow deploys pushes to
`2026-dashboard`. It can also be run manually for that branch from GitHub Actions.
Other branches and forks do not deploy to production.

The repository Actions secret `CLOUDFLARE_API_TOKEN` must contain a token with
Individual Workers Editor access only to `house-points-dashboard`, plus
Account Settings Read for the hosting account. The account ID is configured in
the workflow. Keep the token value out of source control.

The deployment installs the locked dependencies, builds `dist/`, and uploads it
with `cf`. GitHub Actions uses the Node.js version pinned in `.node-version`.

Live site: https://house-points-dashboard.bishousepoints.workers.dev/

## Deployment settings

- Repository: `OriSquidgy/house-points-dashboard`
- Production branch: `2026-dashboard`
- Root directory: `/`
- Build command: `npm run build`
- Deploy command: `npx cf deploy ./dist`
- Worker name: `house-points-dashboard`
- Node.js version: `22.23.0` (pinned in `.node-version`)

The workflow handles continuous deployment; Cloudflare's GitHub app is not
required. Direct Git integration would require an installation authorized by the
repository owner.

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
