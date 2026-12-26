/**
 * Build a URL for a file inside /public. Works with Vite's relative base
 * ("./") so the production build is portable to a GitHub Pages project site.
 */
export function assetUrl(path, base) {
  const resolvedBase =
    base ?? (import.meta.env && import.meta.env.BASE_URL ? import.meta.env.BASE_URL : './');
  const cleanBase = String(resolvedBase || './').replace(/\/+$/, '') + '/';
  const cleanPath = String(path).replace(/^\/+/, '');
  return cleanBase + cleanPath;
}
