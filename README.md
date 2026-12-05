# FerroStruct — Concrete Design Studio

Interactive 3D reinforced concrete structural design studio supporting **IS 456:2000** and **ACI 318-19** with real-time 3D deflection motion, SFD/BMD & stress block diagrams, doubly reinforced design, cost optimization, and printable engineering reports.

## Self-Deploy on GitHub Pages

This repository includes a ready-to-run GitHub Actions workflow at `.github/workflows/deploy.yml`.

1. Push this codebase to a GitHub repository on the `main` (or `master`) branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push a commit or trigger **Actions → Deploy to GitHub Pages → Run workflow**.

The workflow automatically type-checks (`npm run lint`), configures the correct repository subpath (`VITE_BASE_PATH`), builds `dist/`, and publishes your live site.

## Local Build & Self-Hosting

```bash
npm install
npm run dev      # Local development server on http://localhost:3000
npm run lint     # TypeScript check
npm run build    # Production static bundle in ./dist
npm run preview  # Preview the production bundle locally
```

To host on any static server or subpath, set `VITE_BASE_PATH=/your-subpath/ npm run build` and serve the generated `dist/` folder.
