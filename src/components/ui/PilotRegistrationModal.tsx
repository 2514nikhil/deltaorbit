import React, { useState, useEffect, useRef } from 'react';
import { User, Check, X, Shuffle } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';

interface PilotRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmLaunch: () => void;
}

const CALLSIGN_PRESETS = [
  'MAVERICK',
  'GHOST-7',
  'VALKYRIE',
  'PHOENIX',
  'VIPER-1',
  'SPECTRE'
];

export function PilotRegistrationModal({
  isOpen,
  onClose
}: PilotRegistrationModalProps) {
  const currentPilotName = useGameStore((s) => s.pilotName);
  const setPilotName = useGameStore((s) => s.setPilotName);
  const [name, setName] = useState(currentPilotName || 'PILOT-01');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(currentPilotName || 'PILOT-01');
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    }
  }, [isOpen, currentPilotName]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const finalName = name.trim() || 'PILOT-01';
    setPilotName(finalName);
    onClose();
  };

  const handleRandomize = () => {
    const random = CALLSIGN_PRESETS[Math.floor(Math.random() * CALLSIGN_PRESETS.length)];
    const num = Math.floor(Math.random() * 90) + 10;
    setName(`${random}-${num}`);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 font-mono select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-modal w-full max-w-md overflow-hidden flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-sky-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 tracking-wider uppercase">
            <User className="w-4 h-4" />
            <span>PILOT CALLSIGN</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <label>CALLSIGN</label>
              <button
                type="button"
                onClick={handleRandomize}
                className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
              >
                <Shuffle className="w-3 h-3" /> RANDOM
              </button>
            </div>

            <input
              ref={inputRef}
              type="text"
              maxLength={18}
              value={name}
              onChange={(e) => setName(e.target.value.toUpperCase())}
              placeholder="PILOT-01"
              className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 focus:border-amber-400 rounded text-amber-300 font-bold text-base tracking-widest placeholder-slate-600 focus:outline-none uppercase"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CALLSIGN_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setName(preset)}
                className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer ${
                  name === preset
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="pt-2 flex gap-2">
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs tracking-wider rounded flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>SAVE CALLSIGN</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded cursor-pointer"
            >
              CANCEL
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
