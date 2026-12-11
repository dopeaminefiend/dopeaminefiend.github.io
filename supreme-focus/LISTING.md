# addons.mozilla.org listing copy

Paste these into the submission form.

**Name:** Supreme Focus

**Add-on URL slug:** supreme-focus

**Summary** (250 char max):
Instagram without the slot machine. Hides Reels, Stories, Explore, suggested posts, sponsored posts and the endless recommendations after "You're all caught up". Keeps posts from people you follow.

**Description:**
Supreme Focus strips Instagram on the web down to the people you chose to follow.

Removed:
- Stories: the stories row and the story viewer
- Reels: scrolling from a video into other reels, the Reels tab, Reels on profiles, and reels inside your feed
- Explore tab and its recommendation grid (search still works)
- "Suggested for you" posts, accounts and sidebar panel
- Sponsored posts
- The bottomless stream of recommended posts after "You're all caught up"

Kept:
- Posts from accounts you follow, newest first (Following feed)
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
Content script only, no remote code, no network requests, no build step: the uploaded files are the source. Rules hide elements by link href and visible English labels, and hide the stories row above the first post. The home page redirects to Instagram's own Following feed ("/?variant=following") once a logged-in page is present; redirects are suspended for 60 seconds after any click on "Log out". Testing requires an Instagram account; no test account is provided.
