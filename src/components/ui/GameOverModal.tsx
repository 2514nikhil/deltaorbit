import { RotateCcw, Wrench, Crosshair, Award, MapPin, Coins, LogOut, Trophy } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';

interface GameOverModalProps {
  onExitGame?: () => void;
}

export function GameOverModal({ onExitGame }: GameOverModalProps) {
  const score = useGameStore((s) => s.score);
  const kills = useGameStore((s) => s.kills);
  const credits = useGameStore((s) => s.credits);
  const causeOfDeath = useGameStore((s) => s.causeOfDeath);
  const currentSector = useGameStore((s) => s.currentSector);
  const quests = useGameStore((s) => s.quests);
  const pilotName = useGameStore((s) => s.pilotName);
  const leaderboard = useGameStore((s) => s.leaderboard);
  const lastRecordedRunId = useGameStore((s) => s.lastRecordedRunId);
  const openModal = useGameStore((s) => s.openModal);

  const playerRankIndex = leaderboard.findIndex((e) => e.id === lastRecordedRunId);
  const playerRank = playerRankIndex !== -1 ? playerRankIndex + 1 : null;

  const handleRespawn = () => {
    useGameStore.getState().startGame();
    setTimeout(() => {
      document.getElementById('delta-orbit-container')?.requestPointerLock?.();
    }, 60);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 font-mono text-slate-200 select-none overflow-y-auto">
      <div className="hud-modal w-full max-w-xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-sky-500/20 flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-red-500 tracking-widest uppercase">
              SHIP DESTROYED
            </h1>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {causeOfDeath ? `CAUSE: ${causeOfDeath}` : 'CRITICAL HULL FAILURE'}
            </div>
          </div>
          <div className="px-2.5 py-1 bg-red-950/60 border border-red-600/40 rounded text-red-400 text-[10px] font-bold">
            KIA // {pilotName}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Rank standing */}
          <div
            onClick={() => openModal('leaderboard')}
            className="p-3 rounded border border-slate-800 bg-slate-950/70 hover:border-amber-500/50 flex items-center justify-between cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <div className="text-xs font-bold text-white">
                  {playerRank ? `RANK #${playerRank} OF ${leaderboard.length}` : 'SORTIE RECORDED'}
                  {playerRank === 1 && (
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[9px] font-bold">
                      HIGH SCORE
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-400">View leaderboard standings</div>
              </div>
            </div>
            <span className="text-[10px] font-bold text-amber-400">RANKS →</span>
          </div>

          {/* Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
              <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-1">
                <Award className="w-3 h-3 text-amber-400" /> SCORE
              </div>
              <div className="text-base font-bold text-amber-400">{score.toLocaleString()}</div>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
              <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-1">
                <Crosshair className="w-3 h-3 text-red-400" /> KILLS
              </div>
              <div className="text-base font-bold text-red-400">{kills}</div>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
              <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-1">
                <Coins className="w-3 h-3 text-emerald-400" /> CREDITS
              </div>
              <div className="text-base font-bold text-emerald-300">{credits.toLocaleString()}</div>
            </div>

            <div className="bg-slate-950/70 border border-slate-800 rounded p-3">
              <div className="flex items-center gap-1 text-[10px] text-slate-400 mb-1">
                <MapPin className="w-3 h-3 text-sky-400" /> SECTOR
              </div>
              <div className="text-xs font-bold text-sky-300 truncate">{currentSector.name}</div>
            </div>
          </div>

          {/* Quests */}
          {quests && quests.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-slate-400 uppercase">ACTIVE QUESTS</div>
              {quests.map((q) => {
                const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
                return (
                  <div key={q.id} className="bg-slate-950/60 border border-slate-800 rounded p-2.5 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="font-bold text-slate-200 truncate">{q.title}</span>
                        <span className="text-amber-400">+{q.rewardCredits} CR</span>
                      </div>
                      <div className="w-full bg-slate-900 h-1.5 rounded-xs overflow-hidden">
                        <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400 shrink-0">
                      {q.progress}/{q.target}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex flex-col sm:flex-row gap-2">
          <button
            id="respawn-button"
            onClick={handleRespawn}
            className="flex-1 py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs tracking-wider rounded flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>REDEPLOY</span>
          </button>

          <button
            id="hangar-button-gameover"
            onClick={() => openModal('hangar')}
            className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs rounded flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5 text-amber-400" />
            <span>SHIPYARD</span>
          </button>

          <button
            id="leaderboard-button-gameover"
            onClick={() => openModal('leaderboard')}
            className="py-2.5 px-3.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs rounded flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>RANKS</span>
          </button>

          <button
            id="exit-gameover-button"
            onClick={onExitGame}
            className="py-2.5 px-4 bg-slate-900 hover:bg-red-950/60 border border-slate-700 hover:border-red-600 text-slate-300 hover:text-red-200 font-bold text-xs rounded flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>MENU</span>
          </button>
        </div>
      </div>
    </div>
  );
}
