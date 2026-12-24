// Runs before the page is drawn, so a dark planner never flashes white. The choice belongs to this device, not to the backup.
{
  const KEY = 'planner-theme', LOOK = 'planner-look', root = document.documentElement; let dark = false, look = '';
  const BAR = { hero: '#E3C3DC', shade: '#C3D0C9' }, known = v => (Object.hasOwn(BAR, v) ? v : ''); // the drawn themes, and their status bar
  const put = () => { if (look || dark) root.dataset.theme = look || 'dark'; else delete root.dataset.theme;
    // A new tag, not a changed one: the phone's status bar does not always notice a change.
    const old = document.querySelector('meta[name=theme-color]'), m = document.createElement('meta'); m.name = 'theme-color'; m.content = BAR[look] || (dark ? '#170E2B' : '#FBF6F4'); old.replaceWith(m); };
  try { dark = localStorage.getItem(KEY) === 'dark'; look = known(localStorage.getItem(LOOK)); } catch { /* storage is off: stay light */ }
  if (look || dark) put();
  const keep = (k, v) => { put(); try { localStorage.setItem(k, v); } catch { /* lasts until the app closes */ } };
  // The climb is light or dark. The drawn themes have one mode each.
  window.plannerTheme = { get dark() { return dark; }, set(v) { dark = v; keep(KEY, dark ? 'dark' : 'light'); }, look(v) { look = known(v); keep(LOOK, look || 'climb'); } };
  // The laptop layout, on wide windows only. It can be switched off, and that is remembered on this device.
  const VIEW = 'planner-view', room = matchMedia('(min-width:1000px)'); let phone = false;
  try { phone = localStorage.getItem(VIEW) === 'phone'; } catch { /* storage is off: use the width */ }
  const fit = () => { if (room.matches && !phone) root.dataset.view = 'wide'; else delete root.dataset.view; };
  fit(); room.addEventListener('change', () => { fit(); window.plannerView.changed(); });
  window.plannerView = { get room() { return room.matches; }, get wide() { return root.dataset.view === 'wide'; }, changed() {}, set(wide) { phone = !wide; try { localStorage.setItem(VIEW, wide ? 'wide' : 'phone'); } catch { /* lasts until the app closes */ } fit(); this.changed(); } };
}
