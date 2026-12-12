import { useEffect, useState, type ReactNode } from 'react';
import { useSettings } from '../ui/useSettings';
import { Switch } from '../ui/Switch';
import { AUDIENCES, DOMAINS, FORMALITIES, INTENTS, VARIANTS, type Goals, type Settings } from '../shared/settings/schema';
import { CATEGORIES, CATEGORY_INFO } from '../shared/checks/types';
import { CHECKS, isCheckEnabled } from '../shared/checks/registry';
import { send } from '../shared/messaging/client';

const VARIANT_LABEL: Record<(typeof VARIANTS)[number], string> = { auto: 'Match the document', us: 'American', uk: 'British', ca: 'Canadian', au: 'Australian' };
const CATEGORY_DESC: Record<(typeof CATEGORIES)[number], string> = {
  correctness: 'Spelling, grammar, punctuation, capitalization',
  clarity: 'Wordiness, passive voice, hard-to-read sentences, jargon',
  engagement: 'Word choice, variety, clichés, natural phrasing',
  delivery: 'Tone, formality, confidence, inclusive language',
  consistency: 'Spelling variants, hyphenation and terms across a document',
  style: 'Your own style-guide rules (coming in a later version)'
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2>{title}</h2>{children}</section>;
}

function Select<T extends string>({ label, value, values, onChange, labels }: { label: string; value: T; values: readonly T[]; onChange: (v: T) => void; labels?: Record<T, string> }) {
  return (
    <label className="row"><span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {values.map((v) => <option key={v} value={v}>{labels ? labels[v] : v.replace(/-/g, ' ')}</option>)}
      </select>
    </label>
  );
}

function Dictionary() {
  const [words, setWords] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  useEffect(() => { void send({ type: 'dictionary/list' }).then((r) => setWords(r.words)); }, []);
  return (
    <>
      <form className="add" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) void send({ type: 'dictionary/add', word: draft }).then((r) => { setWords(r.words); setDraft(''); }); }}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a word" aria-label="Add a word to your dictionary" maxLength={64} />
        <button className="btn" type="submit">Add</button>
      </form>
      {words.length ? <ul className="tags">{words.map((w) => <li key={w}>{w}<button aria-label={`Remove ${w}`} onClick={() => void send({ type: 'dictionary/remove', word: w }).then((r) => setWords(r.words))}>×</button></li>)}</ul> : <small className="note">No words yet. Use “Add to dictionary” on a spelling suggestion.</small>}
    </>
  );
}

function Dismissals() {
  const [n, setN] = useState<{ keys: number; suppressed: string[] }>({ keys: 0, suppressed: [] });
  const load = (): void => { void send({ type: 'dismissals/list' }).then((r) => setN({ keys: r.keys.length, suppressed: r.suppressed })); };
  useEffect(load, []);
  return (
    <div className="row">
      <span>{n.keys} dismissed suggestion{n.keys === 1 ? '' : 's'}
        {n.suppressed.length > 0 && <small>Showing fewer: {n.suppressed.map((k) => k.replace('|', ' → ')).join(', ')}</small>}
      </span>
      <button className="link" disabled={!n.keys} onClick={() => void send({ type: 'dismissals/clear' }).then(load)}>Reset</button>
    </div>
  );
}

export function Options() {
  const [s, update, ready] = useSettings();
  if (!ready) return null;
  const goal = <K extends keyof Goals>(k: K, v: Goals[K]): void => update({ goals: { ...s.goals, [k]: v } });
  const setCheck = (id: string, v: boolean): void => update({ checks: { ...s.checks, [id]: v } });
  const sites = Object.entries(s.siteOverrides);
  return (
    <main>
      <header><img src="/icons/icon48.png" alt="" width={32} height={32} /><h1>Proofmark settings</h1></header>

      <Section title="Writing goals">
        <Select label="Audience" value={s.goals.audience} values={AUDIENCES} onChange={(v) => goal('audience', v)} />
        <Select label="Formality" value={s.goals.formality} values={FORMALITIES} onChange={(v) => goal('formality', v)} />
        <Select label="Domain" value={s.goals.domain} values={DOMAINS} onChange={(v) => goal('domain', v)} />
        <Select label="Intent" value={s.goals.intent} values={INTENTS} onChange={(v) => goal('intent', v)} />
      </Section>

      <Section title="Language">
        <Select label="English variant" value={s.languageVariant} values={VARIANTS} labels={VARIANT_LABEL} onChange={(v) => update({ languageVariant: v })} />
        <div className="row"><span>I'm a non-native English speaker<small>Turns on extra fluency checks as they become available</small></span><Switch small label="Non-native speaker" checked={s.nonNativeSpeaker} onChange={(v) => update({ nonNativeSpeaker: v })} /></div>
      </Section>

      <Section title="Categories">
        {CATEGORIES.map((c) => (
          <div className="row" key={c}>
            <span><b><i className="dot" style={{ background: CATEGORY_INFO[c].color }} /> {CATEGORY_INFO[c].label}</b><small>{CATEGORY_DESC[c]}</small></span>
            <Switch small label={CATEGORY_INFO[c].label} checked={s.categories[c]} onChange={(v) => update({ categories: { ...s.categories, [c]: v } as Settings['categories'] })} />
          </div>
        ))}
      </Section>

      <Section title="Individual checks">
        {CATEGORIES.map((c) => {
          const list = CHECKS.filter((k) => k.category === c);
          if (!list.length) return null;
          return (
            <details key={c}>
              <summary><i className="dot" style={{ background: CATEGORY_INFO[c].color }} /> {CATEGORY_INFO[c].label} <small className="note">{list.filter((k) => k.implementedBy !== 'planned').length} active · {list.filter((k) => k.implementedBy === 'planned').length} coming later</small></summary>
              {list.map((k) => (
                <div className="row check" key={k.id}>
                  <span>{k.name}<small>{k.id}{k.implementedBy === 'planned' ? ' · coming in a later version' : ''}</small></span>
                  <Switch small label={k.name} checked={isCheckEnabled(k.id, s.checks)} disabled={k.implementedBy === 'planned' || !s.categories[c]} onChange={(v) => setCheck(k.id, v)} />
                </div>
              ))}
            </details>
          );
        })}
      </Section>

      <Section title="Personal dictionary"><Dictionary /></Section>
      <Section title="Dismissed suggestions"><Dismissals /></Section>

      <Section title="Sites">
        <small className="note">Banking, payment and health sites are off by default. Password, payment-card and one-time-code fields are never read.</small>
        {sites.length ? <ul className="sites">{sites.map(([h, v]) => <li key={h}><span>{h}</span><b>{v ? 'On' : 'Off'}</b><button className="link" onClick={() => { const next = { ...s.siteOverrides }; delete next[h]; update({ siteOverrides: next }); }}>Reset</button></li>)}</ul> : null}
      </Section>

      <Section title="Privacy">
        <div className="row"><span>Local only<small>Never send text off this device. Today every check already runs on your computer; this keeps it that way when server-side checks arrive.</small></span><Switch small label="Local only" checked={s.localOnly} onChange={(v) => update({ localOnly: v })} /></div>
      </Section>

      <Section title="Developer">
        <div className="row"><span>Performance overlay<small>Shows the time Proofmark adds per keystroke, per render and per check</small></span><Switch small label="Performance overlay" checked={s.showPerfOverlay} onChange={(v) => update({ showPerfOverlay: v })} /></div>
      </Section>
    </main>
  );
}
