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

  const getButtonClass = (choice: VoteChoice) => {
    if (selected === choice) {
      return 'relative overflow-hidden rounded-xl border-2 border-[#C6F432] bg-[#C6F432]/20 px-3 py-2.5 text-center transition-all shadow-[0_0_15px_rgba(198,244,50,0.25)]';
    }
    if (selected) {
      return 'relative overflow-hidden rounded-xl border border-white/10 bg-bg-800/60 px-3 py-2.5 text-center opacity-75 transition-all';
    }
    return 'group relative overflow-hidden rounded-xl border border-white/10 bg-bg-700/60 hover:border-[#C6F432] hover:bg-[#C6F432] px-3 py-2.5 text-center transition-all cursor-pointer';
  };

  return (
    <div className="glass-card border border-white/10 rounded-xl p-4 mb-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#C6F432]" />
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
          className={getButtonClass('home')}
        >
          <div className="relative z-10 flex flex-col items-center gap-1">
            <span className="text-xs font-bold text-white group-hover:text-black transition-colors truncate max-w-full">
              {homeName}
            </span>
            {selected && (
              <span className="text-sm font-extrabold text-[#C6F432]">{homePct}%</span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleVote('draw')}
          disabled={Boolean(selected)}
          className={getButtonClass('draw')}
        >
          <div className="relative z-10 flex flex-col items-center gap-1">
            <span className="text-xs font-bold text-slatey-300 group-hover:text-black transition-colors">
              یەکسانبوون
            </span>
            {selected && (
              <span className="text-sm font-extrabold text-[#C6F432]">{drawPct}%</span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleVote('away')}
          disabled={Boolean(selected)}
          className={getButtonClass('away')}
        >
          <div className="relative z-10 flex flex-col items-center gap-1">
            <span className="text-xs font-bold text-white group-hover:text-black transition-colors truncate max-w-full">
              {awayName}
            </span>
            {selected && (
              <span className="text-sm font-extrabold text-[#C6F432]">{awayPct}%</span>
            )}
          </div>
        </button>
      </div>
    </div>
  );
}
