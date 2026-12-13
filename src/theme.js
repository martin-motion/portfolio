(() => {
  const storageKey = 'martinmotion-theme';
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme) {
    root.dataset.theme = theme;
    themeColor.content = theme === 'light' ? '#fff' : '#141413';
  }

  let savedTheme;
  try {
    savedTheme = localStorage.getItem(storageKey);
  } catch {
    // Theme choices remain available for the current page if storage is blocked.
  }
  applyTheme(savedTheme === 'light' ? 'light' : 'dark');

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('[data-theme-toggle]');
    if (!toggle) return;

    toggle.setAttribute('aria-pressed', String(root.dataset.theme === 'light'));
    toggle.addEventListener('click', () => {
      const theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      applyTheme(theme);
      toggle.setAttribute('aria-pressed', String(theme === 'light'));
      try {
        localStorage.setItem(storageKey, theme);
      } catch {
        // The current page still uses the selected theme.
      }
    });
  }, { once: true });
})();
