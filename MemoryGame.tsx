import { useCallback, useEffect, useRef, useState } from "react";
import { Rocket, Crown, Gem, Zap, Heart, Star, Ghost, Cherry, Anchor, Bell, Cat, Dog, RotateCcw, Timer, MousePointerClick, Flame, Trophy } from "lucide-react";
import { sfx } from "../utils/sound";

const ICONS = [
  { icon: Rocket, color: "text-rose-400", bg: "bg-rose-400/15" },
  { icon: Crown, color: "text-amber-400", bg: "bg-amber-400/15" },
  { icon: Gem, color: "text-cyan-300", bg: "bg-cyan-300/15" },
  { icon: Zap, color: "text-yellow-300", bg: "bg-yellow-300/15" },
  { icon: Heart, color: "text-pink-400", bg: "bg-pink-400/15" },
  { icon: Star, color: "text-orange-300", bg: "bg-orange-300/15" },
  { icon: Ghost, color: "text-violet-300", bg: "bg-violet-300/15" },
  { icon: Cherry, color: "text-red-400", bg: "bg-red-400/15" },
  { icon: Anchor, color: "text-sky-300", bg: "bg-sky-300/15" },
  { icon: Bell, color: "text-lime-300", bg: "bg-lime-300/15" },
  { icon: Cat, color: "text-emerald-300", bg: "bg-emerald-300/15" },
  { icon: Dog, color: "text-teal-300", bg: "bg-teal-300/15" },
];

type Difficulty = "easy" | "normal" | "hard";
const PAIRS: Record<Difficulty, number> = { easy: 6, normal: 8, hard: 12 };
const COLS: Record<Difficulty, string> = { easy: "grid-cols-4", normal: "grid-cols-4", hard: "grid-cols-4 sm:grid-cols-6" };

interface Card { id: number; pair: number; matched: boolean }

function shuffledDeck(pairs: number): Card[] {
  const deck: Card[] = [];
  for (let p = 0; p < pairs; p++) { deck.push({ id: p * 2, pair: p, matched: false }); deck.push({ id: p * 2 + 1, pair: p, matched: false }); }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function fmtTime(s: number) {
  const m = Math.floor(s / 60), sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export default function MemoryGame({
  onScore,
  onWin,
}: {
  onScore: (score: number) => void;
  onWin: (score: number, moves: number, seconds: number) => void;
}) {
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [deck, setDeck] = useState<Card[]>(() => shuffledDeck(PAIRS.normal));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [won, setWon] = useState(false);
  const [streak, setStreak] = useState(0);
  const [bestTime, setBestTime] = useState<number | null>(() => {
    const v = localStorage.getItem("neon_memory_best");
    return v ? Number(v) : null;
  });
  const [lock, setLock] = useState(false);
  const [lastMatch, setLastMatch] = useState<number | null>(null);

  const deckRef = useRef(deck); deckRef.current = deck;
  const flippedRef = useRef(flipped); flippedRef.current = flipped;
  const lockRef = useRef(lock); lockRef.current = lock;
  const wonRef = useRef(won); wonRef.current = won;

  const pairs = PAIRS[difficulty];
  const matchedCount = deck.filter((c) => c.matched).length / 2;

  const newGame = useCallback((d: Difficulty = difficulty) => {
    setDeck(shuffledDeck(PAIRS[d]));
    setFlipped([]); setMoves(0); setSeconds(0); setStarted(false); setWon(false);
    setStreak(0); setLock(false); setLastMatch(null);
    onScore(0);
    sfx.click();
  }, [difficulty, onScore]);

  // timer
  useEffect(() => {
    if (!started || won) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [started, won]);

  const flip = (card: Card) => {
    if (lockRef.current || wonRef.current) return;
    if (card.matched || flippedRef.current.includes(card.id)) return;
    if (!started) setStarted(true);
    sfx.flip();
    const next = [...flippedRef.current, card.id];
    setFlipped(next);

    if (next.length === 2) {
      const [a, b] = next.map((id) => deckRef.current.find((c) => c.id === id)!);
      const newMoves = moves + 1;
      setMoves(newMoves);
      setLock(true);
      if (a.pair === b.pair) {
        setTimeout(() => {
          setDeck((d) => d.map((c) => (c.pair === a.pair ? { ...c, matched: true } : c)));
          setFlipped([]); setLock(false);
          setStreak((s) => {
            const ns = s + 1;
            const pts = 100 + ns * 25;
            onScore(pts);
            return ns;
          });
          setLastMatch(a.pair);
          sfx.match();
          // win check
          const remaining = deckRef.current.filter((c) => !c.matched && c.pair !== a.pair).length;
          if (remaining === 0) {
            setWon(true); sfx.win();
            setBestTime((bt) => {
              const t = seconds;
              if (bt === null || t < bt) { localStorage.setItem("neon_memory_best", String(t)); return t; }
              return bt;
            });
            onWin(0, newMoves, seconds);
          }
        }, 420);
      } else {
        setTimeout(() => {
          setFlipped([]); setLock(false); setStreak(0);
          sfx.noMatch();
        }, 750);
      }
    }
  };

  const stars = (() => {
    if (!won) return 0;
    const par = pairs * 2;
    if (moves <= par * 1.4 && seconds <= pairs * 8) return 3;
    if (moves <= par * 2.2) return 2;
    return 1;
  })();

  const diffBtn = (d: Difficulty, label: string) => (
    <button
      key={d}
      onClick={() => { setDifficulty(d); newGame(d); }}
      className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-wider transition ${difficulty === d ? "bg-rose-400 text-zinc-950" : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-white"}`}
    >{label}</button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Hud label="Pairs" value={`${matchedCount}/${pairs}`} icon={<Gem className="h-4 w-4 text-rose-400" />} accent="text-rose-300" />
        <Hud label="Moves" value={moves} icon={<MousePointerClick className="h-4 w-4 text-amber-400" />} />
        <Hud label="Time" value={fmtTime(seconds)} icon={<Timer className="h-4 w-4 text-cyan-300" />} />
        <Hud label="Streak" value={`x${streak}`} icon={<Flame className="h-4 w-4 text-orange-400" />} accent={streak >= 2 ? "text-orange-300" : "text-white"} />
      </div>

      <div className="scanlines relative overflow-hidden rounded-2xl border-2 border-rose-400/40 bg-zinc-950 p-3 shadow-[0_0_40px_rgba(251,113,133,0.10)] sm:p-4">
        <div className={`grid ${COLS[difficulty]} gap-2 sm:gap-3`}>
          {deck.map((card) => {
            const isFlipped = flipped.includes(card.id) || card.matched;
            const meta = ICONS[card.pair % ICONS.length];
            const Icon = meta.icon;
            const isLast = lastMatch === card.pair && card.matched;
            return (
              <button
                key={card.id}
                onClick={() => flip(card)}
                className="flip-scene aspect-square"
                aria-label={isFlipped ? "card revealed" : "flip card"}
              >
                <div className={`flip-inner ${isFlipped ? "flipped" : ""}`}>
                  {/* back (face down) */}
                  <div className="flip-face flex items-center justify-center rounded-xl border-2 border-rose-400/30 bg-zinc-800 transition hover:border-rose-400/70 hover:bg-zinc-700">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-400/15 font-mono text-lg font-extrabold text-rose-400 sm:h-12 sm:w-12">?</span>
                  </div>
                  {/* front (face up) */}
                  <div className={`flip-face flip-back flex items-center justify-center rounded-xl border-2 ${card.matched ? "border-rose-400 bg-rose-400/10" : "border-white/15 bg-zinc-900"} ${isLast ? "animate-pop" : ""}`}>
                    <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${meta.bg} sm:h-14 sm:w-14`}>
                      <Icon className={`h-6 w-6 sm:h-8 sm:w-8 ${meta.color}`} />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {won && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/85 p-6 text-center backdrop-blur-[2px]">
            <Trophy className="mb-2 h-12 w-12 text-amber-400 animate-floaty" />
            <h3 className="font-mono text-3xl font-extrabold">YOU WIN!</h3>
            <div className="mt-2 flex gap-1">
              {[1, 2, 3].map((i) => (
                <Star key={i} className={`h-7 w-7 ${i <= stars ? "fill-amber-400 text-amber-400" : "text-zinc-600"}`} />
              ))}
            </div>
            <p className="mt-2 font-mono text-sm text-zinc-300">{moves} moves · {fmtTime(seconds)} · {difficulty} mode</p>
            <p className="font-mono text-xs text-zinc-500">Best time: {bestTime !== null ? fmtTime(bestTime) : "—"}</p>
            <button onClick={() => newGame()} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-rose-400 px-6 py-3 font-mono text-sm font-extrabold uppercase text-zinc-950 hover:bg-rose-300 active:scale-95">
              <RotateCcw className="h-4 w-4" /> Play Again
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {diffBtn("easy", "Easy 6")}
          {diffBtn("normal", "Normal 8")}
          {diffBtn("hard", "Hard 12")}
        </div>
        <button onClick={() => newGame()} className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-4 py-2 font-mono text-xs font-bold uppercase text-white hover:bg-zinc-700 active:scale-95">
          <RotateCcw className="h-4 w-4" /> Shuffle
        </button>
      </div>
      <p className="text-center font-mono text-[11px] uppercase tracking-widest text-zinc-500">
        Match all pairs · Streaks earn bonus points · Best time {bestTime !== null ? fmtTime(bestTime) : "—"}
      </p>
    </div>
  );
}

function Hud({ label, value, icon, accent = "text-white" }: { label: string; value: string | number; icon: React.ReactNode; accent?: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-zinc-900 px-4 py-3">
      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">{icon}{label}</div>
      <div className={`mt-0.5 font-mono text-2xl font-extrabold leading-none ${accent}`}>{value}</div>
    </div>
  );
}
