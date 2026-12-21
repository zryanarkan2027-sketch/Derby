import { useState, useEffect } from 'react';
import { Trophy } from 'lucide-react';

interface MatchPollProps {
  matchId: string;
  homeName: string;
  awayName: string;
}

type VoteChoice = 'home' | 'draw' | 'away';

export default function MatchPoll({ matchId, homeName, awayName }: MatchPollProps) {
  const storageKey = 'derby_poll_' + matchId;
  const [selected, setSelected] = useState<VoteChoice | null>(null);
  const [counts, setCounts] = useState<{ home: number; draw: number; away: number }>({
    home: 12,
    draw: 4,
    away: 9,
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey) as VoteChoice | null;
      if (saved && (saved === 'home' || saved === 'draw' || saved === 'away')) {
        setSelected(saved);
      }
      // Generate consistent initial community numbers based on matchId
      let hash = 0;
      for (let i = 0; i < matchId.length; i++) {
        hash = (hash << 5) - hash + matchId.charCodeAt(i);
        hash |= 0;
      }
      const abs = Math.abs(hash);
      const baseHome = 15 + (abs % 25);
      const baseDraw = 5 + ((abs >> 3) % 12);
      const baseAway = 12 + ((abs >> 5) % 22);
      setCounts({
        home: baseHome + (saved === 'home' ? 1 : 0),
        draw: baseDraw + (saved === 'draw' ? 1 : 0),
        away: baseAway + (saved === 'away' ? 1 : 0),
      });
    } catch {
      // ignore storage errors
    }
  }, [matchId, storageKey]);

  const handleVote = (choice: VoteChoice) => {
    if (selected) return;
    setSelected(choice);
    setCounts((prev) => ({
      ...prev,
      [choice]: prev[choice] + 1,
    }));
    try {
      localStorage.setItem(storageKey, choice);
    } catch {
      // ignore
    }
  };

  const total = counts.home + counts.draw + counts.away;
  const homePct = Math.round((counts.home / total) * 100);
  const drawPct = Math.round((counts.draw / total) * 100);
  const awayPct = Math.max(0, 100 - homePct - drawPct);

  return (
    <div className="glass-card border border-white/10 rounded-xl p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-accent-400" />
          <span className="text-sm font-bold text-white">پێشبینیت چییە؟ کێ یارییەکە دەباتەوە؟</span>
        </div>
        {selected && (
          <span className="text-[11px] text-slatey-400">{total} دەنگ</span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => handleVote('home')}
          disabled={Boolean(selected)}
          className={
            selected === 'home'
              ? 'relative overflow-hidden rounded-xl border border-accent-500 bg-accent-500/20 px-3 py-2.5 text-center transition-all'
              : 'relative overflow-hidden rounded-xl border border-white/10 bg-bg-700/60 hover:bg-bg-600 px-3 py-2.5 text-center transition-all disabled:opacity-90'
          }
        >
          <div className="relative z-10 flex flex-col items-center gap-1">
            <span className="text-xs font-bold text-white truncate max-w-full">{homeName}</span>
            {selected && (
              <span className="text-sm font-extrabold text-accent-400">{homePct}%</span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleVote('draw')}
          disabled={Boolean(selected)}
          className={
            selected === 'draw'
              ? 'relative overflow-hidden rounded-xl border border-accent-500 bg-accent-500/20 px-3 py-2.5 text-center transition-all'
              : 'relative overflow-hidden rounded-xl border border-white/10 bg-bg-700/60 hover:bg-bg-600 px-3 py-2.5 text-center transition-all disabled:opacity-90'
          }
        >
          <div className="relative z-10 flex flex-col items-center gap-1">
            <span className="text-xs font-bold text-slatey-300">یەکسانبوون</span>
            {selected && (
              <span className="text-sm font-extrabold text-accent-400">{drawPct}%</span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleVote('away')}
          disabled={Boolean(selected)}
          className={
            selected === 'away'
              ? 'relative overflow-hidden rounded-xl border border-accent-500 bg-accent-500/20 px-3 py-2.5 text-center transition-all'
              : 'relative overflow-hidden rounded-xl border border-white/10 bg-bg-700/60 hover:bg-bg-600 px-3 py-2.5 text-center transition-all disabled:opacity-90'
          }
        >
          <div className="relative z-10 flex flex-col items-center gap-1">
            <span className="text-xs font-bold text-white truncate max-w-full">{awayName}</span>
            {selected && (
              <span className="text-sm font-extrabold text-accent-400">{awayPct}%</span>
            )}
          </div>
        </button>
      </div>
    </div>
  );
}

