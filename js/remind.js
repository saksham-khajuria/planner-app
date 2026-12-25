// What to send a notification about, and when. Pure rules: the page uses them for the settings, and the sender in Supabase for the rest.
// Times here are minutes on the person's own clock, so a day is always 1440 of them.
import { addDays, dayOf, eventsOn, isTime, nextUp, scheduleFor, tabItems } from './logic.js';

// sum: a summary in the morning. am, pm: the hours nudges may come between. gap: hours between nudges, 0 for none. lead: minutes before something with a time.
export const NOTIFY = { sum: true, am: '08:00', pm: '22:00', gap: 4, lead: 5 };
export const GAPS = [0, 2, 3, 4, 6], LEADS = [0, 5, 10, 15, 30, 60];
export function tidyNotify(v) {
  const o = v && typeof v === 'object' ? v : {}, pick = (l, k) => (l.includes(o[k]) ? o[k] : NOTIFY[k]);
  return { sum: o.sum !== false, am: isTime(o.am) ? o.am : NOTIFY.am, pm: isTime(o.pm) ? o.pm : NOTIFY.pm, gap: pick(GAPS, 'gap'), lead: pick(LEADS, 'lead') };
}

const minOf = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), dayMin = d => Date.parse(`${d}T00:00Z`) / 6e4;
export const wallDate = min => new Date(min * 6e4).toISOString().slice(0, 10), wallTime = min => new Date(min * 6e4).toISOString().slice(11, 16);
const say12 = t => `${+t.slice(0, 2) % 12 || 12}:${t.slice(3, 5)} ${+t.slice(0, 2) < 12 ? 'AM' : 'PM'}`;
const things = n => `${n} thing${n === 1 ? '' : 's'}`;
// The clock in a time zone, and back again. The second try settles days when the clocks change.
export function wallNow(tz, ms) {
  let f; const o = { hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' };
  try { f = new Intl.DateTimeFormat('en-US', { ...o, timeZone: tz || 'UTC' }); } catch { f = new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }); }
  const p = Object.fromEntries(f.formatToParts(ms).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) / 6e4;
}
export function wallToMs(tz, min) { let ms = min * 6e4; for (let i = 0; i < 2; i++) ms += (min - wallNow(tz, ms)) * 6e4; return ms; }

// Everything on a day that has a time and is not done.
const timedOn = (S, d) => [...eventsOn(S, d).map(x => ({ x, at: x.time })), ...S.items.filter(x => x.kind === 'todo' && x.at && dayOf(x) === d).map(x => ({ x, at: x.at })), ...scheduleFor(S, d, d).map(x => ({ x, at: x.time, slot: true }))].filter(k => isTime(k.at) && !k.x.done).sort((a, b) => a.at.localeCompare(b.at));
// What the day still asks for, best first. Something with a later time waits for its own reminder.
function openOn(S, d, at, all) {
  const due = new Set(S.tabs.flatMap(t => tabItems(S, t, d, d)).filter(i => !i.on && ['todo', 'rhythm'].includes(i.kind)).map(i => i.x));
  return nextUp(S, d, at).filter(k => due.has(k.id) && (all || !k.item.at || dayOf(k.item) !== d || k.item.at <= at)).map(k => k.item);
}
function summary(S, d, at) {
  const timed = timedOn(S, d).filter(k => !k.slot && k.at >= at), has = new Set(timed.map(k => k.x.id)), rest = [...eventsOn(S, d).filter(x => !x.done && !x.time), ...openOn(S, d, at, true)].filter(x => !has.has(x.id));
  const l = [...timed.map(k => `${say12(k.at)} ${k.x.title}`), ...rest.map(x => x.title)]; if (!l.length) return null;
  return { title: `Today: ${things(l.length)}`, body: [...l.slice(0, 4), ...(l.length > 4 ? [`and ${l.length - 4} more`] : [])].join('\n'), hidden: `${things(l.length)} today` };
}
function nudge(S, d, at) {
  const l = openOn(S, d, at); if (!l.length) return null;
  return { title: `Next: ${l[0].title}`, body: l.length > 1 ? `and ${l.length - 1} more open today` : 'The last one for today', hidden: `${things(l.length)} open today` };
}
// All of a day's notifications: { key, at, until, text(now) }. `until` is when it is too late to be of use. text gives null when there is nothing to say.
export function remindersOn(S, d) {
  const c = tidyNotify(S.settings?.notify), o = dayMin(d), am = o + minOf(c.am), pm = o + minOf(c.pm), out = [];
  if (c.sum) out.push({ key: `${d}|sum`, at: am, until: am + 120, text: n => summary(S, d, wallTime(n)) });
  if (c.gap) for (let t = am + c.gap * 60; t < pm; t += c.gap * 60) out.push({ key: `${d}|nudge|${wallTime(t)}`, at: t, until: t + 45, text: n => nudge(S, d, wallTime(n)) });
  for (const { x, at, slot } of timedOn(S, d)) {
    const t = o + minOf(at), key = `${x.id}|${d}|${at}`, tag = x.id;
    if (c.lead && !slot) out.push({ key: `${key}|soon`, at: t - c.lead, until: t, tag, text: n => ({ title: x.title, body: `In ${t - n} minute${t - n === 1 ? '' : 's'}, at ${say12(at)}`, hidden: `Something at ${say12(at)}` }) });
    out.push({ key: `${key}|now`, at: t, until: t + 5, tag, text: () => ({ title: x.title, body: `Now, ${say12(at)}`, hidden: `Something now, ${say12(at)}` }) });
  }
  return out;
}
// What to send at this minute, and the next minute worth looking at. `since`: nothing from before notifications were turned on.
export function dueNow(S, now, since = -Infinity) {
  const d = wallDate(now), l = [d, addDays(d, 1)].flatMap(k => remindersOn(S, k));
  return { send: l.filter(r => r.at <= now && now < r.until && r.at >= since).sort((a, b) => a.at - b.at), next: l.reduce((m, r) => (r.at > now && r.at < m ? r.at : m), now + 1440) };
}
