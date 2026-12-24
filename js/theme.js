// Runs before the page is drawn, so a dark planner never flashes white. The choice belongs to this device, not to the backup.
{
  const KEY = 'planner-theme', root = document.documentElement;
  const put = dark => { if (dark) root.dataset.theme = 'dark'; else delete root.dataset.theme; document.querySelector('meta[name=theme-color]').content = dark ? '#191B29' : '#FAF7F2'; };
  try { put(localStorage.getItem(KEY) === 'dark'); } catch { /* storage is off: stay light */ }
  window.plannerTheme = { get dark() { return root.dataset.theme === 'dark'; }, set(dark) { put(dark); try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch { /* lasts until the app closes */ } } };
}
