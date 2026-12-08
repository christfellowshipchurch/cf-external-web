import { isPreviewMode } from './fetch-rock-data';

/**
 * Groups Finder 2.0 (CFDP-4594), read from `GROUP_FINDER_V2`.
 * `true` or `false` wins everywhere. Unset, it is on for local dev, Vercel
 * previews, Netlify deploy previews and branch deploys, and the
 * SHOW_UNAPPROVED_CONTENT preview domain, and off on production. Any other
 * value counts as unset. See docs/architecture/group-finder-v2-flag.md.
 */
export const isGroupFinderV2Enabled = (): boolean => {
  const value = process.env.GROUP_FINDER_V2?.trim().toLowerCase();
  if (value === 'true') return true;
  if (value === 'false') return false;

  return (
    process.env.NODE_ENV === 'development' ||
    process.env.VERCEL_ENV === 'preview' ||
    process.env.CONTEXT === 'deploy-preview' ||
    process.env.CONTEXT === 'branch-deploy' ||
    isPreviewMode()
  );
};
