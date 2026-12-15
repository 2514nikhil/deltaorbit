import { X, Target, Coins, CheckCircle2, Trophy, Zap } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';

export function QuestsModal() {
  const closeModal = useGameStore((s) => s.closeModal);
  const quests = useGameStore((s) => s.quests);
  const credits = useGameStore((s) => s.credits);
  const completedQuestsCount = useGameStore((s) => s.completedQuestsCount || 0);
  const totalQuestCreditsEarned = useGameStore((s) => s.totalQuestCreditsEarned || 0);

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 font-mono text-slate-200 select-none overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-modal w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-4 border-b border-sky-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Target className="w-4 h-4 text-amber-400" />
            <div>
              <div className="text-sm font-bold text-white tracking-wider uppercase">MISSION QUESTS</div>
              <div className="text-[10px] text-slate-400">Rewards are credited automatically on completion</div>
            </div>
          </div>
          <button
            id="close-quests-modal"
            onClick={closeModal}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 p-4 bg-slate-950/50 border-b border-slate-800 text-center text-xs">
          <div className="p-2 rounded bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400">CREDITS</div>
            <div className="font-bold text-amber-400 flex items-center justify-center gap-1 mt-0.5">
              <Coins className="w-3 h-3" /> {credits.toLocaleString()}
            </div>
          </div>
          <div className="p-2 rounded bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400">COMPLETED</div>
            <div className="font-bold text-emerald-400 flex items-center justify-center gap-1 mt-0.5">
              <Trophy className="w-3 h-3" /> {completedQuestsCount}
            </div>
          </div>
          <div className="p-2 rounded bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400">EARNED</div>
            <div className="font-bold text-sky-400 flex items-center justify-center gap-1 mt-0.5">
              <Zap className="w-3 h-3" /> +{totalQuestCreditsEarned.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="p-5 space-y-3 overflow-y-auto">
          {quests.map((quest) => {
            const isFinished = quest.progress >= quest.target;
            const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100));

            return (
              <div
                key={quest.id}
                className={`p-3.5 rounded border ${
                  isFinished
                    ? 'bg-emerald-950/20 border-emerald-500/40'
                    : 'bg-slate-950/70 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      {isFinished ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <Target className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span>{quest.title}</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{quest.description}</div>
                  </div>
                  <div className="px-2 py-1 rounded bg-amber-500/15 border border-amber-500/30 text-amber-400 font-bold text-xs shrink-0">
                    +{quest.rewardCredits.toLocaleString()} CR
                  </div>
                </div>

                <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                  <span>PROGRESS</span>
                  <span className={isFinished ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                    {quest.progress}/{quest.target} ({pct}%)
                  </span>
                </div>
                <div className="w-full bg-slate-900 h-1.5 rounded-xs overflow-hidden">
                  <div
                    className={`h-full ${isFinished ? 'bg-emerald-400' : 'bg-amber-400'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/60 flex justify-end">
          <button
            onClick={closeModal}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs tracking-wider rounded cursor-pointer"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
