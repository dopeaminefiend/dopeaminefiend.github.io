# Supreme Focus: test version

Thanks for testing. Supreme Focus is a Firefox add-on that cleans up Instagram on the web. It shows posts from people you follow, newest first, and hides Reels, Explore, suggested posts, ads and posts from accounts you don't follow.

This is a test copy. It installs in about 2 minutes, and **it removes itself when you close Firefox**. To test again later, repeat the install steps.

## What you need

- A computer (Windows, Mac or Linux). Phones are not supported yet.
- Firefox, version 140 or newer. To check, open the menu ☰ > Help > About Firefox.
- An Instagram account, with Instagram set to English.

## Install

1. **Download the add-on.** Open this link in Firefox. It downloads one file; don't unzip it.
   https://github.com/dopeaminefiend/dopeaminefiend.github.io/raw/claude/pensive-einstein-ze6o1v/releases/supreme-focus-1.0.11.zip
2. **Open the debugging page.** Copy this into the Firefox address bar and press Enter:
   `about:debugging#/runtime/this-firefox`
3. **Load it.** Click **Load Temporary Add-on...**, then select the file you downloaded (`supreme-focus-1.0.11.zip`, usually in your Downloads folder).
4. **Check it loaded.** "Supreme Focus 1.0.11" appears under Temporary Extensions, with a small Buddha face icon.
5. **Allow it on Instagram.** Type `about:addons` in the address bar and click **Supreme Focus**, then the **Permissions** tab. Make sure instagram.com access is on.
6. **Open Instagram.** Go to instagram.com. If it was already open, reload the page.

The page you're on in step 2 may say things like "debugging" or show warnings about temporary add-ons. That's normal for test versions.

## What you should see

- No Reels or Explore button in the menu.
- The address changes to `instagram.com/?variant=following` (Instagram's Following feed, newest first).
- No stories row there: Instagram doesn't show stories in that view. Its "For you" switch at the top shows them.
- Where something was removed, a thin row with a crossed-out eye and "Hidden by Supreme Focus" (black in light mode, white in dark mode).
- Only posts from accounts you follow. No "Suggested for you" posts, no "Sponsored" posts, and no posts by strangers that tag someone you follow.
- Nothing more below "You're all caught up".

## Please try

Tick off what works and note anything that doesn't:

- [ ] Scroll the feed for a few minutes: posts should stay in date order, and the page should never jump to the top or go blank
- [ ] Click a video in the feed, then try to scroll to the next video (you should get a blank "Hidden by Supreme Focus" screen; the Back button returns you)
- [ ] Search for an account and open its profile
- [ ] Open your messages and send one
- [ ] Open a post someone sent you in messages
- [ ] Click the Home icon
- [ ] Switch to Instagram's Following view (the arrow/menu at the top of the feed) and check posts appear without refreshing
- [ ] Switch to "For you" and open a story
- [ ] Log out, then log back in
- [ ] Try it in a narrow window (drag the Firefox window small), which shows the mobile layout

## Reporting a bug

Send me:

1. **What you did and what happened**, for example "clicked Home, page reloaded twice".
2. **A screenshot**, if something looks wrong.
3. **The address** in the address bar when it happened.
4. **Your setup:** Windows, Mac or Linux, and your Firefox version.

**Error messages (optional, helps a lot):** press **Ctrl+Shift+J** (Mac: **Cmd+Shift+J**). A window called Browser Console opens. If anything red mentions Supreme Focus or `content.js`, screenshot it.

**Check it's the add-on:** turn Supreme Focus off in `about:addons` and try again. If the problem still happens, it's Instagram, not the add-on. Tell me either way.

## Getting a newer version

When I send a new link:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Remove** under Supreme Focus.
3. Repeat the install steps with the new file.

## Removing it

Close Firefox; test versions are removed automatically. To remove it sooner, click **Remove** under Supreme Focus on `about:debugging#/runtime/this-firefox`.
