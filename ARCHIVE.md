# v0.1, the islands

This branch is the site as it was before the dive (tag `v0.1`), kept online as history.

Changed from the tag, and nothing else:
- Hidden from search (`noindex` on every page, no sitemap).
- Contact form, Leo, Idea Forge and the AI route are off. It needs **no environment variables**.
- Visitor counting is off, so it cannot mix with the current site's numbers.
- Private invitation pages removed.
- The footer says v0.1 and links to the current site.

## Putting it online
It needs its own Vercel project, because branch previews of the main project ask for a Vercel sign-in.
1. Vercel > Add New > Project > import this repository a second time, name it e.g. `uv-i-v01`.
2. Add no environment variables.
3. In Settings > Git (or Environments > Production), set the production branch to `archive/v0.1`, then redeploy.
4. Put the address in `ARCHIVE_URL` in `src/features/path/PathView.tsx` on the current site.
