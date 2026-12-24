// Runs before the page is drawn, so a dark planner never flashes white. The choice belongs to this device, not to the backup.
{
  const KEY = 'planner-theme', root = document.documentElement;
  const put = dark => { if (dark) root.dataset.theme = 'dark'; else delete root.dataset.theme; 
    // A new tag, not a changed one: the phone's status bar does not always notice a change.
    const old = document.querySelector('meta[name=theme-color]'), m = document.createElement('meta'); m.name = 'theme-color'; m.content = dark ? '#170E2B' : '#FBF6F4'; old.replaceWith(m); };
  try { put(localStorage.getItem(KEY) === 'dark'); } catch { /* storage is off: stay light */ }
  window.plannerTheme = { get dark() { return root.dataset.theme === 'dark'; }, set(dark) { put(dark); try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch { /* lasts until the app closes */ } } };
  // The laptop layout, on wide windows only. It can be switched off, and that is remembered on this device.
  const VIEW = 'planner-view', room = matchMedia('(min-width:1000px)'); let phone = false;
  try { phone = localStorage.getItem(VIEW) === 'phone'; } catch { /* storage is off: use the width */ }
  const fit = () => { if (room.matches && !phone) root.dataset.view = 'wide'; else delete root.dataset.view; };
  fit(); room.addEventListener('change', () => { fit(); window.plannerView.changed(); });
  window.plannerView = { get room() { return room.matches; }, get wide() { return root.dataset.view === 'wide'; }, changed() {}, set(wide) { phone = !wide; try { localStorage.setItem(VIEW, wide ? 'wide' : 'phone'); } catch { /* lasts until the app closes */ } fit(); this.changed(); } };
}
