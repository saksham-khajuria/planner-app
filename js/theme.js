// Runs before the page is drawn, so a dark planner never flashes white. The choice belongs to this device, not to the backup.
{
  const KEY = 'planner-theme', LOOK = 'planner-look', root = document.documentElement; let dark = false, hero = false;
  const put = () => { if (hero || dark) root.dataset.theme = hero ? 'hero' : 'dark'; else delete root.dataset.theme;
    // A new tag, not a changed one: the phone's status bar does not always notice a change.
    const old = document.querySelector('meta[name=theme-color]'), m = document.createElement('meta'); m.name = 'theme-color'; m.content = hero ? '#E3C3DC' : dark ? '#170E2B' : '#FBF6F4'; old.replaceWith(m); };
  try { dark = localStorage.getItem(KEY) === 'dark'; hero = localStorage.getItem(LOOK) === 'hero'; } catch { /* storage is off: stay light */ }
  if (hero || dark) put();
  const keep = (k, v) => { put(); try { localStorage.setItem(k, v); } catch { /* lasts until the app closes */ } };
  // Two looks: the climb, light or dark, and the hero, which has one mode.
  window.plannerTheme = { get dark() { return dark; }, get hero() { return hero; }, set(v) { dark = v; keep(KEY, dark ? 'dark' : 'light'); }, look(v) { hero = v === 'hero'; keep(LOOK, hero ? 'hero' : 'climb'); } };
  // The laptop layout, on wide windows only. It can be switched off, and that is remembered on this device.
  const VIEW = 'planner-view', room = matchMedia('(min-width:1000px)'); let phone = false;
  try { phone = localStorage.getItem(VIEW) === 'phone'; } catch { /* storage is off: use the width */ }
  const fit = () => { if (room.matches && !phone) root.dataset.view = 'wide'; else delete root.dataset.view; };
  fit(); room.addEventListener('change', () => { fit(); window.plannerView.changed(); });
  window.plannerView = { get room() { return room.matches; }, get wide() { return root.dataset.view === 'wide'; }, changed() {}, set(wide) { phone = !wide; try { localStorage.setItem(VIEW, wide ? 'wide' : 'phone'); } catch { /* lasts until the app closes */ } fit(); this.changed(); } };
}
