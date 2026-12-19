# Supreme Focus

Firefox add-on. Shows posts from accounts you follow on instagram.com, newest first (Following feed); removes Reels, Explore, posts by accounts you don't follow and recommended content.

## Files

| File | Role |
|---|---|
| `manifest.json` | Add-on definition, icons, Firefox ID |
| `content.css` | Hides links and feed reels by `href`; blanks `/explore/` and Reels pages |
| `content.js` | Hides posts by unfollowed authors, suggested/sponsored posts, suggestion panels, post-"caught up" recommendations |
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
| Posts by accounts you don't follow (incl. posts that tag or collaborate with someone you follow) | JS: a "Follow" button within the top 90 px of the post (its header) |
| "Suggested for you" and "Sponsored" posts | JS text match |
| Suggestion sidebar and in-feed account carousels | JS text match + `/explore/people/` link |
| Recommendations after "You're all caught up" | JS hides everything after the marker |

Every scan computes the full set of elements to hide and diffs it against the marks on the page; unchanged nodes are not touched. Posts are hidden one by one: a container that holds an `<article>` is never marked, and CSS (`:not(:has(article))`) refuses to collapse one. Nothing above the first post (stories row, feed header) is modified.

Hidden items collapse to a 32 px row drawn with pseudo-elements, no inserted nodes: an eye-slash icon (CSS mask over `currentColor`) and "Hidden by Supreme Focus", black in light mode and white in dark mode (`prefers-color-scheme`). Items after "You're all caught up" collapse to nothing.

## Limits

- Search results (`/explore/search/...`) are not filtered: what you search for is shown.
- English UI only. Add translated labels to `SUGGESTION_LABELS`, `CAUGHT_UP` and `FOLLOW_LABEL` in `content.js`.
- A followed author's collaboration post that shows a "Follow" button for the other collaborator is hidden too.
- Reels from followed accounts are hidden.
- Home redirects to the chronological Following feed (`/?variant=following`, undocumented) from a bare `/`, on a fresh load or a Home-link click, once the logged-in UI is present. Instagram draws that view without a stories row; its "For you" toggle (an in-page move to `/`, never redirected) shows them. Any click on "Log out" suspends redirects for 60 s (`LOGOUT_QUIET_MS`). `FORCE_FOLLOWING_FEED = false` keeps the ranked feed with stories.

## Develop

Load `manifest.json` from `about:debugging#/runtime/this-firefox`. After edits, click Reload there, then reload Instagram.

## Release

1. Bump `version` in `manifest.json` (AMO rejects a reused version).
2. Run `./build.sh`.
3. Upload the zip at addons.mozilla.org/developers as a new version.

The Firefox ID `supreme-focus@dopeaminefiend` is permanent once published; changing it creates a separate add-on.
