// Runs before the first paint (a plain file, because the production CSP blocks
// inline scripts). It decides whether the preloader in index.html shows: not on
// the admin pages, and not for people who ask for reduced motion. After the first
// page of a visit it runs short. The app takes it from there
// (client/src/lib/preloader.ts).
(function () {
  var html = document.documentElement;
  var admin = /^\/admin(\/|$)/.test(window.location.pathname);
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (admin || reduce) return;
  html.classList.add('is-intro');
  try {
    if (sessionStorage.getItem('gc-visited')) html.classList.add('is-intro-fast');
    sessionStorage.setItem('gc-visited', '1');
  } catch (e) {
    // Storage blocked: always the full version.
  }
})();
