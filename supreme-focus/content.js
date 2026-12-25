"use strict";

// Redirect home to Instagram's "Following" feed (chronological). Off:
// Instagram draws that view without a stories row. Home keeps stories, and
// posts by accounts you don't follow are filtered out below. Instagram's own
// "Following" toggle still switches to the chronological view.
const FORCE_FOLLOWING_FEED = false;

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
// Instagram shows a "Follow" button in a post's header only when you don't
// follow its author. Matched within the top HEADER_PX of the post, so a
// "Follow" in a caption or comment doesn't count.
const FOLLOW_LABEL = "Follow";
const HEADER_PX = 90;

// ---------------------------------------------------------------- routing

// Instagram is a single-page app. Content scripts run in an isolated world and
// cannot observe the page's history.pushState calls, so the route is polled.
function routeFor(pathname) {
  if (pathname === "/") return "home";
  if (pathname === "/explore/" || pathname === "/explore") return "explore";
  if (pathname.startsWith("/reels/") || /^\/([^/]+\/)?reel\//.test(pathname)) return "reels";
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
  if (route !== "reels") return;
  for (const m of document.querySelectorAll("video, audio")) if (!m.paused) m.pause();
}

function onRoute() {
  // documentElement can still be null this early at document_start.
  if (!document.documentElement) return;
  if (location.pathname + location.search === currentPath) return;
  const fullLoad = currentPath === null;
  currentPath = location.pathname + location.search;
  document.documentElement.removeAttribute("data-sf-search-ready");
  document.documentElement.setAttribute("data-sf-route", routeAttr(fullLoad));
  maybeForceFollowing(fullLoad);
  // Recompute at once rather than after the debounce, so marks from the
  // previous page don't linger on reused nodes.
  scan();
}

// ---------------------------------------------------------------- feed filter

// Each scan computes the full set of elements to hide, then diffs it against
// the marks already on the page: unchanged nodes are not touched, so layout
// only moves when something actually starts or stops being hidden.
// "label": collapsed to a "Hidden by Supreme Focus" row.
// "silent": collapsed to nothing (the loader after "You're all caught up",
// so it can't keep triggering infinite scroll).
let pending = new Map();

function hide(el, mode = "label") {
  if (el) pending.set(el, mode);
}

function applyHides() {
  for (const el of document.querySelectorAll("[data-sf-hide]")) {
    if (!pending.has(el)) el.removeAttribute("data-sf-hide");
  }
  for (const [el, mode] of pending) {
    // A container that holds a post is never hidden; its posts are judged one by one.
    if (el.tagName !== "ARTICLE" && el.querySelector("article")) continue;
    if (el.getAttribute("data-sf-hide") !== mode) el.setAttribute("data-sf-hide", mode);
  }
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

// True for content that sits above the first post (stories row, feed header).
// It is never modified, so the stories row and the scroll position stay put.
// An element already hidden has no layout, so it keeps its mark.
function aboveFeed(el, first) {
  if (el.hasAttribute("data-sf-hide")) return false;
  return el.getBoundingClientRect().bottom <= first.getBoundingClientRect().top + 1;
}

// Everything after el in document order, up to main: posts are hidden one by
// one, and blocks without posts (headings, the loader) as a whole.
function hideAfter(el, main) {
  const mark = (node) => {
    if (node.tagName === "ARTICLE" || !node.querySelector("article")) hide(node, "silent");
    else for (const child of node.children) mark(child);
  };
  for (let node = el; node && node !== main; node = node.parentElement) {
    for (let sib = node.nextElementSibling; sib; sib = sib.nextElementSibling) mark(sib);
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

// Posts whose author you don't follow, including ones that only reach your
// feed because they tag or collaborate with someone you follow.
function hideUnfollowedAuthors(main) {
  for (const el of textMatches(main, (t) => t === FOLLOW_LABEL)) {
    const article = el.closest("article");
    if (!article || !el.closest('button, [role="button"]')) continue;
    if (article.hasAttribute("data-sf-hide")) {
      hide(article, article.getAttribute("data-sf-hide"));
    } else if (el.getBoundingClientRect().top - article.getBoundingClientRect().top < HEADER_PX) {
      hide(article);
    }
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

function scanHome(main) {
  const first = main.querySelector("article");
  if (!first) return;

  // Suggested and sponsored posts, plus suggestion blocks outside posts
  // (right-hand "Suggested for you" panel, in-feed account carousels).
  for (const el of textMatches(main, (t) => SUGGESTION_LABELS.has(t))) {
    const target = el.closest("article") || blockWithoutPosts(el, main);
    if (!aboveFeed(target, first)) hide(target);
  }
  for (const link of main.querySelectorAll('a[href="/explore/people/"]')) {
    const target = blockWithoutPosts(link, main);
    if (!aboveFeed(target, first)) hide(target);
  }

  hideUnfollowedAuthors(main);

  // After "You're all caught up" Instagram appends endless recommended posts.
  // Hiding the loader after the marker also stops infinite scroll.
  const [marker] = textMatches(main, (t) => CAUGHT_UP.test(t));
  if (marker) hideAfter(blockWithoutPosts(marker, main), main);
}

function scan() {
  pending = new Map();
  const route = routeFor(location.pathname);
  const main = document.querySelector('main[role="main"]');
  if (main && route === "explore") scanExplore(main);
  if (main && route === "home") scanHome(main);
  applyHides();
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
