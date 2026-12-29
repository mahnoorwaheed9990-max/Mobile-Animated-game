import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Undo2, Trophy, Crown, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { sfx } from "../utils/sound";

type Grid = number[][];
type Dir = "up" | "down" | "left" | "right";

const emptyGrid = (): Grid => Array.from({ length: 4 }, () => Array(4).fill(0));

function addRandom(g: Grid): Grid {
  const ng = g.map((r) => [...r]);
  const cells: [number, number][] = [];
  ng.forEach((row, y) => row.forEach((v, x) => { if (v === 0) cells.push([x, y]); }));
  if (!cells.length) return ng;
  const [x, y] = cells[Math.floor(Math.random() * cells.length)];
  ng[y][x] = Math.random() < 0.9 ? 2 : 4;
  return ng;
}

function slideRow(row: number[]): { row: number[]; gained: number; merged: boolean } {
  const vals = row.filter((v) => v !== 0);
  let gained = 0, merged = false;
  const out: number[] = [];
  for (let i = 0; i < vals.length; i++) {
    if (i + 1 < vals.length && vals[i] === vals[i + 1]) {
      const m = vals[i] * 2;
      out.push(m); gained += m; merged = true; i++;
    } else out.push(vals[i]);
  }
  while (out.length < 4) out.push(0);
  return { row: out, gained, merged };
}

function moveGrid(g: Grid, dir: Dir): { grid: Grid; gained: number; moved: boolean; maxMerge: number } {
  let gained = 0, moved = false, maxMerge = 0;
  let ng: Grid = emptyGrid();
  const transpose = (m: Grid) => m[0].map((_, i) => m.map((r) => r[i]));

  if (dir === "left" || dir === "right") {
    ng = g.map((row) => {
      const r = dir === "right" ? [...row].reverse() : row;
      const { row: nr, gained: gn, merged } = slideRow(r);
      gained += gn;
      if (merged) maxMerge = Math.max(maxMerge, ...nr);
      const final = dir === "right" ? [...nr].reverse() : nr;
      if (final.some((v, i) => v !== row[i])) moved = true;
      return final;
    });
  } else {
    let t = transpose(g);
    if (dir === "down") t = t.map((r) => [...r].reverse());
    t = t.map((row) => {
      const { row: nr, gained: gn, merged } = slideRow(row);
      gained += gn;
      if (merged) maxMerge = Math.max(maxMerge, ...nr);
      return nr;
    });
    if (dir === "down") t = t.map((r) => [...r].reverse());
    ng = transpose(t);
    moved = ng.some((row, y) => row.some((v, x) => v !== g[y][x]));
  }
  return { grid: ng, gained, moved, maxMerge };
}

function canMove(g: Grid): boolean {
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    if (g[y][x] === 0) return true;
    if (x < 3 && g[y][x] === g[y][x + 1]) return true;
    if (y < 3 && g[y][x] === g[y + 1][x]) return true;
  }
  return false;
}

const TILE_STYLE: Record<number, string> = {
  2: "bg-zinc-700 text-zinc-100",
  4: "bg-zinc-600 text-zinc-100",
  8: "bg-amber-500 text-zinc-950",
  16: "bg-amber-600 text-zinc-950",
  32: "bg-orange-500 text-zinc-950",
  64: "bg-orange-600 text-zinc-950",
  128: "bg-yellow-400 text-zinc-950",
  256: "bg-yellow-500 text-zinc-950",
  512: "bg-lime-400 text-zinc-950",
  1024: "bg-lime-500 text-zinc-950",
  2048: "bg-emerald-400 text-zinc-950",
};

export default function Game2048({
  onScore,
  onGameOver,
  onWin,
}: {
  onScore: (score: number) => void;
  onGameOver: (score: number) => void;
  onWin: (score: number) => void;
}) {
  const [grid, setGrid] = useState<Grid>(() => addRandom(addRandom(emptyGrid())));
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => Number(localStorage.getItem("neon_2048_best") || 0));
  const [moves, setMoves] = useState(0);
  const [over, setOver] = useState(false);
  const [won, setWon] = useState(false);
  const [keepGoing, setKeepGoing] = useState(false);
  const [shake, setShake] = useState(false);
  const [newCells, setNewCells] = useState<Set<string>>(new Set());
  const [mergedCells, setMergedCells] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<{ grid: Grid; score: number; moves: number }[]>([]);

  const gridRef = useRef(grid); gridRef.current = grid;
  const scoreRef = useRef(score); scoreRef.current = score;
  const overRef = useRef(over); overRef.current = over;
  const wonRef = useRef(won); wonRef.current = won;
  const keepRef = useRef(keepGoing); keepRef.current = keepGoing;
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  const newGame = useCallback(() => {
    const g = addRandom(addRandom(emptyGrid()));
    setGrid(g); setScore(0); setMoves(0); setOver(false); setWon(false); setKeepGoing(false);
    setHistory([]); setNewCells(new Set()); setMergedCells(new Set());
    onScore(0);
    sfx.click();
  }, [onScore]);

  const doMove = useCallback((dir: Dir) => {
    if (overRef.current) return;
    if (wonRef.current && !keepRef.current) return;
    const g = gridRef.current;
    const { grid: moved, gained, moved: didMove, maxMerge } = moveGrid(g, dir);
    if (!didMove) { sfx.noMatch(); return; }

    setHistory((h) => [...h.slice(-19), { grid: g, score: scoreRef.current, moves }]);

    const withNew = addRandom(moved);
    // find new cell
    const nc = new Set<string>();
    withNew.forEach((row, y) => row.forEach((v, x) => { if (v !== 0 && moved[y][x] === 0) nc.add(`${x}-${y}`); }));
    const mc = new Set<string>();
    if (maxMerge > 0) {
      withNew.forEach((row, y) => row.forEach((v, x) => { if (v === maxMerge && moved[y][x] === maxMerge) mc.add(`${x}-${y}`); }));
    }

    const newScore = scoreRef.current + gained;
    setGrid(withNew); setScore(newScore); setMoves((m) => m + 1);
    setNewCells(nc); setMergedCells(mc);
    onScore(newScore);
    if (gained > 0) sfx.merge(Math.log2(Math.max(2, maxMerge)) - 1); else sfx.move();

    // win check
    const has2048 = withNew.some((r) => r.includes(2048));
    if (has2048 && !wonRef.current) {
      setWon(true); sfx.win(); onWin(newScore);
    }
    // game over check
    if (!canMove(withNew)) {
      setOver(true); sfx.lose();
      setBest((b) => { const nb = Math.max(b, newScore); localStorage.setItem("neon_2048_best", String(nb)); return nb; });
      onGameOver(newScore);
      setShake(true); setTimeout(() => setShake(false), 400);
    } else {
      setBest((b) => { if (newScore > b) { localStorage.setItem("neon_2048_best", String(newScore)); return newScore; } return b; });
    }
  }, [moves, onScore, onGameOver, onWin]);

  const historyRef = useRef(history); historyRef.current = history;
  const undo = useCallback(() => {
    const h = historyRef.current;
    if (!h.length) return;
    const last = h[h.length - 1];
    setHistory(h.slice(0, -1));
    setGrid(last.grid); setScore(last.score); setMoves(last.moves); setOver(false);
    onScore(last.score);
    sfx.click();
  }, [onScore]);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const map: Record<string, Dir> = { arrowup: "up", w: "up", arrowdown: "down", s: "down", arrowleft: "left", a: "left", arrowright: "right", d: "right" };
      if (map[k]) { e.preventDefault(); doMove(map[k]); }
      else if (k === "u") undo();
      else if (k === "n") newGame();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doMove, undo, newGame]);

  const onTouchStart = (e: React.TouchEvent) => { const t = e.touches[0]; touchRef.current = { x: t.clientX, y: t.clientY }; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchRef.current.x, dy = t.clientY - touchRef.current.y;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? "right" : "left");
    else doMove(dy > 0 ? "down" : "up");
    touchRef.current = null;
  };

  const maxTile = Math.max(...grid.flat(), 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <Hud label="Score" value={score} icon={<Trophy className="h-4 w-4 text-amber-400" />} accent="text-amber-300" />
        <Hud label="Best" value={best} icon={<Crown className="h-4 w-4 text-yellow-400" />} />
        <Hud label="Moves" value={moves} icon={<Sparkles className="h-4 w-4 text-lime-400" />} />
      </div>

      <div
        className={`scanlines relative overflow-hidden rounded-2xl border-2 border-amber-400/40 bg-zinc-950 p-3 shadow-[0_0_40px_rgba(251,191,36,0.10)] sm:p-4 ${shake ? "animate-shake" : ""}`}
        onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}
      >
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {grid.map((row, y) =>
            row.map((v, x) => {
              const key = `${x}-${y}`;
              const isNew = newCells.has(key);
              const isMerged = mergedCells.has(key);
              return (
                <div
                  key={key}
                  className={`flex aspect-square items-center justify-center rounded-xl font-mono font-extrabold transition-all duration-150 ${
                    v === 0 ? "bg-zinc-800/70" : TILE_STYLE[v] || "bg-emerald-300 text-zinc-950"
                  } ${isNew ? "animate-pop" : ""} ${isMerged ? "animate-pop ring-4 ring-white/40" : ""} ${
                    v >= 1024 ? "text-xl sm:text-3xl" : v >= 128 ? "text-2xl sm:text-4xl" : "text-3xl sm:text-5xl"
                  }`}
                >
                  {v > 0 ? v : ""}
                </div>
              );
            })
          )}
        </div>

        {won && !keepGoing && !over && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/85 p-6 text-center backdrop-blur-[2px]">
            <Crown className="mb-2 h-12 w-12 text-amber-400 animate-floaty" />
            <h3 className="font-mono text-3xl font-extrabold">2048!</h3>
            <p className="mt-1 text-sm text-zinc-400">You reached the legendary tile. Score {score} in {moves} moves.</p>
            <div className="mt-5 flex gap-3">
              <button onClick={() => { setKeepGoing(true); sfx.click(); }} className="rounded-xl bg-amber-400 px-5 py-3 font-mono text-sm font-extrabold uppercase text-zinc-950 hover:bg-amber-300 active:scale-95">Keep Going</button>
              <button onClick={newGame} className="rounded-xl bg-zinc-800 px-5 py-3 font-mono text-sm font-extrabold uppercase text-white hover:bg-zinc-700 active:scale-95">New Game</button>
            </div>
          </div>
        )}
        {over && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/85 p-6 text-center backdrop-blur-[2px]">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.3em] text-rose-400">No Moves Left</p>
            <p className="mt-2 font-mono text-5xl font-extrabold">{score}</p>
            <p className="mt-1 font-mono text-xs text-zinc-400">Best tile {maxTile} · {moves} moves · Best {best}</p>
            <div className="mt-5 flex gap-3">
              <button onClick={undo} disabled={!history.length} className="inline-flex items-center gap-2 rounded-xl bg-zinc-800 px-5 py-3 font-mono text-sm font-extrabold uppercase text-white hover:bg-zinc-700 disabled:opacity-40 active:scale-95">
                <Undo2 className="h-4 w-4" /> Undo
              </button>
              <button onClick={newGame} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 font-mono text-sm font-extrabold uppercase text-zinc-950 hover:bg-amber-300 active:scale-95">
                <RotateCcw className="h-4 w-4" /> Retry
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button onClick={newGame} className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-4 py-2 font-mono text-xs font-bold uppercase text-white hover:bg-zinc-700 active:scale-95">
            <RotateCcw className="h-4 w-4" /> New Game
          </button>
          <button onClick={undo} disabled={!history.length} className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-4 py-2 font-mono text-xs font-bold uppercase text-white hover:bg-zinc-700 disabled:opacity-40 active:scale-95">
            <Undo2 className="h-4 w-4" /> Undo
          </button>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-widest text-zinc-500">Arrows / WASD / Swipe · U = undo · N = new</p>
      </div>

      <div className="mx-auto grid w-44 grid-cols-3 gap-2 sm:hidden">
        <span />
        <PadBtn onClick={() => doMove("up")}><ChevronUp className="h-6 w-6" /></PadBtn>
        <span />
        <PadBtn onClick={() => doMove("left")}><ChevronLeft className="h-6 w-6" /></PadBtn>
        <PadBtn onClick={() => doMove("down")}><ChevronDown className="h-6 w-6" /></PadBtn>
        <PadBtn onClick={() => doMove("right")}><ChevronRight className="h-6 w-6" /></PadBtn>
      </div>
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

function PadBtn({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-14 items-center justify-center rounded-xl border border-white/10 bg-zinc-800 text-amber-300 active:scale-90 active:bg-amber-400 active:text-zinc-950">
      {children}
    </button>
  );
}
