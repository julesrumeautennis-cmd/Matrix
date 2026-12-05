import { useEffect, useRef, useState } from 'react';
import { makeRng } from '../../../../packages/shared/src/rng';

const palette = ['#aee2b2', '#d8eba1', '#87cbbd', '#d6bd8b', '#a6b8dd'];
type Lane = { band: number; end: number; offset: number; wave: number; phase: number };
const rng = makeRng(10991);
const strands: Lane[] = Array.from({ length: 100 }, (_, index) => {
  const band = Math.floor(index / 20);
  return {
    band,
    end: (band - 2) * 0.152 + (rng() - 0.5) * 0.28,
    offset: rng() - 0.5,
    wave: rng() * 6.3,
    phase: rng(),
  };
});
export default function LifeLines({ lanes }: { lanes?: number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const clock = useRef(0);
  const drawn = useRef([0, 0, 0, 0, 0]);
  const [paused, setPaused] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0,
      last = -100,
      visible = true;
    function draw(now: number) {
      if (!canvas || !ctx) return;
      const animate = !paused && !document.hidden && visible;
      if (animate) frame = requestAnimationFrame(draw);
      if (animate && now - last < 42) return;
      const delta = Math.min(Math.max(now - last, 0), 100);
      if (animate) clock.current += delta;
      if (lanes)
        for (let i = 0; i < lanes.length; i++) {
          const target = lanes[i]! / 200;
          const previous = drawn.current[i]!;
          drawn.current[i] =
            animate && target >= previous ? Math.min(target, previous + delta / 1750) : target;
        }
      last = now;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const x0 = 0.065 * w,
        span = 0.89 * w;
      for (let x = x0; x < w; x += 24) {
        for (let y = 12; y < h; y += 24) {
          ctx.fillStyle = 'rgba(161,194,157,.17)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      const point = (s: Lane, t: number) => {
        const spread = t * t * (3 - 2 * t);
        const y =
          0.52 +
          spread * s.end +
          Math.sin(Math.PI * t) * (0.12 * Math.sin(4.8 * t + s.band * 0.7) + 0.12 * s.offset) +
          Math.sin(Math.PI * t) *
            spread *
            (0.07 * Math.sin(9 * t + s.wave) + 0.025 * Math.sin(19 * t + s.wave));
        return [x0 + t * span, h * y] as const;
      };
      for (const s of strands) {
        const active = lanes ? drawn.current[s.band]! : 1;
        const trace = (end: number, alpha: number) => {
          if (end <= 0) return;
          ctx!.beginPath();
          for (let j = 0; j <= 64; j++) {
            const [x, y] = point(s, (end * j) / 64);
            if (j === 0) ctx!.moveTo(x, y);
            else ctx!.lineTo(x, y);
          }
          ctx!.strokeStyle = palette[s.band]!;
          ctx!.globalAlpha = alpha;
          ctx!.lineWidth = 0.85;
          ctx!.stroke();
        };
        if (lanes) trace(1, 0.115);
        trace(active, lanes ? 0.66 : 0.32 + s.phase * 0.33);
        if (active > 0 && (s.phase > 0.69 || (lanes && s.phase > 0.54))) {
          const t =
            lanes && s.phase < 0.7
              ? active
              : active * ((s.phase + clock.current / (lanes ? 9500 : 18500)) % 1);
          const [x, y] = point(s, t);
          ctx.globalAlpha = 0.88;
          ctx.fillStyle = palette[s.band]!;
          ctx.beginPath();
          ctx.arc(x, y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      const origin = ctx.createRadialGradient(x0, h * 0.52, 0, x0, h * 0.52, 17);
      origin.addColorStop(0, 'rgba(219,250,161,.65)');
      origin.addColorStop(1, 'rgba(219,250,161,0)');
      ctx.fillStyle = origin;
      ctx.fillRect(x0 - 17, h * 0.52 - 17, 34, 34);
      ctx.fillStyle = '#eff7c9';
      ctx.beginPath();
      ctx.arc(x0, h * 0.52, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    const reset = () => {
      cancelAnimationFrame(frame);
      last = -100;
      draw(performance.now());
    };
    const size = new ResizeObserver(reset);
    size.observe(canvas);
    const view = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      reset();
    });
    view.observe(canvas);
    const motionChange = () => setPaused(media.matches);
    media.addEventListener('change', motionChange);
    document.addEventListener('visibilitychange', reset);
    reset();
    return () => {
      size.disconnect();
      view.disconnect();
      cancelAnimationFrame(frame);
      media.removeEventListener('change', motionChange);
      document.removeEventListener('visibilitychange', reset);
    };
  }, [lanes, paused]);
  return (
    <figure className="life-lines">
      <div className="lines-head">
        <span>
          <i /> {lanes ? 'Live decision map' : 'Trajectory study'}
        </span>
        <button
          type="button"
          className="motion-toggle"
          aria-label={paused ? 'Play animation' : 'Pause animation'}
          aria-pressed={paused}
          onClick={() => setPaused((v) => !v)}
        >
          {paused ? '▷' : 'Ⅱ'}
        </button>
      </div>
      <canvas
        ref={ref}
        role="img"
        aria-label={
          lanes
            ? 'One hundred life paths, colored as the five batches complete decisions.'
            : 'One hundred illustrated paths branching from the same starting point.'
        }
      />
      <figcaption>
        <span>{lanes ? 'First decision' : 'One starting point'}</span>
        <span>{lanes ? 'Final decision' : '100 possible paths'}</span>
      </figcaption>
    </figure>
  );
}
