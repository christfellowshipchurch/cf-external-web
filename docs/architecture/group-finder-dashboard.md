# Groups and Classes Dashboard 2.0 (CFDP-4235)

The groups team changes what the website's Group Finder shows from one Rock
page, without a code change. Its Class Finder section holds one setting so far,
the pinned Journey card (CFDP-4711).

## The Rock page

- **Page 6214 "Groups and Classes Dashboard 2.0"**, under Legacy (2649) next
  to the old Groups Dashboard (2637), which stays as it is. Display in Nav:
  Never. Set page security for the groups team before pointing them at it.
- One HTML Content block (14090) in the Main zone, under a **Group Finder**
  heading with Filter Settings and Other Settings sections, then a **Class
  Finder** heading. Its Lava is copied in
  [`group-finder-dashboard-block.lava`](group-finder-dashboard-block.lava);
  Rock is the source of truth, so update the copy when you change the block.
- The RockNextGen theme hides icons inside `.panel-title`, so each box's icon
  sits beside its title in a `.gf-icon` span. It also hides the page
  description above 1200px wide, where the title moves into the top bar.
- Its links open the defined type lists on the Defined Type Detail page
  (2638, `?definedTypeId=`). Page 2638's breadcrumbs still lead to the old
  dashboard.

## What the site reads

All reads are Rock v2 defined value searches with `TTL.SHORT` (5 minutes),
so a change shows on the website within about 5 minutes. Ids are in
`app/lib/rock-config.ts` (`DefinedTypeIds`, `DefinedValueGuids`).

| Rock                                                                                                                                            | Site                                                                                                          | Code                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Defined type 657 Group Finder Settings, value "Remind Me Form" (Guid `c2a497ad-…`). Active, plus optional Show From / Show Until (Eastern time) | Notify me / Remind me on `/group-finder` (v1 and v2) and `/groups`                                            | `isGroupsRemindMeFormOn` in `app/lib/.server/group-finder-settings.ts`            |
| Defined type 657 Group Finder Settings, value "Journey Card" (Guid `cfd010b2-…`). Active, plus optional Show From / Show Until (Eastern time)   | The pinned Journey card on the 2.0 `/class-finder` only; the finder's own search and filter rules still apply | `isJourneyCardOn` in `app/lib/.server/group-finder-settings.ts`                   |
| Defined type 629 Group Topics: Active, Order, `TopicCategory`, `SpanishLabel`                                                                   | 2.0 Interests filter, grouped into categories                                                                 | `fetchGroupFilterLists` in `app/routes/group-finder/group-filter-lists.server.ts` |
| Defined type 629 Group Topics: `IsPracticeTag`                                                                                                  | Topics that never show ✕ on a 2.0 card                                                                        | `fetchPracticeTags` in `app/routes/group-finder/practice-tags.server.ts`          |
| Defined type 626 Meet People Who: Active, Order, `FilterLabel`, `SpanishLabel`                                                                  | 2.0 "Meet people who are" filter                                                                              | `fetchGroupFilterLists`                                                           |

Rules the groups team should know:

- Order on the website follows the drag order in Rock.
- A topic with no Topic Category stays on groups but is left off the Interests
  filter. Inactive values are left off both filters.
- Filter Label is the English button text (Rock's value is the Algolia facet
  value, such as `Parents` read as "Parent"); blank uses the value.
- Spanish Label is the button text on the Spanish finder; blank falls back to
  the label in `group-finder-copy.ts`, then the English label.
- The panel hides any option that no group in Algolia has.

## Fallbacks

- Remind Me is hidden if Rock can't be read or the value is missing.
- The Journey card does the opposite: it shows if Rock can't be read, takes over
  3 seconds, or the value is missing. With `GROUP_FINDER_V2` off, the site
  doesn't read it.
- Each filter list falls back to its code list (`TOPIC_BANDS`,
  `PEOPLE_WHO_ARE_OPTIONS` in `v2/group-filter-options.ts`) on its own when
  Rock fails, its attribute is deleted, or no value is set up. With
  `GROUP_FINDER_V2` off, the site doesn't read the lists at all.

## Not driven by Rock yet

- "A group for" (defined type 625), language, child care, meeting day and
  frequency are still code lists.
- Spanish search words (`spanish-search-terms.ts`) and card tag labels in
  Spanish still come from the code lists, so a new topic needs a code change
  to be found by its Spanish name or to read in Spanish on a card.
- Content channel item 21402 ("Web 3.0 Groups and Classes Notify Me") is no
  longer read by the site. Classes may still need it; check before deleting.
