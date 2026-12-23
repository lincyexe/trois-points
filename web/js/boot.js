// Runs synchronously in <head> before first paint (external file, CSP-safe).
(function () {
  var d = document.documentElement;
  d.classList.add('js');

  var theme = null;
  try { theme = localStorage.getItem('lincy.theme'); } catch (e) { /* ignore */ }
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  d.setAttribute('data-theme', theme);

  var meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0A0A0A' : '#FFFFFF');

  var q = new URLSearchParams(location.search).get('lang');
  var lang = q === 'fr' || q === 'en' ? q : null;
  if (!lang) {
    try { lang = localStorage.getItem('lincy.lang'); } catch (e) { /* ignore */ }
  }
  if (lang !== 'fr' && lang !== 'en') {
    lang = (navigator.language || 'fr').toLowerCase().indexOf('fr') === 0 ? 'fr' : 'en';
  }
  d.setAttribute('lang', lang);
})();
