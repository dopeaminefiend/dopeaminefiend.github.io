"use strict";

// Load the "Following" home feed: followed accounts only, chronological,
// no suggested posts. Set to false to keep Instagram's default ranked feed.
const FORCE_FOLLOWING_FEED = true;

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
  return "other";
}

function maybeForceFollowing() {
  if (!FORCE_FOLLOWING_FEED || location.pathname !== "/") return;
  if (new URLSearchParams(location.search).get("variant") === "following") return;
  // Loop guard: if Instagram strips the parameter, give up instead of reloading forever.
  const last = Number(sessionStorage.getItem("igf-redirect") || 0);
  if (Date.now() - last < 10000) return;
  sessionStorage.setItem("igf-redirect", String(Date.now()));
  location.replace("/?variant=following");
}

let currentPath = null;

function onRoute() {
  // documentElement can still be null this early at document_start.
  if (!document.documentElement) return;
  if (location.pathname + location.search === currentPath) return;
  currentPath = location.pathname + location.search;
  document.documentElement.setAttribute("data-igf-route", routeFor(location.pathname));
  maybeForceFollowing();
  scheduleScan();
}

// ---------------------------------------------------------------- feed filter

function hide(el) {
  if (el && !el.hasAttribute("data-igf-hide")) el.setAttribute("data-igf-hide", "");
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

function scan() {
  if (routeFor(location.pathname) !== "home") return;
  const main = document.querySelector('main[role="main"]');
  if (!main || !main.querySelector("article")) return;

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
setInterval(onRoute, 250);
new MutationObserver(() => {
  onRoute();
  scheduleScan();
}).observe(document, { childList: true, subtree: true });
