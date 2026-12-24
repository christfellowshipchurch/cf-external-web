# Groups Finder 2.0 feature flag

Groups Finder 2.0 (epic CFDP-4594) ships to `main` behind one flag, so each Tier 1 ticket can merge and deploy while the current finder stays live. Launch day is turning the flag on, and rollback is turning it off. Ticket: CFDP-4610.

## How it works

- The flag is the `GROUP_FINDER_V2` env var, read by `isGroupFinderV2Enabled()` in `app/lib/.server/feature-flags.ts`.
- Loaders pass it to components as `groupFinderV2: boolean`. Today that's the finder (`group-finder/loader.tsx`) and the group detail page (`group-single/loader.tsx`). The About groups page (`groups/loader.ts`, CFDP-4607) has no old page, so with the flag off its loader sends `/groups` to `/group-finder` with a 302, which replaces the 301 that used to be in `vercel.json`.
- The class finder (`class-finder/finder/loader.tsx`) and class page (`class-finder/class-single/loader.tsx`) use the same flag for the Classes and Workshops redesign (CFDP-4693), so they launch and roll back with Groups Finder 2.0. Their new pages are `class-finder/v2/class-finder-v2.tsx` and `class-finder/class-single/v2/class-single-v2-page.tsx`. The redesign tickets should get a class's next session, formats, languages and workshop details from `class-finder/v2/class-facts.ts`.
- Workshops (`IsWorkshop` on in Defined Type 387) launch with the flag too. While it's off, a workshop with no sessions in the classes index has no finder card and its page says "Class Not Found". One with sessions still shows, so tagging a running class doesn't take it off the live site.
- The new class finder keeps its filters in the URL (CFDP-4698): `campus`, `format`, `topic`, `time` and `language`. `/class-finder?time=workshop` is the link for "See workshops" and "Find a Workshop". The page filters the sessions itself (`class-finder/v2/matching-classes.ts`), and reads which classes are workshops from the index's `isWorkshop`. Classes with no sessions aren't in the index, so those still come from Rock.
- A campus picked in the class finder is saved in the `class_campus` cookie. Loaders read it with `readSavedCampus` (`class-finder/v2/saved-campus.ts`). The finder applies it only when the URL has no search or filters. It leaves it off for an hour after the visitor clears the filters (`class_campus_paused`), so Back from a class page still shows every class, and it ignores a campus that's no longer in the locations index.
- While the new class pages are being built, they read `dev_webv3_classes`, the only classes index with the workshop, date and on demand fields (`class-finder/v2/class-algolia-indexes.server.ts`). Today's class pages read `prod_webv3_classes`. The flag alone decides, whatever `ALGOLIA_INDEX_ENV` says, so turning it on in production would show the dev index's "(Test)" classes to visitors. See Launch day.
- Components never read `process.env`. Each Tier 1 ticket renders its new UI only when `groupFinderV2` is true, and leaves the current UI unchanged when it is false.

| `GROUP_FINDER_V2`        | Result                                                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `true`                   | On, everywhere                                                                                                                                                                              |
| `false`                  | Off, everywhere (use this to check the old finder on a preview)                                                                                                                             |
| unset or any other value | On for local dev (`NODE_ENV=development`), Vercel previews (`VERCEL_ENV=preview`), and the preview domain (`SHOW_UNAPPROVED_CONTENT=true`). Off everywhere else, which includes production. |

## How Tier 1 tickets use the flag

Routes can't switch files based on the flag: `app/routes.ts` is `flatRoutes()`, so the route-to-file mapping is fixed at build time, and pointing `/group-finder` at a new file would put 2.0 live for everyone. Keep the same `route.tsx` and pick what to render from the loader's `groupFinderV2`.

**A redesigned screen** goes in its own file under a `v2/` folder in the route (for example `group-finder/v2/group-finder-v2.tsx`, with its own `components/` and `partials/`). The route's default export chooses the page:

```tsx
// app/routes/group-finder/route.tsx
export default function GroupFinderRoute() {
  const { groupFinderV2 } = useLoaderData<LoaderReturnType>();
  return groupFinderV2 ? <GroupFinderV2Page /> : <GroupFinderPage />;
}
```

The old page and its components stay untouched. Do the same for `group-single` and the About groups page.

**A small change to a shared piece** (such as the New group badge on the existing card) doesn't need a new page. Pass `groupFinderV2` to that component as a prop and branch there.

Also:

- **Loader data.** If 2.0 needs data the old finder doesn't (new facets, distance), branch inside the loader on `isGroupFinderV2Enabled()`, so production doesn't run queries only 2.0 uses. Return the same type either way, with the 2.0-only fields optional.
- **`meta` and `shouldRevalidate`** belong to the route, so both pages share them. If 2.0 changes the title or description, read `groupFinderV2` from loader data in `meta`. If 2.0 handles URL changes differently, branch `shouldRevalidate` the same way.
- **Tests.** Cover both values of the flag wherever you branch on it, so the old UI can't break while it's still what production serves.

## Map key

The 2.0 starting-point picker (CFDP-4597) loads Google Maps in the browser with `GOOGLE_MAPS_BROWSER_API_KEY`. It is a separate key from the server-only `GOOGLE_MAPS_API_KEY` that `/google-geocode` uses, because a browser key is visible to anyone and must be locked to our domains:

- APIs: Maps JavaScript API and Places API (New).
- Application restriction: websites, for the production domains and the preview domains.
- The loader passes it to the page only while the flag is on. Without it, the picker still works with ZIP codes and current location, and shows a note instead of the map.

## Preview domain

`preview/groups-finder-v2` is a copy of `main` for a fixed Vercel preview domain that shows 2.0 before launch. The `Sync Groups Finder 2.0 preview` workflow (`.github/workflows/sync-groups-finder-v2-preview.yml`) force-pushes `main` to it on every push to `main`, and Vercel deploys it as a preview, where the flag is on while `GROUP_FINDER_V2` is unset. Don't commit to the branch: the next sync overwrites it. To sync by hand, run the workflow from the Actions tab.

The domain is assigned to the branch in Vercel (Project → Domains → Git branch). For the map picker to work there, the domain must be allowed by the `GOOGLE_MAPS_BROWSER_API_KEY` restriction and the key must be set for Preview.

## Launch day

**Do this before turning the flag on, or the live site shows made-up test classes with working sign-up forms.** Check that `prod_webv3_classes` has `isWorkshop` and the other new fields (CFDP-4709). Without them, the Workshop filter finds no scheduled workshops. Then delete `class-algolia-indexes.server.ts` and use `getServerAlgoliaIndexes()` in both class loaders again.

1. Set `GROUP_FINDER_V2=true` and `GOOGLE_MAPS_BROWSER_API_KEY` for Production on Vercel.
2. Redeploy production. Env changes only apply to new deploys.
3. Check `/group-finder`, a group detail page, `/class-finder` and a class page.

No cache invalidation is needed: the flag is read on every request and isn't cached. Algolia and Rock data the finder reads are unaffected.

## Rollback

Set `GROUP_FINDER_V2=false` (or delete it) for Production on Vercel and redeploy. The old finder and class pages render again.

## After launch

A later ticket removes the flag and the old finder code, then deletes `GROUP_FINDER_V2` from Vercel. With the structure above, that means deleting the old page files, moving each `v2/` page up a level and rendering it directly, and dropping the `groupFinderV2` props and branches. It also deletes the sync workflow and the `preview/groups-finder-v2` branch, and the preview domain in Vercel.
