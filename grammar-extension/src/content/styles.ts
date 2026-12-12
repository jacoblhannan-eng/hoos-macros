export const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.layer { position: fixed; inset: 0; pointer-events: none; }
.ul { position: fixed; height: 2px; border-radius: 2px; background: var(--c); opacity: .9; pointer-events: none; }
.ul.advice { background: repeating-linear-gradient(90deg, var(--c) 0 4px, transparent 4px 7px); opacity: .75; }
.hl { position: fixed; border-radius: 3px; pointer-events: none; }
.mirror { position: fixed; visibility: hidden; overflow: hidden; pointer-events: none; box-sizing: content-box; border: 0; margin: 0; }
.card, .panel, .badge, .toast, .perf { font: 14px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1c2024; }
.card { position: fixed; background: #fff; border-radius: 12px; box-shadow: 0 12px 32px rgba(16,24,40,.18), 0 2px 6px rgba(16,24,40,.08); border: 1px solid #e4e6eb; padding: 12px 14px 10px; pointer-events: auto; animation: pop .12s ease-out; }
.card.pinned { box-shadow: 0 0 0 2px #3e63dd55, 0 12px 32px rgba(16,24,40,.18); }
@keyframes pop { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: none; } }
.head { display: flex; align-items: center; gap: 7px; font-size: 11.5px; color: #60646c; text-transform: uppercase; letter-spacing: .04em; font-weight: 600; }
.dot { width: 8px; height: 8px; border-radius: 50%; flex: none; display: inline-block; }
.x { margin-left: auto; border: 0; background: none; font-size: 18px; line-height: 1; color: #8b8d98; cursor: pointer; padding: 0 2px; }
.x:hover { color: #1c2024; }
.title { font-weight: 650; font-size: 15px; margin: 6px 0 8px; }
.preview { display: block; width: 100%; text-align: left; font: inherit; color: #1c2024; background: #f7f8fa; border: 1px solid #e4e6eb; border-radius: 8px; padding: 8px 10px; cursor: pointer; line-height: 1.55; }
.preview:hover, .preview:focus-visible { border-color: #30a46c; background: #f0faf4; outline: none; }
.preview.static { cursor: default; }
.preview.static:hover { border-color: #e4e6eb; background: #f7f8fa; }
.preview .new { display: block; }
.preview .old { display: block; margin-top: 6px; padding-top: 6px; border-top: 1px dashed #d9dbe0; font-size: 12.5px; color: #8b8d98; text-decoration: line-through; }
del { color: #ce2c31; text-decoration: line-through; text-decoration-thickness: 1.5px; background: #fff0f0; border-radius: 3px; padding: 0 1px; }
ins { color: #18794e; text-decoration: none; background: #dff3e7; border-radius: 3px; padding: 0 2px; font-weight: 600; }
mark { background: #fff0f0; color: #ce2c31; border-bottom: 2px solid #e5484d; padding: 0 1px; }
.alts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; font-size: 12px; color: #60646c; }
.alt { font: inherit; font-size: 13px; border: 1px solid #cfe9da; background: #fff; color: #18794e; border-radius: 999px; padding: 2px 10px; cursor: pointer; }
.alt:hover { background: #dff3e7; }
.hint { font-size: 11.5px; color: #8b8d98; margin-top: 5px; }
.hint kbd { font: inherit; font-size: 10.5px; border: 1px solid #d9dbe0; border-bottom-width: 2px; border-radius: 4px; padding: 0 4px; background: #fff; }
.msg { font-size: 13px; color: #3a3f47; margin-top: 8px; }
.more { font-size: 12.5px; color: #3a3f47; background: #f7f8fa; border-radius: 8px; padding: 6px 8px; margin-top: 6px; }
.actions { display: flex; align-items: center; gap: 4px; margin-top: 10px; border-top: 1px solid #eef0f3; padding-top: 8px; flex-wrap: wrap; }
.actions button { font: inherit; font-size: 12.5px; border: 0; background: none; color: #60646c; cursor: pointer; padding: 3px 7px; border-radius: 6px; }
.actions button:hover { background: #f0f1f4; color: #1c2024; }
.actions .accept { background: #30a46c; color: #fff; font-weight: 600; }
.actions .accept:hover { background: #2b9a66; color: #fff; }
.badge { position: fixed; border-radius: 50%; border: 0; display: grid; place-items: center; cursor: pointer; pointer-events: auto; font-weight: 700; color: #fff; padding: 0; box-shadow: 0 2px 6px rgba(0,0,0,.2); transition: transform .1s, opacity .15s; }
.badge:hover { transform: scale(1.08); }
.badge.has { background: var(--bc, #e5484d); }
.badge.ok { background: #30a46c; }
.badge.typing { opacity: .35; transform: scale(.8); }
.panel { position: fixed; max-height: calc(100vh - 16px); overflow: auto; background: #fff; border-radius: 14px; border: 1px solid #e4e6eb; box-shadow: 0 16px 40px rgba(16,24,40,.2); padding: 12px; pointer-events: auto; }
.ph { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.ph .n { font-size: 12.5px; color: #60646c; }
.goals { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; margin-bottom: 10px; }
.goals label { display: flex; flex-direction: column; gap: 2px; font-size: 11px; color: #60646c; text-transform: uppercase; letter-spacing: .04em; }
.goals select { font: inherit; font-size: 12.5px; text-transform: none; letter-spacing: 0; padding: 3px 4px; border-radius: 6px; border: 1px solid #d9dbe0; color: #1c2024; background: #fff; min-width: 0; }
.stats { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 10px; }
.stats > div { background: #f7f8fa; border-radius: 8px; padding: 6px 8px; display: flex; flex-direction: column; }
.stats small { font-size: 11px; color: #60646c; text-transform: uppercase; letter-spacing: .04em; }
.stats b { font-size: 18px; }
.stats b.tone { font-size: 13px; }
.stats em { font-style: normal; font-size: 11.5px; color: #60646c; }
.bar { height: 4px; background: #e4e6eb; border-radius: 4px; margin-top: 4px; overflow: hidden; }
.bar i { display: block; height: 100%; background: linear-gradient(90deg, #e5484d, #f5d90a 50%, #30a46c); }
.group { margin-top: 8px; }
.gh { display: flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 650; margin-bottom: 4px; }
.gh .cnt { color: #60646c; font-weight: 500; }
.gh .all { margin-left: auto; font: inherit; font-size: 12px; font-weight: 600; border: 0; background: none; color: #18794e; cursor: pointer; padding: 2px 4px; border-radius: 5px; }
.gh .all:hover { background: #dff3e7; }
.list { display: grid; gap: 4px; }
.item { display: flex; gap: 8px; align-items: flex-start; text-align: left; font: inherit; border: 1px solid #eef0f3; background: #fff; border-radius: 8px; padding: 6px 8px; cursor: pointer; width: 100%; }
.item:hover { border-color: #c7cbd1; background: #fafbfc; }
.it { display: flex; flex-direction: column; font-size: 12.5px; color: #60646c; min-width: 0; }
.it b { color: #1c2024; font-size: 13px; }
.it s { color: #ce2c31; }
.it u { color: #18794e; text-decoration: none; font-weight: 600; }
.empty { font-size: 13px; color: #18794e; padding: 8px; text-align: center; }
.toast { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); background: #1c2024; color: #fff; padding: 8px 14px; border-radius: 8px; font-size: 13px; pointer-events: auto; box-shadow: 0 8px 24px rgba(0,0,0,.25); }
.perf { position: fixed; left: 8px; bottom: 8px; background: rgba(28,32,36,.88); color: #fff; font: 11px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; padding: 6px 8px; border-radius: 6px; pointer-events: none; white-space: pre; }
@media (prefers-color-scheme: dark) {
  .card, .panel { background: #1f2124; border-color: #34373c; color: #edeef0; }
  .title, .it b, .preview { color: #edeef0; }
  .preview, .stats > div, .more { background: #2a2d31; border-color: #3a3d42; color: #edeef0; }
  .preview:hover { background: #1e3a2c; }
  .msg { color: #c9ccd1; }
  .item { background: #1f2124; border-color: #34373c; }
  .actions { border-color: #34373c; }
  del { background: #3b1a1c; color: #ff8589; } ins { background: #163625; color: #6be09f; } mark { background: #3b1a1c; color: #ff8589; }
  .alt { background: #1f2124; border-color: #245c3e; color: #6be09f; }
  .goals select { background: #2a2d31; color: #edeef0; border-color: #3a3d42; }
}`;

export const CHECK_SVG = '<svg viewBox="0 0 16 16" width="60%" height="60%"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
