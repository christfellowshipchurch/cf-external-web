# Groups Finder 2.0 feature flag

Groups Finder 2.0 (epic CFDP-4594) ships to `main` behind one flag, so each Tier 1 ticket can merge and deploy while the current finder stays live. Launch day is turning the flag on, and rollback is turning it off. Ticket: CFDP-4610.

## How it works

- The flag is the `GROUP_FINDER_V2` env var, read by `isGroupFinderV2Enabled()` in `app/lib/.server/feature-flags.ts`.
- Loaders pass it to components as `groupFinderV2: boolean`. Today that's the finder (`group-finder/loader.tsx`) and the group detail page (`group-single/loader.tsx`). The About groups page doesn't exist yet: the ticket that builds it reads the flag in its loader the same way.
- Components never read `process.env`. Each Tier 1 ticket renders its new UI only when `groupFinderV2` is true, and leaves the current UI unchanged when it is false.

| `GROUP_FINDER_V2`        | Result                                                                                                                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `true`                   | On, everywhere                                                                                                                                                                                                                                      |
| `false`                  | Off, everywhere (use this to check the old finder on a preview)                                                                                                                                                                                     |
| unset or any other value | On for local dev (`NODE_ENV=development`), Vercel previews (`VERCEL_ENV=preview`), Netlify deploy previews and branch deploys (`CONTEXT`), and the preview domain (`SHOW_UNAPPROVED_CONTENT=true`). Off everywhere else, which includes production. |

If Netlify doesn't expose `CONTEXT` to the server function, set `GROUP_FINDER_V2=true` on Netlify scoped to the Deploy Previews and Branch deploys contexts.

## Launch day

1. Set `GROUP_FINDER_V2=true` for Production on **both** Vercel and Netlify. On Netlify, its scopes must include Functions, or the server never sees it.
2. Redeploy production on both hosts. Env changes only apply to new deploys.
3. Check `/group-finder` and a group detail page.

No cache invalidation is needed: the flag is read on every request and isn't cached. Algolia and Rock data the finder reads are unaffected.

## Rollback

Set `GROUP_FINDER_V2=false` (or delete it) for Production on both hosts and redeploy. The old finder renders again.

## After launch

A later ticket removes the flag and the old finder code, then deletes `GROUP_FINDER_V2` from both hosts.
