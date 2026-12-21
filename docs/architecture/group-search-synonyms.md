# Group search synonyms

`group-search-synonyms.json` is the source of truth for the search synonyms on the groups Algolia index (CFDP-4628). Each entry is a one-way synonym: searching the `input` word also finds groups tagged with the `synonyms` words, so "moms" finds Parenting groups. Searching a tag does not pull in the input words.

The groups team approved the word list (first draft, Dec 16, 2026). Each `objectID` names its row on that list (`cfdp4628-row1-moms`). Spanish words are not here: the Spanish finder maps them to English tags in the site's code (CFDP-4638).

## Where they live

| Index               | Synonyms                   |
| ------------------- | -------------------------- |
| `dev_webv3_groups`  | All 43, added Dec 16, 2026 |
| `prod_webv3_groups` | All 43, added Dec 16, 2026 |

The Rock-to-Algolia groups sync is a SQL stored procedure outside this repo, owned by George. If a full sync rebuilds the index instead of updating records, it can erase these synonyms (CFDP-4632). After a sync, check that the index still has 43 synonyms, and re-add them from this file if it doesn't. If the synonyms disappear, ask George; if the sync can set synonyms, give him this file.

## Add or re-add them

Changing an index's synonyms is High risk (search index config): do `dev_webv3_groups` first, check it, then `prod_webv3_groups`. The key needs the `editSettings` ACL.

```bash
curl -X POST \
  "https://$ALGOLIA_APP_ID.algolia.net/1/indexes/prod_webv3_groups/synonyms/batch?forwardToReplicas=false&replaceExistingSynonyms=false" \
  -H "X-Algolia-Application-Id: $ALGOLIA_APP_ID" \
  -H "X-Algolia-API-Key: $ALGOLIA_WRITE_KEY" \
  -H "Content-Type: application/json" \
  --data @docs/architecture/group-search-synonyms.json
```

- `replaceExistingSynonyms=false` keeps any other synonyms on the index. Entries with the same `objectID` are overwritten, so running it twice is safe.
- `forwardToReplicas=false`: the groups indexes have no replicas.

## Check them

```bash
curl -X POST "https://$ALGOLIA_APP_ID-dsn.algolia.net/1/indexes/prod_webv3_groups/synonyms/search" \
  -H "X-Algolia-Application-Id: $ALGOLIA_APP_ID" \
  -H "X-Algolia-API-Key: $ALGOLIA_WRITE_KEY" \
  -d '{"query":"","hitsPerPage":1000}' | jq .nbHits   # expect 43
```

In the finder, "Moms" should find the Parenting and Parents groups (39 on dev on Dec 16), and their cards should show ✓ Parenting or ✓ Parents.

## Count-only terms (popular searches)

The group finder's popular-search chips count what people type (CFDP-4670). Besides the tags and the synonyms above, the counter knows extra words that only decide which chip a search counts toward. This is a deliberate deviation from the approved list: these words are not on the index and never change search results.

They live in `COUNT_ONLY_WORDS` in `app/routes/group-finder/v2/popular-searches.ts`, grouped by chip:

- **Men / Women**: singular and possessive forms (`man`, `mens`, `woman`, `womens`).
- **Activity/Hobby**: each half of the tag (`activity`, `hobby`, `pasatiempo`, …), plus hobbies that aren't sports: yarn and sewing, crafts and art, games, cooking and baking, woodworking and cars, photography, writing, music, dancing, gardening, fishing and camping, in English and Spanish.
- **Sports**: outdoor sports that Rock often tags Activity/Hobby too (kayaking, surfing, scuba, waterski, cycling, golf, pickleball, hockey, shooting), plus hiking and walking.

Left out on purpose: movies (Watch Party), and dinner or "table" words (an internal name for classes).

To make a count-only word change search results too, add it to `group-search-synonyms.json` and the index the usual way above, then remove it from `COUNT_ONLY_WORDS`.
