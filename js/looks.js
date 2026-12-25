// The drawn themes: what each one shows and says in the same places. Sisyphus is the default and lives in climb.js.
import * as h from './hero.js';
import * as s from './shade.js';

export const LOOKS = {
  hero: { name: 'Sidetrack', about: 'Does everything at once, then locks on to one thing.', banner: h.banner, day: h.rooftops, move: h.dash, mark: h.spark, week: h.cells, cheer: h.shout, chips: true,
    pace: [[100, 'Mission complete'], [60, 'Locked in'], [1, 'Picking up speed'], [0, 'Pick one thing. Go.']], ahead: 'Next mission', past: 'handled', rest: 'Recharge day', clear: 'No chaos right now. Recharge, or pick something up.', focus: 'Hyperfocus',
    pause: [['Every rooftop looks fun. ', 'Pick one.', ''], ['Drift or ', 'decide?', ''], ['Hey, hero. ', 'You choose', ' the mission.'], ['Is this the plan or a ', 'side quest?', ''], ['Choose it. ', 'Then go.', '']] },
  shade: { name: 'Shade', about: 'Lies back and thinks. His shadow does the work.', banner: s.banner, day: s.hillside, move: s.stretch, mark: s.wisp, week: s.phase, cheer: s.drift,
    pace: [[100, 'Back to the clouds'], [60, 'A few moves left'], [1, 'One move at a time'], [0, 'Think first, then move']], ahead: 'A problem for later', past: 'sorted', rest: 'A day of clouds', clear: 'Nothing to solve. Go and watch the clouds.', focus: 'Deep thought',
    pause: [['Look up. Think. ', 'Then move.', ''], ['One move, ', 'made on purpose.', ''], ['What would I pick if I ', 'wasn’t rushing?', ''], ['No hurry. ', 'Choose well.', ''], ['Am I choosing this, or just ', 'following it?', '']] },
};
export const theme = () => LOOKS[document.documentElement.dataset.theme]; // nothing for Sisyphus
