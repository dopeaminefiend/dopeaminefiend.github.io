# Instagram Focus (Firefox)

Content script that hides on instagram.com:

- Reels link (`a[href="/reels/"]`) in sidebar and mobile bottom bar
- Explore link (`a[href="/explore/"]`)
- Home feed: `<main>` is hidden on `/`, so posts, stories and suggestions never render and infinite scroll stops loading
- Direct visits to `/explore/` and `/reels/...` are blanked the same way

Untouched: profiles, DMs, search, notifications, hashtag pages (`/explore/tags/...`), single posts (`/p/...`).

## Mechanism

- `content.css` is injected at `document_start`, so nothing flashes before hiding.
- Selectors key on `href` and `role`, not Instagram's obfuscated class names, which change frequently.
- Instagram is a single-page app. `content.js` polls `location.pathname` every 250 ms and writes the route to `<html data-igf-route="...">`; CSS rules gate on that attribute.
- `:has()` collapses each link's direct wrapper. Requires Firefox 121+; manifest sets 128.

## Install (temporary, for development)

1. Open `about:debugging#/runtime/this-firefox`
2. Load Temporary Add-on, select `manifest.json`
3. Reload instagram.com

If nothing is hidden, open `about:addons`, select the extension, Permissions tab, and enable access to instagram.com (MV3 treats host access as user-grantable).

Temporary add-ons are removed on browser restart. Permanent install requires signing: zip the folder contents and submit to addons.mozilla.org as unlisted, or use Firefox Developer Edition / Nightly with `xpinstall.signatures.required` set to `false`.

## Adjusting

- Keep stories but hide posts: replace the home rule with `html[data-igf-route="home"] main[role="main"] article`. Expect background post fetching to continue, since the scroll sentinel stays visible.
- Remove the overlay text: delete the `body::after` block.
