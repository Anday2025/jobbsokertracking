// Apply the saved theme before CSS and body render to avoid a theme flash.
(() => {
  let theme = 'dark';
  try {
    if (localStorage.getItem('theme') === 'light') theme = 'light';
  } catch {
    // Storage can be unavailable in private or restricted browser contexts.
  }
  document.documentElement.dataset.theme = theme;
})();
