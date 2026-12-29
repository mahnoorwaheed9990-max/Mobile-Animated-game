import { useCallback, useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Trophy, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Zap, Apple, Timer, Gauge } from "lucide-react";
import { sfx } from "../utils/sound";

const GRID = 20;
const CELL = 30; // canvas 600x600
const SIZE = GRID * CELL;

type Vec = { x: number; y: number };
type Phase = "ready" | "playing" | "paused" | "over";
type Difficulty = "chill" | "normal" | "turbo";

const BASE_SPEED: Record<Difficulty, number> = { chill: 175, normal: 135, turbo: 100 };

interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }

function randomFree(snake: Vec[], food: Vec | null, bonus: Vec | null): Vec {
  while (true) {
    const p = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
    if (snake.some((s) => s.x === p.x && s.y === p.y)) continue;
    if (food && food.x === p.x && food.y === p.y) continue;
    if (bonus && bonus.x === p.x && bonus.y === p.y) continue;
    return p;
  }
}

export default function SnakeGame({
  onScore,
  onGameOver,
}: {
  onScore: (score: number) => void;
  onGameOver: (score: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => Number(localStorage.getItem("neon_snake_best") || 0));
  const [length, setLength] = useState(3);
  const [level, setLevel] = useState(1);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [wrap, setWrap] = useState(false);
  const [bonusLeft, setBonusLeft] = useState(0);
  const [eaten, setEaten] = useState(0);

  const stateRef = useRef({
    snake: [] as Vec[],
    dir: { x: 1, y: 0 } as Vec,
    nextDir: { x: 1, y: 0 } as Vec,
    food: { x: 14, y: 10 } as Vec,
    bonus: null as Vec | null,
    bonusUntil: 0,
    particles: [] as Particle[],
    phase: "ready" as Phase,
    score: 0,
    eaten: 0,
    difficulty: "normal" as Difficulty,
    wrap: false,
    tick: 0,
  });
  const phaseRef = useRef<Phase>("ready");
  phaseRef.current = phase;
  const intervalRef = useRef<number | null>(null);
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  const reset = useCallback(() => {
    const s = stateRef.current;
    s.snake = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
    s.dir = { x: 1, y: 0 }; s.nextDir = { x: 1, y: 0 };
    s.food = { x: 14, y: 10 }; s.bonus = null; s.bonusUntil = 0;
    s.particles = []; s.score = 0; s.eaten = 0; s.tick = 0;
    setScore(0); setLength(3); setLevel(1); setEaten(0); setBonusLeft(0);
    onScore(0);
  }, [onScore]);

  const start = useCallback(() => {
    reset();
    setPhase("playing");
    stateRef.current.phase = "playing";
    sfx.click();
  }, [reset]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === "playing") { setPhase("paused"); stateRef.current.phase = "paused"; sfx.click(); }
    else if (phaseRef.current === "paused") { setPhase("playing"); stateRef.current.phase = "playing"; sfx.click(); }
  }, []);

  const setDir = useCallback((x: number, y: number) => {
    const s = stateRef.current;
    if (s.dir.x === -x && s.dir.y === -y) return; // no reverse
    if (s.dir.x === x && s.dir.y === y) return;
    s.nextDir = { x, y };
    if (phaseRef.current === "ready") { setPhase("playing"); stateRef.current.phase = "playing"; }
  }, []);

  // game loop
  useEffect(() => {
    reset();
    const loop = () => {
      const s = stateRef.current;
      if (s.phase !== "playing") return;
      s.dir = s.nextDir;
      let head = { x: s.snake[0].x + s.dir.x, y: s.snake[0].y + s.dir.y };

      // walls
      if (head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID) {
        if (s.wrap) {
          head.x = (head.x + GRID) % GRID; head.y = (head.y + GRID) % GRID;
        } else {
          s.phase = "over"; setPhase("over"); sfx.lose();
          const sc = s.score;
          setBest((b) => { const nb = Math.max(b, sc); localStorage.setItem("neon_snake_best", String(nb)); return nb; });
          onGameOver(sc);
          return;
        }
      }
      // self collision (ignore tail tip that will move, unless eating)
      const willEat = head.x === s.food.x && head.y === s.food.y;
      const willBonus = s.bonus && head.x === s.bonus.x && head.y === s.bonus.y;
      const bodyToCheck = willEat || willBonus ? s.snake : s.snake.slice(0, -1);
      if (bodyToCheck.some((seg) => seg.x === head.x && seg.y === head.y)) {
        s.phase = "over"; setPhase("over"); sfx.lose();
        const sc = s.score;
        setBest((b) => { const nb = Math.max(b, sc); localStorage.setItem("neon_snake_best", String(nb)); return nb; });
        onGameOver(sc);
        return;
      }

      s.snake.unshift(head);

      if (willEat) {
        s.score += 10; s.eaten += 1;
        setScore(s.score); setEaten(s.eaten); setLevel(1 + Math.floor(s.eaten / 5));
        sfx.eat();
        burst(head.x, head.y, "#f87171", 14);
        s.food = randomFree(s.snake, null, s.bonus);
        // spawn bonus every 5 eats
        if (s.eaten % 5 === 0 && !s.bonus) {
          s.bonus = randomFree(s.snake, s.food, null);
          s.bonusUntil = Date.now() + 6000;
          sfx.spawn();
        }
        onScore(s.score);
      } else if (willBonus) {
        s.score += 50; s.eaten += 1;
        setScore(s.score); setEaten(s.eaten); setLevel(1 + Math.floor(s.eaten / 5));
        sfx.bonus();
        burst(head.x, head.y, "#fbbf24", 22);
        s.bonus = null; s.bonusUntil = 0; setBonusLeft(0);
        onScore(s.score);
      } else {
        s.snake.pop();
      }

      // bonus expiry
      if (s.bonus && Date.now() > s.bonusUntil) { s.bonus = null; setBonusLeft(0); }
      if (s.bonus) setBonusLeft(Math.max(0, Math.ceil((s.bonusUntil - Date.now()) / 1000)));

      setLength(s.snake.length);
    };

    const burst = (gx: number, gy: number, color: string, n: number) => {
      const s = stateRef.current;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.5 + Math.random() * 3.5;
        s.particles.push({
          x: gx * CELL + CELL / 2, y: gy * CELL + CELL / 2,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0, max: 28 + Math.random() * 18, color, size: 2 + Math.random() * 3,
        });
      }
    };

    const draw = () => {
      const cv = canvasRef.current; if (!cv) return;
      const ctx = cv.getContext("2d"); if (!ctx) return;
      const s = stateRef.current;
      const now = Date.now();

      // bg
      ctx.fillStyle = "#0c0c0e"; ctx.fillRect(0, 0, SIZE, SIZE);
      // grid
      ctx.strokeStyle = "rgba(255,255,255,0.05)"; ctx.lineWidth = 1;
      for (let i = 1; i < GRID; i++) {
        ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, SIZE); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(SIZE, i * CELL); ctx.stroke();
      }

      // food (apple)
      const pulse = 1 + Math.sin(now / 180) * 0.12;
      const fx = s.food.x * CELL + CELL / 2, fy = s.food.y * CELL + CELL / 2;
      ctx.save(); ctx.translate(fx, fy); ctx.scale(pulse, pulse);
      ctx.fillStyle = "#ef4444";
      ctx.beginPath(); ctx.arc(0, 2, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fca5a5"; ctx.beginPath(); ctx.arc(-3, -1, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#78350f"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(2, -11, 6, -12); ctx.stroke();
      ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.ellipse(6, -11, 5, 2.6, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // bonus (golden star apple)
      if (s.bonus) {
        const bx = s.bonus.x * CELL + CELL / 2, by = s.bonus.y * CELL + CELL / 2;
        const blink = Math.sin(now / 90) > -0.4;
        if (blink) {
          ctx.save(); ctx.translate(bx, by);
          ctx.fillStyle = "#fbbf24";
          ctx.beginPath();
          for (let i = 0; i < 10; i++) {
            const r = i % 2 === 0 ? 11 : 5;
            const a = (i * Math.PI) / 5 - Math.PI / 2;
            const px = Math.cos(a) * r, py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#fef3c7"; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }

      // snake
      s.snake.forEach((seg, i) => {
        const x = seg.x * CELL, y = seg.y * CELL;
        const isHead = i === 0;
        const t = i / Math.max(1, s.snake.length);
        // body color fades from bright lime to deep green
        const r = Math.round(163 - t * 90);
        const g = Math.round(230 - t * 110);
        const b = Math.round(53 - t * 20);
        ctx.fillStyle = isHead ? "#d9f99d" : `rgb(${r},${g},${b})`;
        const pad = isHead ? 2 : 3 + t * 2;
        roundRect(ctx, x + pad, y + pad, CELL - pad * 2, CELL - pad * 2, 8);
        ctx.fill();
        if (isHead) {
          // eyes based on dir
          const cx = x + CELL / 2, cy = y + CELL / 2;
          const ex = s.dir.x * 3, ey = s.dir.y * 3;
          const px = s.dir.y * 4, py = s.dir.x * 4;
          ctx.fillStyle = "#09090b";
          ctx.beginPath(); ctx.arc(cx + ex + px, cy + ey + py, 3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(cx + ex - px, cy + ey - py, 3, 0, Math.PI * 2); ctx.fill();
        }
      });

      // particles
      s.particles = s.particles.filter((p) => p.life < p.max);
      s.particles.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.vx *= 0.92; p.vy *= 0.92; p.life++;
        ctx.globalAlpha = 1 - p.life / p.max;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      });

      // ready overlay hint drawn in DOM instead
    };

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const frame = (now: number) => {
      const dt = now - last; last = now;
      const s = stateRef.current;
      if (s.phase === "playing") {
        acc += dt;
        const step = Math.max(55, BASE_SPEED[s.difficulty] - s.eaten * 3);
        while (acc >= step) { acc -= step; loop(); if (s.phase !== "playing") break; }
      } else {
        acc = 0;
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    intervalRef.current = raf;
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (k === "arrowup" || k === "w") setDir(0, -1);
      else if (k === "arrowdown" || k === "s") setDir(0, 1);
      else if (k === "arrowleft" || k === "a") setDir(-1, 0);
      else if (k === "arrowright" || k === "d") setDir(1, 0);
      else if (k === " " || k === "p") {
        if (phaseRef.current === "ready" || phaseRef.current === "over") start();
        else togglePause();
      }
      else if (k === "enter" && (phaseRef.current === "ready" || phaseRef.current === "over")) start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setDir, start, togglePause]);

  // keep refs in sync
  useEffect(() => { stateRef.current.difficulty = difficulty; }, [difficulty]);
  useEffect(() => { stateRef.current.wrap = wrap; }, [wrap]);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]; touchRef.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchRef.current.x, dy = t.clientY - touchRef.current.y;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
    else setDir(0, dy > 0 ? 1 : -1);
    touchRef.current = null;
  };

  const diffBtn = (d: Difficulty, label: string) => (
    <button
      key={d}
      onClick={() => { setDifficulty(d); sfx.click(); }}
      className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider transition ${difficulty === d ? "bg-lime-400 text-zinc-950" : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-white"}`}
    >{label}</button>
  );

  return (
    <div className="flex flex-col gap-4">
      {/* HUD */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Hud label="Score" value={score} icon={<Trophy className="h-4 w-4 text-lime-400" />} accent="text-lime-300" />
        <Hud label="Best" value={best} icon={<Zap className="h-4 w-4 text-amber-400" />} />
        <Hud label="Length" value={length} icon={<Gauge className="h-4 w-4 text-emerald-400" />} />
        <Hud label="Level" value={level} icon={<Timer className="h-4 w-4 text-rose-400" />} />
      </div>

      {/* Board */}
      <div
        className="scanlines relative overflow-hidden rounded-2xl border-2 border-lime-400/40 bg-zinc-950 shadow-[0_0_40px_rgba(163,230,53,0.12)]"
        onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}
      >
        <canvas ref={canvasRef} width={SIZE} height={SIZE} className="block aspect-square w-full" />

        {phase === "ready" && (
          <Overlay>
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-lime-400 text-zinc-950 animate-floaty">
              <Apple className="h-8 w-8" />
            </div>
            <h3 className="font-mono text-2xl font-extrabold tracking-tight">READY?</h3>
            <p className="mt-1 max-w-xs text-sm text-zinc-400">Eat apples, grow long, grab the golden star for +50. Don't bite yourself!</p>
            <button onClick={start} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-lime-400 px-6 py-3 font-mono text-sm font-extrabold uppercase tracking-wider text-zinc-950 transition hover:bg-lime-300 active:scale-95">
              <Play className="h-4 w-4 fill-current" /> Start Game
            </button>
            <p className="mt-3 font-mono text-[11px] uppercase tracking-widest text-zinc-500">Arrows / WASD / Swipe</p>
          </Overlay>
        )}
        {phase === "paused" && (
          <Overlay>
            <h3 className="font-mono text-2xl font-extrabold">PAUSED</h3>
            <button onClick={togglePause} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-lime-400 px-6 py-3 font-mono text-sm font-extrabold uppercase text-zinc-950 hover:bg-lime-300 active:scale-95">
              <Play className="h-4 w-4 fill-current" /> Resume
            </button>
          </Overlay>
        )}
        {phase === "over" && (
          <Overlay>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.3em] text-rose-400">Game Over</p>
            <p className="mt-2 font-mono text-5xl font-extrabold text-white">{score}</p>
            <p className="mt-1 font-mono text-xs text-zinc-400">Length {length} · Level {level} · Best {best}</p>
            {score >= best && score > 0 && <p className="mt-2 rounded-full bg-amber-400 px-3 py-1 font-mono text-[11px] font-extrabold uppercase text-zinc-950">★ New Best!</p>}
            <button onClick={start} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-lime-400 px-6 py-3 font-mono text-sm font-extrabold uppercase text-zinc-950 hover:bg-lime-300 active:scale-95">
              <RotateCcw className="h-4 w-4" /> Play Again
            </button>
          </Overlay>
        )}

        {bonusLeft > 0 && phase === "playing" && (
          <div className="absolute left-3 top-3 rounded-full bg-amber-400 px-3 py-1 font-mono text-xs font-extrabold text-zinc-950 animate-blink">
            ★ BONUS {bonusLeft}s
          </div>
        )}
      </div>

      {/* Controls row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {diffBtn("chill", "Chill")}
          {diffBtn("normal", "Normal")}
          {diffBtn("turbo", "Turbo")}
        </div>
        <label className="flex cursor-pointer items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-zinc-400">
          <button
            onClick={() => setWrap(!wrap)}
            className={`relative h-6 w-11 rounded-full transition ${wrap ? "bg-lime-400" : "bg-zinc-700"}`}
            aria-label="Toggle wrap walls"
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${wrap ? "left-[22px]" : "left-0.5"}`} />
          </button>
          Wrap walls
        </label>
        <div className="flex gap-2">
          <button onClick={phase === "ready" || phase === "over" ? start : togglePause} className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-4 py-2 font-mono text-xs font-bold uppercase text-white hover:bg-zinc-700 active:scale-95">
            {phase === "playing" ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {phase === "playing" ? "Pause" : phase === "paused" ? "Resume" : "Start"}
          </button>
          <button onClick={start} className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-4 py-2 font-mono text-xs font-bold uppercase text-white hover:bg-zinc-700 active:scale-95">
            <RotateCcw className="h-4 w-4" /> Restart
          </button>
        </div>
      </div>

      {/* D-pad (mobile) */}
      <div className="mx-auto grid w-44 grid-cols-3 gap-2 sm:hidden">
        <span />
        <PadBtn onClick={() => setDir(0, -1)}><ChevronUp className="h-6 w-6" /></PadBtn>
        <span />
        <PadBtn onClick={() => setDir(-1, 0)}><ChevronLeft className="h-6 w-6" /></PadBtn>
        <PadBtn onClick={() => setDir(0, 1)}><ChevronDown className="h-6 w-6" /></PadBtn>
        <PadBtn onClick={() => setDir(1, 0)}><ChevronRight className="h-6 w-6" /></PadBtn>
      </div>
      <p className="text-center font-mono text-[11px] uppercase tracking-widest text-zinc-500">
        {eaten} apples eaten · Space = pause · Golden star = +50
      </p>
    </div>
  );
}

function Hud({ label, value, icon, accent = "text-white" }: { label: string; value: number; icon: React.ReactNode; accent?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-zinc-900 px-4 py-3">
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">{icon}{label}</div>
      <div className={`mt-0.5 font-mono text-2xl font-extrabold leading-none ${accent}`}>{value}</div>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/80 p-6 text-center backdrop-blur-[2px]">
      {children}
    </div>
  );
}

function PadBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-14 items-center justify-center rounded-xl border border-white/10 bg-zinc-800 text-lime-300 active:scale-90 active:bg-lime-400 active:text-zinc-950">
      {children}
    </button>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
