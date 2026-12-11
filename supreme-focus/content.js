"use strict";

// Redirect home to Instagram's "Following" feed: followed accounts only,
// chronological. Set to false to keep Instagram's ranked feed.
const FORCE_FOLLOWING_FEED = true;

// After any click on "Log out", every redirect is suspended for this long,
// so the extension can never interrupt or undo a logout.
const LOGOUT_QUIET_MS = 60000;
const LOGOUT_LABEL = /^log ?out\b/i;

// English UI strings. Other languages need their own entries.
const SUGGESTION_LABELS = new Set([
  "Suggested for you",
  "Suggested posts",
  "Suggested reels",
  "Sponsored",
]);
const CAUGHT_UP = /^you['’]re all caught up$/i;

// ---------------------------------------------------------------- routing

// Instagram is a single-page app. Content scripts run in an isolated world and
// cannot observe the page's history.pushState calls, so the route is polled.
function routeFor(pathname) {
  if (pathname === "/") return "home";
  if (pathname === "/explore/" || pathname === "/explore") return "explore";
  if (pathname.startsWith("/reels/") || /^\/([^/]+\/)?reel\//.test(pathname)) return "reels";
  if (pathname.startsWith("/stories/")) return "stories";
  return "other";
}

// Instagram also moves to "/" in-page during flows such as logout. Reloading
// there would abort the pending logout request, so in-page moves to "/" are
// redirected only when the user just clicked a Home link (sidebar icon, logo).
let homeClickAt = 0;
// Last click outside a pop-up dialog: a deliberate tap on a video in the
// feed or in messages. The "next" arrow inside the video pop-up does not count.
let pageClickAt = 0;
document.addEventListener("click", (e) => {
  if (!(e.target instanceof Element)) return;
  if (e.target.closest('a[href="/"]')) homeClickAt = Date.now();
  if (!e.target.closest('[role="dialog"]')) pageClickAt = Date.now();
  // Walk up a few levels: the label may sit in a span inside the button.
  for (let el = e.target, i = 0; el && i < 6; el = el.parentElement, i++) {
    if (LOGOUT_LABEL.test((el.textContent || "").trim()) && (el.textContent || "").trim().length < 60) {
      localStorage.setItem("sf-logout-at", String(Date.now()));
      document.documentElement.removeAttribute("data-sf-await-redirect");
      break;
    }
  }
}, true);

function inLogoutQuiet() {
  return Date.now() - Number(localStorage.getItem("sf-logout-at") || 0) < LOGOUT_QUIET_MS;
}

// The redirect is held until the page proves a logged-in session (Messages
// link present). A logged-out page, a login form or any query string on "/"
// (Instagram's own flags, e.g. after logout) cancels it.
let awaitSince = 0;

function maybeForceFollowing(fullLoad) {
  document.documentElement.removeAttribute("data-sf-await-redirect");
  if (!FORCE_FOLLOWING_FEED || location.pathname !== "/" || location.search !== "") return;
  if (!fullLoad && Date.now() - homeClickAt > 2000) return;
  if (inLogoutQuiet()) return;
  // Loop guard: if Instagram strips the parameter, give up instead of reloading forever.
  const last = Number(sessionStorage.getItem("sf-redirect") || 0);
  if (Date.now() - last < 10000) return;
  document.documentElement.setAttribute("data-sf-await-redirect", "");
  awaitSince = Date.now();
}

function checkRedirect() {
  const root = document.documentElement;
  if (!root || !root.hasAttribute("data-sf-await-redirect")) return;
  if (location.pathname !== "/" || location.search !== "" || inLogoutQuiet()) {
    root.removeAttribute("data-sf-await-redirect");
  } else if (document.querySelector('a[href^="/direct/"]')) {
    sessionStorage.setItem("sf-redirect", String(Date.now()));
    location.replace("/?variant=following");
  } else if (document.querySelector('input[name="password"], input[type="password"]') || Date.now() - awaitSince > 5000) {
    root.removeAttribute("data-sf-await-redirect");
  }
}

let currentPath = null;

// Reels: the one reel you open (by clicking it, or by loading its link) plays.
// Moving to any other reel from there (scrolling the pop-up, next arrow,
// autoplay) is blocked, as is the Reels tab itself.
let allowedReel = null;

function routeAttr(fullLoad) {
  const route = routeFor(location.pathname);
  if (route !== "reels") return route;
  const path = location.pathname;
  if (path === "/reels/" || path === "/reels") return "reels";
  if (path === allowedReel) return "reel";
  if (fullLoad || Date.now() - pageClickAt < 1500) {
    pageClickAt = 0; // One click opens one reel.
    allowedReel = path;
    return "reel";
  }
  return "reels";
}

// A hidden video keeps playing its sound, so blocked screens pause media.
function pauseBlockedMedia() {
  const route = document.documentElement && document.documentElement.getAttribute("data-sf-route");
  if (route !== "reels" && route !== "stories") return;
  for (const m of document.querySelectorAll("video, audio")) if (!m.paused) m.pause();
}

function onRoute() {
  // documentElement can still be null this early at document_start.
  if (!document.documentElement) return;
  if (location.pathname + location.search === currentPath) return;
  const fullLoad = currentPath === null;
  currentPath = location.pathname + location.search;
  // Reset flags from the previous page; Instagram may reuse layout elements.
  document.documentElement.removeAttribute("data-sf-search-ready");
  for (const el of document.querySelectorAll("[data-sf-hide]")) el.removeAttribute("data-sf-hide");
  document.documentElement.setAttribute("data-sf-route", routeAttr(fullLoad));
  maybeForceFollowing(fullLoad);
  scheduleScan();
}

// ---------------------------------------------------------------- feed filter

function hide(el) {
  if (el && !el.hasAttribute("data-sf-hide")) el.setAttribute("data-sf-hide", "");
}

// Largest ancestor of el, below main, that contains no feed post.
// Used for sidebars and suggestion carousels that sit beside real posts.
function blockWithoutPosts(el, main) {
  let node = el;
  while (node.parentElement && node.parentElement !== main && !node.parentElement.querySelector("article")) {
    node = node.parentElement;
  }
  return node;
}

// Hide everything that follows el in document order, up to main.
function hideAfter(el, main) {
  for (let node = el; node && node !== main; node = node.parentElement) {
    for (let sib = node.nextElementSibling; sib; sib = sib.nextElementSibling) hide(sib);
  }
}

function textMatches(main, test) {
  const out = [];
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.nodeValue.trim();
    if (t && t.length < 40 && test(t)) out.push(n.parentElement);
  }
  return out;
}

// Stories row: content above the first post that carries story markers
// (ring canvases, /stories/ links, "Story" labels). Blocks that also hold
// navigation (Messages, Home, notifications) are searched inside instead,
// so the mobile top bar survives.
const STORY_MARK = 'canvas, a[href^="/stories/"], [aria-label*="Story"], [aria-label*="story"]';
const NAV_MARK = 'a[href^="/direct/"], a[href="/"], a[href*="/notifications"], input';

function hideStories(el) {
  if (!el.querySelector(STORY_MARK) && !el.matches(STORY_MARK)) return;
  if (el.querySelector(NAV_MARK)) {
    for (const child of el.children) hideStories(child);
  } else {
    hide(el);
  }
}

function hideBefore(el, main) {
  for (let node = el; node && node !== main; node = node.parentElement) {
    for (let sib = node.previousElementSibling; sib; sib = sib.previousElementSibling) hideStories(sib);
  }
}

// Hide every sibling of el and of each of its ancestors, up to main,
// leaving el as the only visible content.
function isolate(el, main) {
  for (let node = el; node && node !== main; node = node.parentElement) {
    for (const sib of node.parentElement.children) if (sib !== node) hide(sib);
  }
}

const POST_LINK = 'a[href*="/p/"], a[href*="/reel/"]';

// On the mobile and narrow layouts, /explore/ is also the search page:
// keep its search bar, drop the recommendation grid.
function scanExplore(main) {
  const input = main.querySelector('input:not([type]), input[type="text"], input[type="search"]');
  if (!input) return; // No search bar in the page: it stays blank.
  let bar = input;
  while (bar.parentElement && bar.parentElement !== main && !bar.parentElement.querySelector(POST_LINK)) {
    bar = bar.parentElement;
  }
  isolate(bar, main);
  document.documentElement.setAttribute("data-sf-search-ready", "");
}

function scan() {
  const route = routeFor(location.pathname);
  const main = document.querySelector('main[role="main"]');
  if (!main) return;
  if (route === "explore") return scanExplore(main);
  if (route !== "home" || !main.querySelector("article")) return;

  hideBefore(main.querySelector("article"), main);

  // Suggested and sponsored posts, plus suggestion blocks outside posts
  // (right-hand "Suggested for you" panel, in-feed account carousels).
  for (const el of textMatches(main, (t) => SUGGESTION_LABELS.has(t))) {
    hide(el.closest("article") || blockWithoutPosts(el, main));
  }
  for (const link of main.querySelectorAll('a[href="/explore/people/"]')) {
    hide(blockWithoutPosts(link, main));
  }

  // After "You're all caught up" Instagram appends endless recommended posts.
  // Hiding everything after the marker also hides the infinite-scroll loader.
  const [marker] = textMatches(main, (t) => CAUGHT_UP.test(t));
  if (marker) hideAfter(blockWithoutPosts(marker, main), main);
}

let scanQueued = false;

function scheduleScan() {
  if (scanQueued) return;
  scanQueued = true;
  setTimeout(() => {
    scanQueued = false;
    scan();
  }, 150);
}

onRoute();
window.addEventListener("popstate", onRoute);
setInterval(() => {
  onRoute();
  pauseBlockedMedia();
  checkRedirect();
}, 250);
document.addEventListener("play", pauseBlockedMedia, true);
new MutationObserver(() => {
  onRoute();
  pauseBlockedMedia();
  checkRedirect();
  scheduleScan();
}).observe(document, { childList: true, subtree: true });
