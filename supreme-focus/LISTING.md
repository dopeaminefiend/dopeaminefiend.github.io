# addons.mozilla.org listing copy

Paste these into the submission form.

**Name:** Supreme Focus

**Add-on URL slug:** supreme-focus

**Summary** (250 char max):
Instagram without the slot machine. Hides Reels, Explore, suggested posts, sponsored posts, posts from accounts you don't follow and the endless recommendations after "You're all caught up". Shows posts from people you follow, newest first.

**Description:**
Supreme Focus strips Instagram on the web down to the people you chose to follow.

Removed:
- Posts from accounts you don't follow, including ones that only appear because they tag someone you follow
- Reels: scrolling from a video into other reels, the Reels tab, Reels on profiles, and reels inside your feed
- Explore tab and its recommendation grid (search still works)
- "Suggested for you" posts, accounts and sidebar panel
- Sponsored posts
- The bottomless stream of recommended posts after "You're all caught up"

Kept:
- Posts from accounts you follow, newest first (Instagram's Following feed)
- Stories, in Instagram's "For you" view

Everything hidden in the feed is replaced by a small "Hidden by Supreme Focus" row, so you always know something was removed.
- Messages, profiles, search, notifications

No settings, no account, no data collected. Everything runs locally in your browser.

Notes:
- Works with Instagram's English interface. Other languages are not filtered yet.
- Reels posted by accounts you follow are hidden too.
- Supreme Focus is not affiliated with or endorsed by Instagram or Meta.

**Categories:** Social & Communication

**Tags:** instagram, focus, productivity, distraction, reels

**Support email / site:** your choice (optional)

**Privacy policy:** not needed; the add-on declares no data collection.

**Notes to reviewer:**
Content script only, no remote code, no network requests, no build step: the uploaded files are the source. Rules hide elements by link href and visible English labels, and hide posts whose header shows a "Follow" button (author not followed). The home page redirects to Instagram's own Following feed ("/?variant=following") once a logged-in page is present; redirects are suspended for 60 seconds after any click on "Log out". Hidden items are collapsed with CSS pseudo-elements; no nodes are inserted. Testing requires an Instagram account; no test account is provided.
