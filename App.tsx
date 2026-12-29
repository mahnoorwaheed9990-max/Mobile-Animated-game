import { useCallback, useEffect, useRef, useState } from "react";
import {
  Gamepad2, Volume2, VolumeX, RotateCcw, Trophy, Zap, Apple, Grid3X3, Brain,
  Play, Crown, Flame, Target, Keyboard, MousePointerClick, Award, Sparkles, X,
  ChevronRight, Timer, Swords,
} from "lucide-react";
import SnakeGame from "./games/SnakeGame";
import Game2048 from "./games/Game2048";
import MemoryGame from "./games/MemoryGame";
import { setSoundEnabled, sfx } from "./utils/sound";

type GameId = "snake" | "2048" | "memory";

interface Toast { id: number; title: string; desc: string; icon: React.ReactNode }

const GAMES: {
  id: GameId; name: string; tagline: string; icon: React.ReactNode;
  accent: string; accentText: string; accentBg: string; border: string;
  bestKey: string; how: string[]; controls: string;
}[] = [
  {
    id: "snake", name: "Neon Snake", tagline: "Eat. Grow. Don't bite yourself.",
    icon: <Apple className="h-7 w-7" />,
    accent: "bg-lime-400", accentText: "text-lime-300", accentBg: "bg-lime-400/10", border: "border-lime-400",
    bestKey: "neon_snake_best",
    how: ["Steer the snake with arrow keys, WASD, swipe, or the on-screen pad.", "Apples = +10. Golden star = +50 (it disappears fast!).", "Speed rises every 5 apples. Walls kill — unless Wrap is on."],
    controls: "Arrows / WASD · Space = pause",
  },
  {
    id: "2048", name: "2048", tagline: "Slide, merge, reach the legendary tile.",
    icon: <Grid3X3 className="h-7 w-7" />,
    accent: "bg-amber-400", accentText: "text-amber-300", accentBg: "bg-amber-400/10", border: "border-amber-400",
    bestKey: "neon_2048_best",
    how: ["Slide the whole board — matching tiles merge into one.", "Chain merges to build huge scores. Plan ahead, don't trap big tiles.", "Reach 2048 to win, then keep going for a bigger score."],
    controls: "Arrows / WASD · U = undo · N = new game",
  },
  {
    id: "memory", name: "Memory Match", tagline: "Flip cards, find pairs, beat the clock.",
    icon: <Brain className="h-7 w-7" />,
    accent: "bg-rose-400", accentText: "text-rose-300", accentBg: "bg-rose-400/10", border: "border-rose-400",
    bestKey: "neon_memory_best",
    how: ["Flip two cards at a time. Match the pair to keep them.", "Consecutive matches build a streak bonus (+25 each).", "Finish fast with few moves to earn 3 stars."],
    controls: "Click / tap cards to flip",
  },
];

export default function App() {
  const [active, setActive] = useState<GameId>("snake");
  const [sound, setSound] = useState(true);
  const [xp, setXp] = useState(() => Number(localStorage.getItem("neon_xp") || 0));
  const [gamesPlayed, setGamesPlayed] = useState(() => Number(localStorage.getItem("neon_games") || 0));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [bests, setBests] = useState<Record<string, number>>(() => ({
    snake: Number(localStorage.getItem("neon_snake_best") || 0),
    "2048": Number(localStorage.getItem("neon_2048_best") || 0),
    memory: Number(localStorage.getItem("neon_memory_best") || 0),
  }));
  const toastId = useRef(0);
  const lastScoreRef = useRef<Record<string, number>>({ snake: 0, "2048": 0, memory: 0 });
  const [achievements, setAchievements] = useState<Set<string>>(() => new Set(JSON.parse(localStorage.getItem("neon_ach") || "[]")));
  const achievementsRef = useRef(achievements);
  achievementsRef.current = achievements;

  const level = Math.floor(xp / 1000) + 1;
  const levelProgress = (xp % 1000) / 1000;

  const pushToast = useCallback((title: string, desc: string, icon: React.ReactNode) => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, title, desc, icon }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const award = useCallback((key: string, title: string, desc: string, icon: React.ReactNode) => {
    if (achievementsRef.current.has(key)) return;
    const next = new Set(achievementsRef.current);
    next.add(key);
    setAchievements(next);
    localStorage.setItem("neon_ach", JSON.stringify([...next]));
    pushToast(title, desc, icon);
    sfx.levelUp();
  }, [pushToast]);

  const addXp = useCallback((n: number) => {
    setXp((prev) => {
      const next = prev + n;
      localStorage.setItem("neon_xp", String(next));
      const newLevel = Math.floor(next / 1000) + 1;
      const oldLevel = Math.floor(prev / 1000) + 1;
      if (newLevel > oldLevel) {
        setTimeout(() => pushToast(`Level ${newLevel}!`, "You leveled up. Keep grinding!", <Sparkles className="h-5 w-5 text-amber-400" />), 50);
        sfx.levelUp();
      }
      return next;
    });
  }, [pushToast]);

  const bumpGames = useCallback(() => {
    setGamesPlayed((g) => { const n = g + 1; localStorage.setItem("neon_games", String(n)); return n; });
  }, []);

  const refreshBests = useCallback(() => {
    setBests({
      snake: Number(localStorage.getItem("neon_snake_best") || 0),
      "2048": Number(localStorage.getItem("neon_2048_best") || 0),
      memory: Number(localStorage.getItem("neon_memory_best") || 0),
    });
  }, []);

  // score handlers (stable)
  const handleSnakeScore = useCallback((score: number) => {
    const delta = score - lastScoreRef.current.snake;
    lastScoreRef.current.snake = score;
    if (delta > 0) addXp(delta);
  }, [addXp]);
  const handleSnakeOver = useCallback((score: number) => {
    bumpGames(); refreshBests();
    if (score >= 100) award("snake100", "Snake Charmer", "Scored 100+ in Neon Snake", <Apple className="h-5 w-5 text-lime-400" />);
    if (score >= 300) award("snake300", "Serpent Legend", "Scored 300+ in Neon Snake", <Crown className="h-5 w-5 text-amber-400" />);
    award("first", "First Blood", "Finished your first game", <Gamepad2 className="h-5 w-5 text-lime-400" />);
  }, [addXp, bumpGames, refreshBests, award]);

  const handle2048Score = useCallback((score: number) => {
    const delta = score - lastScoreRef.current["2048"];
    lastScoreRef.current["2048"] = score;
    if (delta > 0) addXp(Math.round(delta / 2));
  }, [addXp]);
  const handle2048Over = useCallback((score: number) => {
    bumpGames(); refreshBests();
    if (score >= 5000) award("2048big", "Tile Titan", "Scored 5,000+ in 2048", <Grid3X3 className="h-5 w-5 text-amber-400" />);
    award("first", "First Blood", "Finished your first game", <Gamepad2 className="h-5 w-5 text-lime-400" />);
  }, [bumpGames, refreshBests, award]);
  const handle2048Win = useCallback((score: number) => {
    addXp(500);
    award("2048win", "Legendary!", "Reached the 2048 tile", <Crown className="h-5 w-5 text-amber-400" />);
    pushToast("2048 Reached!", `+500 XP bonus · Score ${score}`, <Crown className="h-5 w-5 text-amber-400" />);
  }, [addXp, award, pushToast]);

  const handleMemoryScore = useCallback((pts: number) => { addXp(pts); }, [addXp]);
  const handleMemoryWin = useCallback((_: number, moves: number, seconds: number) => {
    bumpGames(); refreshBests();
    addXp(200);
    award("memwin", "Sharp Mind", "Won a Memory Match game", <Brain className="h-5 w-5 text-rose-400" />);
    award("first", "First Blood", "Finished your first game", <Gamepad2 className="h-5 w-5 text-lime-400" />);
    pushToast("Memory Cleared!", `${moves} moves in ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} · +200 XP`, <Trophy className="h-5 w-5 text-amber-400" />);
  }, [addXp, bumpGames, refreshBests, award, pushToast]);

  // switch game resets score tracking
  const switchGame = (id: GameId) => {
    setActive(id);
    lastScoreRef.current = { snake: 0, "2048": 0, memory: 0 };
    sfx.click();
    refreshBests();
  };

  // number keys to switch
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "1") switchGame("snake");
      if (e.key === "2") switchGame("2048");
      if (e.key === "3") switchGame("memory");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleSound = () => {
    setSound((s) => { setSoundEnabled(!s); return !s; });
    sfx.click();
  };

  const resetAll = () => {
    ["neon_xp", "neon_games", "neon_snake_best", "neon_2048_best", "neon_memory_best", "neon_ach"].forEach((k) => localStorage.removeItem(k));
    setAchievements(new Set());
    setXp(0); setGamesPlayed(0); refreshBests();
    pushToast("Stats Reset", "All scores and XP cleared", <RotateCcw className="h-5 w-5 text-zinc-300" />);
    sfx.click();
  };

  const activeGame = GAMES.find((g) => g.id === active)!;
  const totalBest = bests.snake + bests["2048"] + bests.memory;

  return (
    <div className="min-h-screen bg-zinc-950 bg-grid text-zinc-50">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-400 text-zinc-950">
              <Gamepad2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-mono text-lg font-extrabold leading-none tracking-tight sm:text-xl">NEON<span className="text-lime-400">ARCADE</span></h1>
              <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-zinc-500">3 games · 1 cabinet</p>
            </div>
          </div>

          {/* XP bar */}
          <div className="hidden items-center gap-3 md:flex">
            <div className="w-48">
              <div className="flex justify-between font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                <span>Level {level}</span><span>{xp} XP</span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-zinc-800">
                <div className="h-full rounded-full bg-lime-400 transition-all duration-500" style={{ width: `${levelProgress * 100}%` }} />
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-400">
              <Zap className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={toggleSound} className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-zinc-900 text-zinc-300 hover:bg-zinc-800" aria-label="Toggle sound">
              {sound ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
            </button>
            <button onClick={resetAll} className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-zinc-900 text-zinc-300 hover:bg-zinc-800" aria-label="Reset stats">
              <RotateCcw className="h-5 w-5" />
            </button>
          </div>
        </div>
        {/* mobile XP */}
        <div className="border-t border-white/5 px-4 py-2 md:hidden">
          <div className="flex justify-between font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            <span>Level {level}</span><span>{xp} XP</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-lime-400" style={{ width: `${levelProgress * 100}%` }} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Hero */}
        <div className="mb-6 flex flex-col gap-4 sm:mb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.3em] text-lime-400">Insert coin · Press start</p>
            <h2 className="mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
              Pick a game.<br className="sm:hidden" /> <span className="text-zinc-500">Chase the high score.</span>
            </h2>
          </div>
          <div className="grid grid-cols-3 gap-3 lg:w-[420px]">
            <Stat label="Games" value={gamesPlayed} icon={<Swords className="h-4 w-4 text-lime-400" />} />
            <Stat label="XP" value={xp} icon={<Zap className="h-4 w-4 text-amber-400" />} />
            <Stat label="Best Sum" value={totalBest} icon={<Trophy className="h-4 w-4 text-rose-400" />} />
          </div>
        </div>

        {/* Game picker */}
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          {GAMES.map((g, i) => {
            const isActive = g.id === active;
            const bestVal = bests[g.id];
            return (
              <button
                key={g.id}
                onClick={() => switchGame(g.id)}
                className={`group relative overflow-hidden rounded-2xl border-2 p-4 text-left transition-all sm:p-5 ${
                  isActive ? `${g.border} bg-zinc-900` : "border-white/10 bg-zinc-900/60 hover:border-white/25 hover:bg-zinc-900"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${g.accent} text-zinc-950`}>
                    {g.icon}
                  </div>
                  <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-widest ${isActive ? `${g.accent} text-zinc-950` : "bg-zinc-800 text-zinc-500"}`}>
                    {isActive ? "Playing" : `Press ${i + 1}`}
                  </span>
                </div>
                <h3 className="mt-3 font-mono text-xl font-extrabold tracking-tight">{g.name}</h3>
                <p className="mt-0.5 text-sm text-zinc-400">{g.tagline}</p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold uppercase tracking-widest text-zinc-500">
                    Best: <span className={g.accentText}>{g.id === "memory" ? (bestVal ? `${Math.floor(bestVal / 60)}:${String(bestVal % 60).padStart(2, "0")}` : "—") : bestVal || "—"}</span>
                  </span>
                  <span className={`inline-flex items-center gap-1 font-mono text-xs font-extrabold uppercase ${g.accentText}`}>
                    {isActive ? "In cabinet" : "Play"} <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Game + sidebar */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="rounded-3xl border border-white/10 bg-zinc-900/40 p-4 sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${activeGame.accent} text-zinc-950`}>{activeGame.icon}</div>
                <div>
                  <h3 className="font-mono text-lg font-extrabold leading-none">{activeGame.name}</h3>
                  <p className="mt-0.5 text-xs text-zinc-500">{activeGame.tagline}</p>
                </div>
              </div>
              <span className="hidden items-center gap-1.5 rounded-full bg-zinc-800 px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-400 sm:inline-flex">
                <Keyboard className="h-3.5 w-3.5" /> {activeGame.controls}
              </span>
            </div>

            <div className="mx-auto max-w-[560px]">
              {active === "snake" && <SnakeGame onScore={handleSnakeScore} onGameOver={handleSnakeOver} />}
              {active === "2048" && <Game2048 onScore={handle2048Score} onGameOver={handle2048Over} onWin={handle2048Win} />}
              {active === "memory" && <MemoryGame onScore={handleMemoryScore} onWin={handleMemoryWin} />}
            </div>
          </section>

          {/* Sidebar */}
          <aside className="flex flex-col gap-4">
            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5">
              <h4 className="flex items-center gap-2 font-mono text-sm font-extrabold uppercase tracking-widest">
                <Target className={`h-4 w-4 ${activeGame.accentText}`} /> How to play
              </h4>
              <ul className="mt-3 space-y-2.5">
                {activeGame.how.map((h, i) => (
                  <li key={i} className="flex gap-2.5 text-sm leading-snug text-zinc-400">
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${activeGame.accentBg} font-mono text-[11px] font-extrabold ${activeGame.accentText}`}>{i + 1}</span>
                    {h}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-zinc-800/70 px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-400">
                <MousePointerClick className="h-4 w-4 shrink-0" /> {activeGame.controls}
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5">
              <h4 className="flex items-center gap-2 font-mono text-sm font-extrabold uppercase tracking-widest">
                <Trophy className="h-4 w-4 text-amber-400" /> High scores
              </h4>
              <div className="mt-3 space-y-2">
                <ScoreRow name="Neon Snake" value={bests.snake || "—"} active={active === "snake"} />
                <ScoreRow name="2048" value={bests["2048"] || "—"} active={active === "2048"} />
                <ScoreRow name="Memory (best time)" value={bests.memory ? `${Math.floor(bests.memory / 60)}:${String(bests.memory % 60).padStart(2, "0")}` : "—"} active={active === "memory"} />
              </div>
              <p className="mt-3 flex items-center gap-1.5 font-mono text-[11px] text-zinc-500">
                <Flame className="h-3.5 w-3.5 text-orange-400" /> Earn XP for every point. Level up every 1,000 XP.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5">
              <h4 className="flex items-center gap-2 font-mono text-sm font-extrabold uppercase tracking-widest">
                <Award className="h-4 w-4 text-lime-400" /> Achievements
              </h4>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Ach unlocked={achievements.has("first")} label="First Blood" />
                <Ach unlocked={achievements.has("snake100")} label="Snake 100+" />
                <Ach unlocked={achievements.has("snake300")} label="Serpent 300+" />
                <Ach unlocked={achievements.has("2048win")} label="Reach 2048" />
                <Ach unlocked={achievements.has("2048big")} label="Tile Titan" />
                <Ach unlocked={achievements.has("memwin")} label="Sharp Mind" />
              </div>
              <p className="mt-3 font-mono text-[11px] text-zinc-500">Unlock badges by playing. They pop up in the corner.</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-5">
              <h4 className="flex items-center gap-2 font-mono text-sm font-extrabold uppercase tracking-widest">
                <Timer className="h-4 w-4 text-cyan-300" /> Pro tips
              </h4>
              <ul className="mt-3 space-y-2 text-sm text-zinc-400">
                <li>· Snake: cut corners close to the wall to trap the apple.</li>
                <li>· 2048: keep your biggest tile in a corner and build toward it.</li>
                <li>· Memory: say each card's icon out loud as you flip it.</li>
              </ul>
            </div>
          </aside>
        </div>

        <footer className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 font-mono text-[11px] uppercase tracking-widest text-zinc-600 sm:flex-row">
          <span className="flex items-center gap-2"><Gamepad2 className="h-4 w-4 text-lime-400" /> Neon Arcade — built for quick breaks</span>
          <span>Keys 1 / 2 / 3 switch games · Scores saved locally</span>
        </footer>
      </main>

      {/* Toasts */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="animate-toast pointer-events-auto flex items-start gap-3 rounded-2xl border border-white/15 bg-zinc-900 p-4 shadow-2xl">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-800">{t.icon}</div>
            <div className="min-w-0 flex-1">
              <p className="font-mono text-sm font-extrabold">{t.title}</p>
              <p className="text-sm text-zinc-400">{t.desc}</p>
            </div>
            <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} className="text-zinc-500 hover:text-white" aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* floating play hint */}
      <div className="pointer-events-none fixed bottom-4 left-4 z-40 hidden items-center gap-2 rounded-full border border-white/10 bg-zinc-900/90 px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-400 lg:flex">
        <Play className="h-3.5 w-3.5 text-lime-400" /> {activeGame.name} loaded
      </div>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-zinc-900/60 px-4 py-3">
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">{icon}{label}</div>
      <div className="mt-0.5 font-mono text-2xl font-extrabold leading-none">{value}</div>
    </div>
  );
}

function ScoreRow({ name, value, active }: { name: string; value: string | number; active: boolean }) {
  return (
    <div className={`flex items-center justify-between rounded-xl px-3 py-2.5 ${active ? "bg-zinc-800" : "bg-zinc-800/40"}`}>
      <span className="text-sm text-zinc-300">{name}</span>
      <span className="font-mono text-sm font-extrabold text-amber-300">{value}</span>
    </div>
  );
}

function Ach({ unlocked, label }: { unlocked: boolean; label: string }) {
  return (
    <div className={`flex items-center gap-2 rounded-xl px-3 py-2.5 ${unlocked ? "bg-amber-400/10 text-amber-300" : "bg-zinc-800/50 text-zinc-600"}`}>
      <Award className="h-4 w-4 shrink-0" />
      <span className="font-mono text-[11px] font-bold uppercase tracking-wide">{label}</span>
    </div>
  );
}
