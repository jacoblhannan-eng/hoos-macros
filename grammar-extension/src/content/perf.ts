/** Dev overlay: time Proofmark adds per keystroke, per render and per check (spec §5.6). */
type Metric = 'keystroke' | 'render' | 'check';

const WINDOW = 120;

export function median(xs: readonly number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] ?? 0) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
}

export class PerfMeter {
  private readonly samples: Record<Metric, number[]> = { keystroke: [], render: [], check: [] };
  private longTasks = 0;
  private el: HTMLDivElement | null = null;
  private obs: PerformanceObserver | null = null;
  private timer = 0;

  constructor(private readonly root: ShadowRoot) {}

  enable(on: boolean): void {
    if (on && !this.el) {
      this.el = document.createElement('div');
      this.el.className = 'perf';
      this.root.appendChild(this.el);
      try {
        this.obs = new PerformanceObserver((list) => { this.longTasks += list.getEntries().length; });
        this.obs.observe({ type: 'longtask', buffered: false });
      } catch { this.obs = null; }
      this.timer = window.setInterval(() => this.paint(), 500);
    } else if (!on && this.el) {
      this.el.remove(); this.el = null;
      this.obs?.disconnect(); this.obs = null;
      clearInterval(this.timer);
    }
  }

  record(m: Metric, ms: number): void {
    const a = this.samples[m];
    a.push(ms);
    if (a.length > WINDOW) a.shift();
  }

  private pendingInput: number | null = null;

  /** our input-handler time; completed by the next render */
  inputHandled(ms: number): void {
    this.pendingInput = (this.pendingInput ?? 0) + ms;
  }

  rendered(ms: number): void {
    this.record('render', ms);
    if (this.pendingInput !== null) {
      // time Proofmark adds between a keystroke and the next paint: handler + render
      this.record('keystroke', this.pendingInput + ms);
      this.pendingInput = null;
    }
  }

  private paint(): void {
    if (!this.el) return;
    const fmt = (m: Metric): string => {
      const a = this.samples[m];
      return `${m.padEnd(9)} median ${median(a).toFixed(2)} ms  max ${(a.length ? Math.max(...a) : 0).toFixed(1)} ms  (n=${a.length})`;
    };
    this.el.textContent = `Proofmark perf\n${fmt('keystroke')}\n${fmt('render')}\n${fmt('check')}\nlong tasks (>50 ms) on page: ${this.longTasks}`;
  }
}
