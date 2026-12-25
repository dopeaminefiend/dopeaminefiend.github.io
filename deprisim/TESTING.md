# Deprisim 1.0.13: test version

Thanks for testing. Deprisim is a Firefox add-on that cleans up Instagram on the web. It keeps stories and posts from people you follow, and hides Reels, Explore, suggested posts, ads and posts from accounts you don't follow.

This is a test copy. It installs in about 2 minutes, and **it removes itself when you close Firefox**. To test again later, repeat the install steps.

## What's new in 1.0.13

- **New name: Deprisim** (was Supreme Focus). It installs as a separate add-on, so remove any Supreme Focus test copy first.
- **Stories are back** (since 1.0.12). Home stays on Instagram's normal feed, with the stories row at the top.
- **Feed order:** Instagram's own order. For newest first, use Instagram's Following switch at the top of the feed (no stories there; that's Instagram's design).
- **From 1.0.11:** steadier scrolling, and a "Hidden by Deprisim" label wherever something was removed.

## What you need

- A computer (Windows, Mac or Linux). Phones are not supported yet.
- Firefox, version 140 or newer. To check, open the menu ☰ > Help > About Firefox.
- An Instagram account, with Instagram set to English.

## Install

If you have an older test version loaded, remove it first: open `about:debugging#/runtime/this-firefox` and click **Remove** under Supreme Focus or Deprisim.

1. **Download the add-on.** Open this link in Firefox. It downloads one file; don't unzip it.
   https://github.com/dopeaminefiend/dopeaminefiend.github.io/raw/claude/pensive-einstein-ze6o1v/releases/deprisim-1.0.13.zip
2. **Open the debugging page.** Copy this into the Firefox address bar and press Enter:
   `about:debugging#/runtime/this-firefox`
3. **Load it.** Click **Load Temporary Add-on...**, then select the file you downloaded (`deprisim-1.0.13.zip`, usually in your Downloads folder).
4. **Check it loaded.** "Deprisim 1.0.13" appears under Temporary Extensions, with a small Buddha face icon. If it shows another number, remove that one and load the new file again.
5. **Allow it on Instagram.** Type `about:addons` in the address bar and click **Deprisim**, then the **Permissions** tab. Make sure instagram.com access is on.
6. **Open Instagram.** Go to instagram.com. If it was already open, close that tab and open a new one.

The page in step 2 may say things like "debugging" or show warnings about temporary add-ons. That's normal for test versions.

## What you should see

- **The stories row** at the top of the feed, as normal.
- **The address stays** `instagram.com/`.
- **No Reels or Explore button** in the menu.
- **Only posts from accounts you follow.** No "Suggested for you" posts, no "Sponsored" posts, and no posts by strangers that tag someone you follow.
- **A thin "Hidden by Deprisim" row** with a crossed-out eye wherever something was removed. It's black when your computer is in light mode and white in dark mode. It follows your computer's setting, not Instagram's.
- **Nothing more below "You're all caught up".**

## Please try

Tick off what works and note anything that doesn't.

**New in this version:**

- [ ] Open a story, and swipe or click through a few.
- [ ] Scroll the feed for at least 5 minutes. The page should never jump to the top or go blank.
- [ ] Check the "Hidden by Deprisim" rows look right: thin, centred, with the eye icon.
- [ ] Switch your computer between light and dark mode. The label should turn black or white to match.
- [ ] Use the switch at the top of the feed to go to Following, then back. Posts should appear each time without refreshing, and Following should be newest first.

**Still working from before:**

- [ ] Click a video in the feed, then try to scroll to the next video. You should get a blank screen with the eye icon and "Hidden by Deprisim"; the Back button returns you.
- [ ] Search for an account and open its profile.
- [ ] Open your messages and send one.
- [ ] Open a post someone sent you in messages.
- [ ] Click the Home icon.
- [ ] Log out, then log back in.
- [ ] Try it in a narrow window (drag the Firefox window small), which shows the mobile layout.

## Reporting a bug

Send me:

1. **What you did and what happened**, for example "scrolled for 2 minutes, page jumped to the top".
2. **A screenshot or screen recording**, if something looks wrong. For jumping or blank screens, a short recording helps most.
3. **The address** in the address bar when it happened.
4. **Your setup:** Windows, Mac or Linux, light or dark mode, your Firefox version, and the Deprisim version from `about:debugging`.

**Error messages (optional, helps a lot):** press **Ctrl+Shift+J** (Mac: **Cmd+Shift+J**). A window called Browser Console opens. If anything red mentions Deprisim or `content.js`, screenshot it.

**Check it's the add-on:** turn Deprisim off in `about:addons` and try again. If the problem still happens, it's Instagram, not the add-on. Tell me either way.

## Getting a newer version

When I send a new link:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Remove** under Deprisim.
3. Repeat the install steps with the new file.

## Removing it

Close Firefox; test versions are removed automatically. To remove it sooner, click **Remove** under Deprisim on `about:debugging#/runtime/this-firefox`.
