# Instagram Focus (Firefox)

Keeps posts and stories from accounts you follow. Removes Reels and recommended content.

## What is hidden

| Target | Method |
|---|---|
| Reels link (sidebar, mobile bar), profile Reels tabs | CSS on `href` |
| Explore link | CSS on `href` |
| Reels inside the home feed | CSS: `article:has(a[href*="/reel/"])` |
| `/reels/`, `/reel/...`, `/explore/` pages | `<main>` hidden on those routes |
| Ranked home feed | Home redirects to `/?variant=following` (followed accounts, chronological) |
| "Suggested for you" posts, "Sponsored" posts | JS text match, hides the post |
| "Suggested for you" sidebar panel and in-feed account carousels | JS text match + `/explore/people/` link, hides the block |
| Recommended posts after "You're all caught up" | JS hides everything after the marker, including the infinite-scroll loader |

Untouched: stories, followed posts, profiles, DMs, search, notifications, hashtag pages, single posts (`/p/...`).

## Mechanism

- Selectors key on `href`, `role` and visible labels, not Instagram's obfuscated class names.
- Instagram is a single-page app. `content.js` polls the URL and writes the route to `<html data-igf-route>`; a MutationObserver re-scans the feed as posts load.
- "Recommended" blocks are found by climbing from a label to the largest ancestor that holds no followed post, so the filter adapts to layout changes.

## Limits

- Text matching is English only. Other UI languages: add the translated labels to `SUGGESTION_LABELS` and `CAUGHT_UP` in `content.js`.
- Reels posted by accounts you follow are also hidden, since they are reels.
- `?variant=following` is an Instagram URL parameter, not a documented API. If Instagram drops it, the redirect stops after one attempt (loop guard) and the text filters still apply. Disable with `FORCE_FOLLOWING_FEED = false`.

## Install (temporary, for development)

1. Open `about:debugging#/runtime/this-firefox`
2. Load Temporary Add-on, select `manifest.json`
3. Reload instagram.com

If nothing is hidden: `about:addons`, the extension, Permissions tab, enable instagram.com access.

Temporary add-ons are removed on restart. Permanent install requires signing via addons.mozilla.org (unlisted is enough).
