import { useEffect, useState } from 'react';
import { useSettings } from '../ui/useSettings';
import { Switch } from '../ui/Switch';
import { DOMAINS, FORMALITIES } from '../shared/settings/schema';
import { isSensitiveHost, siteEnabled } from '../shared/privacy';
import { send } from '../shared/messaging/client';

function useActiveHost(): string {
  const [host, setHost] = useState('');
  useEffect(() => {
    void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      try {
        const u = new URL(tab?.url ?? '');
        setHost(/^https?:$/.test(u.protocol) ? u.hostname : '');
      } catch { setHost(''); }
    });
  }, []);
  return host;
}

export function Popup() {
  const [s, update, ready] = useSettings();
  const host = useActiveHost();
  const siteOn = host ? siteEnabled(host, true, s.siteOverrides) : false;
  const setSite = (v: boolean): void => {
    const next = { ...s.siteOverrides };
    // store only overrides that differ from the default
    if (v === !isSensitiveHost(host)) delete next[host]; else next[host] = v;
    update({ siteOverrides: next });
  };
  if (!ready) return null;
  return (
    <div className={s.enabled ? '' : 'off'}>
      <header>
        <img src="/icons/icon48.png" alt="" width={28} height={28} />
        <div><h1>Proofmark</h1><p>Writing assistant</p></div>
        <Switch label="Turn Proofmark on or off everywhere" checked={s.enabled} onChange={(v) => update({ enabled: v })} />
      </header>

      <section>
        <div className="row">
          <span>Check writing on <b>{host || 'this page'}</b>
            {host && isSensitiveHost(host) && <small>Off by default here (banking, payments or health)</small>}
            {!host && <small>Proofmark can't run on this page</small>}
          </span>
          <Switch small label="Check this site" checked={siteOn} disabled={!host} onChange={setSite} />
        </div>
      </section>

      <section>
        <h2>Domain</h2>
        <div className="chips">
          {DOMAINS.map((d) => <button key={d} aria-pressed={s.goals.domain === d} onClick={() => update({ goals: { ...s.goals, domain: d } })}>{d}</button>)}
        </div>
        <h2 style={{ marginTop: 12 }}>Formality</h2>
        <div className="chips">
          {FORMALITIES.map((f) => <button key={f} aria-pressed={s.goals.formality === f} onClick={() => update({ goals: { ...s.goals, formality: f } })}>{f}</button>)}
        </div>
      </section>

      <section>
        <div className="row">
          <span>Local only<small>Never send text off this device</small></span>
          <Switch small label="Local only" checked={s.localOnly} onChange={(v) => update({ localOnly: v })} />
        </div>
      </section>

      <footer>
        <button className="btn primary" onClick={() => { void send({ type: 'editor/open' }); window.close(); }}>Open editor</button>
        <button className="btn" onClick={() => { void chrome.runtime.openOptionsPage(); window.close(); }}>All settings</button>
      </footer>
    </div>
  );
}
