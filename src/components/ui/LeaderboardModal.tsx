import { useState, useEffect } from 'react';
import { Trophy, Medal, Award, X, Skull, Search, Trash2, AlertTriangle, Clock } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';

export function LeaderboardModal() {
  const closeModal = useGameStore((s) => s.closeModal);
  const leaderboard = useGameStore((s) => s.leaderboard);
  const clearLeaderboard = useGameStore((s) => s.clearLeaderboard);
  const pilotName = useGameStore((s) => s.pilotName);
  const lastRecordedRunId = useGameStore((s) => s.lastRecordedRunId);

  const [searchQuery, setSearchQuery] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        if (e.code === 'Escape') {
          (e.target as HTMLElement).blur();
          e.preventDefault();
        }
        return;
      }
      if (e.code === 'Escape' || e.code === 'KeyL') {
        e.preventDefault();
        e.stopPropagation();
        closeModal();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [closeModal]);

  const filteredEntries = leaderboard.filter((entry) =>
    entry.pilotName.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  const formatTimeAgo = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    if (diff < 60000) return 'Just now';
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return new Date(timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-[60] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 font-mono select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-modal w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-4 border-b border-sky-500/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white tracking-wider uppercase">
                PILOT RANKINGS
              </h2>
              <div className="text-[11px] text-slate-400">
                {leaderboard.length} sorties recorded · Current pilot: <strong className="text-amber-300">{pilotName}</strong>
              </div>
            </div>
          </div>

          <button
            id="close-leaderboard-modal"
            onClick={closeModal}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-slate-950/40">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter callsign..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-700/80 rounded text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex items-center gap-2 justify-end">
            {!showClearConfirm ? (
              <button
                id="leaderboard-clear-btn"
                onClick={() => setShowClearConfirm(true)}
                className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-red-950/50 border border-slate-800 hover:border-red-600/60 text-slate-400 hover:text-red-300 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>CLEAR</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 bg-red-950/60 border border-red-600/70 p-1 rounded">
                <span className="text-[10px] text-red-300 font-bold px-1 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-red-400" /> CLEAR ALL?
                </span>
                <button
                  onClick={() => {
                    clearLeaderboard();
                    setShowClearConfirm(false);
                  }}
                  className="px-2 py-0.5 bg-red-600 hover:bg-red-500 text-white font-bold text-[10px] rounded cursor-pointer"
                >
                  CONFIRM
                </button>
                <button
                  onClick={() => setShowClearConfirm(false)}
                  className="px-2 py-0.5 bg-slate-800 text-slate-300 text-[10px] rounded cursor-pointer"
                >
                  CANCEL
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-2 flex-1">
          {filteredEntries.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-xs">
              {searchQuery ? 'No matching pilot callsign.' : 'No sorties recorded yet.'}
            </div>
          ) : (
            filteredEntries.map((entry, index) => {
              const isCurrentRun = entry.id === lastRecordedRunId;
              return (
                <div
                  key={entry.id}
                  className={`p-3 rounded border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    isCurrentRun
                      ? 'bg-amber-950/30 border-amber-400/70'
                      : 'bg-slate-950/60 border-slate-800/90'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded bg-slate-900 border border-slate-800 flex items-center justify-center font-bold text-xs shrink-0">
                      {index === 0 ? (
                        <Trophy className="w-4 h-4 text-amber-400" />
                      ) : index === 1 ? (
                        <Medal className="w-4 h-4 text-slate-300" />
                      ) : index === 2 ? (
                        <Award className="w-4 h-4 text-amber-600" />
                      ) : (
                        <span className="text-slate-400">#{index + 1}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-100 truncate">{entry.pilotName}</span>
                        {isCurrentRun && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-bold text-[9px]">
                            LATEST
                          </span>
                        )}
                      </div>
                      <div className="flex items-center flex-wrap gap-2 text-[11px] text-slate-400">
                        <span>{entry.hullName}</span>
                        <span>·</span>
                        <span className="text-sky-400">{entry.sectorName}</span>
                        <span>·</span>
                        <span className="flex items-center gap-1 text-slate-500">
                          <Clock className="w-3 h-3" /> {formatTimeAgo(entry.timestamp)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 justify-between sm:justify-end shrink-0">
                    <div className="text-right">
                      <div className="text-[9px] text-slate-500">KILLS</div>
                      <div className="text-xs font-bold text-red-400 flex items-center gap-1">
                        <Skull className="w-3 h-3" /> {entry.kills}
                      </div>
                    </div>
                    <div className="text-right min-w-20">
                      <div className="text-[9px] text-slate-500">SCORE</div>
                      <div className="text-base font-bold text-amber-400">
                        {entry.score.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/60 flex justify-end">
          <button
            id="close-leaderboard-btn-bottom"
            onClick={closeModal}
            className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs tracking-wider rounded cursor-pointer"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
