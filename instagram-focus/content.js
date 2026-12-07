"use strict";

// Instagram is a single-page app. Content scripts run in an isolated world and
// cannot observe the page's history.pushState calls, so the route is polled.

function routeFor(pathname) {
  if (pathname === "/") return "home";
  if (pathname === "/explore/" || pathname === "/explore") return "explore";
  if (pathname.startsWith("/reels/")) return "reels";
  return "other";
}

let current = null;

function update() {
  const route = routeFor(location.pathname);
  if (route === current) return;
  current = route;
  document.documentElement.setAttribute("data-igf-route", route);
}

update();
window.addEventListener("popstate", update);
setInterval(update, 250);
