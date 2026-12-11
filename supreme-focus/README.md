# Supreme Focus

Firefox add-on. Keeps posts from accounts you follow on instagram.com; removes Stories, Reels, Explore and recommended content.

## Files

| File | Role |
|---|---|
| `manifest.json` | Add-on definition, icons, Firefox ID |
| `content.css` | Hides links and feed reels by `href`; blanks `/explore/` and Reels pages |
| `content.js` | Following-feed redirect; hides stories row, suggested/sponsored posts, suggestion panels, post-"caught up" recommendations |
| `icons/icon.svg` | Icon source; `icon-*.png` are renders of it |
| `build.sh` | Builds `../releases/supreme-focus-<version>.zip` for upload |
| `LISTING.md` | Copy for the addons.mozilla.org listing |

## What is hidden

| Target | Method |
|---|---|
| Reels link (sidebar, mobile bar), profile Reels tabs | CSS on `href` |
| Explore link (desktop) | CSS on `href` + icon label "Explore"; the mobile Search button shares the `/explore/` link and stays |
| Reels inside the home feed | CSS: `article:has(a[href*="/reel/"])` |
| Reels viewer and pop-ups | The one reel you open (a click outside a pop-up, or loading its link) plays. Moving to any other reel (scrolling, next arrow, autoplay) and the Reels tab hide the whole screen and pause media; Back returns |
| `/explore/` page | Recommendation grid hidden; search bar kept when the page has one (mobile layout), otherwise blank |
| Stories row on the home feed | JS hides blocks above the first post that carry story markers (ring `canvas`, `/stories/` links, "Story" labels); blocks with navigation are searched inside so the mobile top bar stays |
| Story viewer (`/stories/...`) | Whole page hidden; Back exits |
| "Suggested for you" and "Sponsored" posts | JS text match |
| Suggestion sidebar and in-feed account carousels | JS text match + `/explore/people/` link |
| Recommendations after "You're all caught up" | JS hides everything after the marker |

## Limits

- Search results (`/explore/search/...`) are not filtered: what you search for is shown.
- English UI only. Add translated labels to `SUGGESTION_LABELS` and `CAUGHT_UP` in `content.js`.
- Reels from followed accounts are hidden.
- Home redirects to the chronological Following feed (`/?variant=following`, undocumented) from a bare `/`, on a fresh load or a Home-link click, once the logged-in UI is present. Any click on "Log out" suspends all redirects for 60 s (`LOGOUT_QUIET_MS`), so logout is never interrupted. `FORCE_FOLLOWING_FEED = false` keeps the ranked feed.

## Develop

Load `manifest.json` from `about:debugging#/runtime/this-firefox`. After edits, click Reload there, then reload Instagram.

## Release

1. Bump `version` in `manifest.json` (AMO rejects a reused version).
2. Run `./build.sh`.
3. Upload the zip at addons.mozilla.org/developers as a new version.

The Firefox ID `supreme-focus@dopeaminefiend` is permanent once published; changing it creates a separate add-on.
