# Notes to self, mostly

Small project, no process. If you're reading this from a link, the useful bits:

- `npm run dev` starts it. `npm run build` builds to `dist/`.
- Project cards come from `src/content/projects/*.md`. Frontmatter is checked at
  build time, so a typo fails loudly instead of rendering blank.
- The listening page's numbers come from `src/content/listening/stats.json`, which
  is generated. Don't edit it - run `npm run data`.
- Colours and type live in `src/styles/global.css`. Everything else reads from there.
- No analytics, no third-party scripts on load. Please keep it that way.

## Commits

Short lowercase subject, say what changed and why it mattered. Don't bother making
them pretty after the fact.
