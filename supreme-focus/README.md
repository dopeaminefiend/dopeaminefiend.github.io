# Supreme Focus

Firefox add-on. Keeps posts from accounts you follow on instagram.com; removes Stories, Reels, Explore and recommended content.

## Files

| File | Role |
|---|---|
| `manifest.json` | Add-on definition, icons, Firefox ID |
| `content.css` | Hides links and feed reels by `href`; blanks `/explore/` and Reels pages |
| `content.js` | Following-feed redirect; hides suggested/sponsored posts, suggestion panels, post-"caught up" recommendations |
| `icons/icon.svg` | Icon source; `icon-*.png` are renders of it |
| `build.sh` | Builds `../releases/supreme-focus-<version>.zip` for upload |
| `LISTING.md` | Copy for the addons.mozilla.org listing |

## What is hidden

| Target | Method |
|---|---|
| Reels link (sidebar, mobile bar), profile Reels tabs | CSS on `href` |
| Explore link (desktop) | CSS on `href` + icon label "Explore"; the mobile Search button shares the `/explore/` link and stays |
| Reels inside the home feed | CSS: `article:has(a[href*="/reel/"])` |
| `/reels/`, `/reel/...` pages | `<main>` hidden |
| `/explore/` page | Recommendation grid hidden; search bar kept when the page has one (mobile layout), otherwise blank |
| Ranked home feed and stories row | Redirect to `/?variant=following` from a bare `/` (no query string), on a fresh load or a Home-link click, and only once the logged-in UI (Messages link) is present. Logged-out pages, login forms and other in-page moves to `/` (logout) are never redirected. Instagram's Following view has no stories row |
| "Suggested for you" and "Sponsored" posts | JS text match |
| Suggestion sidebar and in-feed account carousels | JS text match + `/explore/people/` link |
| Recommendations after "You're all caught up" | JS hides everything after the marker |

## Limits

- Search results (`/explore/search/...`) are not filtered: what you search for is shown.
- English UI only. Add translated labels to `SUGGESTION_LABELS` and `CAUGHT_UP` in `content.js`.
- Reels from followed accounts are hidden.
- `?variant=following` is undocumented. If Instagram drops it, the redirect stops after one attempt and the text filters still apply. Disable with `FORCE_FOLLOWING_FEED = false`.

## Develop

Load `manifest.json` from `about:debugging#/runtime/this-firefox`. After edits, click Reload there, then reload Instagram.

## Release

1. Bump `version` in `manifest.json` (AMO rejects a reused version).
2. Run `./build.sh`.
3. Upload the zip at addons.mozilla.org/developers as a new version.

The Firefox ID `supreme-focus@dopeaminefiend` is permanent once published; changing it creates a separate add-on.
