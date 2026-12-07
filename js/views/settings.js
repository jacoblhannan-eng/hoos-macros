// Profile, how targets are calculated, overrides, USDA key, backup.
import { h, clear, put, toast } from '../ui.js';
import { getState, update, exportJSON, importJSON, resetAll } from '../store.js';
import { ACTIVITY, GOALS, computeTargets, effectiveTargets, BY_KEY, NUTRIENTS, fmt, unit, lbToKg, kgToLb, inToCm, cmToIn } from '../nutrients.js';

function explain(steps, t) {
  const { bmr, act, tdee, goal, kg, cm, age, female } = steps;
  const r = n => Math.round(n).toLocaleString();
  // a small "waterfall": BMR → × activity → ± goal → target
  const maxV = Math.max(tdee, t.kcal) * 1.05;
  const bar = (label, v, cls, note) => h('div', { class: 'wf-row' },
    h('span', { class: 'wf-label', text: label }),
    h('span', { class: 'wf-track' }, h('span', { class: 'wf-bar ' + cls, style: { width: (v / maxV) * 100 + '%' } })),
    h('span', { class: 'wf-val' }, h('b', { text: r(v) }), note ? h('span', { class: 'muted small', text: ' ' + note }) : null));
  const pKcal = t.protein * 4, fKcal = t.fat * 9, cKcal = t.carbs * 4;
  return h('div', { class: 'explain' },
    h('h4', { text: '1. Calories' }),
    bar('Resting (BMR)', bmr, 'b1'),
    bar(`× ${act} activity`, tdee, 'b2', 'maintenance'),
    bar(`${goal.kcal >= 0 ? '+' : '−'} ${Math.abs(goal.kcal)} for “${goal.label}”`, t.kcal, 'b3', 'your target'),
    h('p', { class: 'muted small' }, 'BMR uses the Mifflin–St Jeor equation: ',
      h('code', { text: `10×${kg.toFixed(1)} kg + 6.25×${Math.round(cm)} cm − 5×${age} ${female ? '− 161' : '+ 5'} = ${r(bmr)}` }),
      '. It estimates what your body burns at rest. Multiplying by an activity factor estimates total daily burn; a 500 kcal/day gap is about 1 lb a week (3,500 kcal ≈ 1 lb of fat).'),
    h('h4', { text: '2. Splitting the calories' }),
    h('div', { class: 'split', role: 'img', 'aria-label': `Protein ${Math.round(pKcal / t.kcal * 100)}%, fat ${Math.round(fKcal / t.kcal * 100)}%, carbs ${Math.round(cKcal / t.kcal * 100)}% of calories` },
      h('span', { class: 'seg-p', style: { flexGrow: pKcal } }, `Protein ${Math.round(pKcal / t.kcal * 100)}%`),
      h('span', { class: 'seg-f', style: { flexGrow: fKcal } }, `Fat ${Math.round(fKcal / t.kcal * 100)}%`),
      h('span', { class: 'seg-c', style: { flexGrow: cKcal } }, `Carbs ${Math.round(cKcal / t.kcal * 100)}%`)),
    h('ul', { class: 'muted small tight' },
      h('li', {}, h('b', { text: `Protein ${t.protein} g` }), ` = ${goal.proteinPerKg} g per kg body weight. Set first, because it's what preserves or builds muscle; higher when cutting since a deficit makes the body break down muscle.`),
      h('li', {}, h('b', { text: `Fat ${t.fat} g` }), ' = 28% of calories ÷ 9 kcal/g (never under 0.6 g/kg, which hormones need).'),
      h('li', {}, h('b', { text: `Carbs ${t.carbs} g` }), ' = whatever calories are left ÷ 4 kcal/g: they fuel training and studying.'),
      h('li', {}, h('b', { text: `Fiber ${t.fiber} g` }), ' = 14 g per 1,000 kcal (Dietary Guidelines for Americans).'),
      h('li', {}, h('b', { text: 'Limits' }), `: added sugar and saturated fat under 10% of calories each (${t.addedSugar} g, ${t.satFat} g); sodium under 2,300 mg.`),
      h('li', {}, h('b', { text: 'Vitamins & minerals' }), ': NIH Recommended Dietary Allowances for your age and sex.')));
}

export function renderSettings(root, go) {
  clear(root);
  const st = getState();
  const p = st.profile || { sex: 'male', age: 20, heightCm: 175, weightKg: 70, activity: 1.55, goal: 'maintain' };
  const totalIn = Math.round(cmToIn(p.heightCm));
  const f = {
    sex: h('select', { class: 'input' }, h('option', { value: 'male', text: 'Male', selected: p.sex === 'male' }), h('option', { value: 'female', text: 'Female', selected: p.sex === 'female' })),
    age: h('input', { class: 'input', type: 'number', inputMode: 'numeric', min: 14, max: 80, value: p.age }),
    ft: h('input', { class: 'input', type: 'number', inputMode: 'numeric', min: 4, max: 7, value: Math.floor(totalIn / 12), 'aria-label': 'Feet' }),
    inch: h('input', { class: 'input', type: 'number', inputMode: 'numeric', min: 0, max: 11, value: totalIn % 12, 'aria-label': 'Inches' }),
    lb: h('input', { class: 'input', type: 'number', inputMode: 'decimal', min: 70, max: 500, step: '0.1', value: Math.round(kgToLb(p.weightKg) * 10) / 10 }),
    activity: h('select', { class: 'input' }, ACTIVITY.map(a => h('option', { value: a.value, selected: a.value === p.activity, text: `${a.label}: ${a.hint}` }))),
    goal: h('select', { class: 'input' }, GOALS.map(g => h('option', { value: g.value, selected: g.value === p.goal, text: `${g.label} (${g.hint})` }))),
  };
  const read = () => ({
    sex: f.sex.value, age: +f.age.value || 20,
    heightCm: inToCm((+f.ft.value || 0) * 12 + (+f.inch.value || 0)) || 175,
    weightKg: lbToKg(+f.lb.value || 154),
    activity: +f.activity.value, goal: f.goal.value,
  });
  const explainBox = h('div');
  const drawExplain = () => { const { targets, steps } = computeTargets(read()); put(explainBox, explain(steps, targets)); };
  for (const el of Object.values(f)) el.addEventListener('input', drawExplain);

  root.append(h('section', { class: 'card' },
    h('h3', { text: 'Your profile' }),
    h('div', { class: 'grid2' },
      h('label', { class: 'field' }, h('span', { class: 'label', text: 'Sex' }), f.sex),
      h('label', { class: 'field' }, h('span', { class: 'label', text: 'Age' }), f.age),
      h('div', { class: 'field' }, h('span', { class: 'label', text: 'Height (ft, in)' }), h('div', { class: 'row gap' }, f.ft, f.inch)),
      h('label', { class: 'field' }, h('span', { class: 'label', text: 'Weight (lb)' }), f.lb)),
    h('label', { class: 'field' }, h('span', { class: 'label', text: 'Activity' }), f.activity),
    h('label', { class: 'field' }, h('span', { class: 'label', text: 'Goal' }), f.goal),
    h('button', { class: 'btn primary block', onclick: () => {
      update(s => { s.profile = read(); });
      toast('Targets updated'); renderSettings(root, go);
    } }, st.profile ? 'Save & recalculate' : 'Save and calculate my targets')));

  root.append(h('section', { class: 'card' }, h('h3', { text: 'How your targets are calculated' }), explainBox));
  drawExplain();

  // overrides
  const eff = effectiveTargets(st);
  const calc = computeTargets(st.profile).targets;
  const ov = {};
  const shown = NUTRIENTS.filter(n => n.kind !== 'info');
  root.append(h('section', { class: 'card' },
    h('h3', { text: 'Targets' }),
    h('p', { class: 'muted small', text: 'Calculated from your profile. Type a number to override one (e.g. a dietitian\'s plan); clear it to go back to the calculated value.' }),
    h('div', { class: 'grid2' }, shown.map(n => {
      ov[n.key] = h('input', { class: 'input', type: 'number', inputMode: 'decimal', step: 'any', placeholder: fmt(calc[n.key], n.key), value: st.targetOverrides[n.key] ?? '' });
      return h('label', { class: 'field' }, h('span', { class: 'label', text: `${n.label} (${n.unit})${n.kind === 'limit' ? ' · limit' : ''}` }), ov[n.key]);
    })),
    h('button', { class: 'btn block', onclick: () => {
      update(s => { s.targetOverrides = {}; for (const [k, el] of Object.entries(ov)) { const v = parseFloat(el.value); if (Number.isFinite(v)) s.targetOverrides[k] = v; } });
      toast('Targets saved'); renderSettings(root, go);
    } }, 'Save targets'),
    h('p', { class: 'muted small', text: `In use now: ${fmt(eff.kcal, 'kcal')} kcal · ${eff.protein} g protein · ${eff.fiber} g fiber.` })));

  // USDA key
  const key = h('input', { class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, value: st.settings.usdaKey || '', placeholder: 'Paste your api.data.gov key' });
  root.append(h('section', { class: 'card' },
    h('h3', { text: 'Food search' }),
    h('p', { class: 'muted small' }, 'USDA search works without a key but is limited to a handful of searches an hour. Get a free key (1,000 searches/hour) at ',
      h('a', { href: 'https://fdc.nal.usda.gov/api-key-signup', target: '_blank', rel: 'noopener', text: 'fdc.nal.usda.gov/api-key-signup' }), ' and paste it here. It is stored only on this phone.'),
    key,
    h('button', { class: 'btn block', onclick: () => { update(s => { s.settings.usdaKey = key.value.trim(); }); toast('Saved'); } }, 'Save key')));

  // backup
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: async e => {
    const fl = e.target.files[0]; if (!fl) return;
    try { importJSON(await fl.text()); toast('Backup restored'); renderSettings(root, go); } catch (err) { toast(err.message); }
  } });
  root.append(h('section', { class: 'card' },
    h('h3', { text: 'Your data' }),
    h('p', { class: 'muted small', text: 'Everything is stored only on this phone, in this app. Export a backup now and then (it saves to Files), because deleting the app from your Home Screen erases it.' }),
    h('div', { class: 'row gap wrap' },
      h('button', { class: 'btn', onclick: () => {
        const blob = new Blob([exportJSON()], { type: 'application/json' });
        const a = h('a', { href: URL.createObjectURL(blob), download: `hoos-macros-backup-${new Date().toISOString().slice(0, 10)}.json` });
        document.body.append(a); a.click(); a.remove();
      } }, 'Export backup'),
      h('button', { class: 'btn', onclick: () => file.click() }, 'Restore backup'), file,
      h('button', { class: 'btn danger', onclick: () => { if (confirm('Erase all logs, foods and settings on this phone?')) { resetAll(); toast('Erased'); renderSettings(root, go); } } }, 'Erase everything'))));
}
