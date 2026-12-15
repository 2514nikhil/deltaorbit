import { useState, useEffect } from 'react';
import { Shield, Cpu, Zap, Radio, CheckCircle2 } from 'lucide-react';
import { soundManager } from '../../systems/audio';

interface PreloaderProps {
  onComplete: () => void;
}

const STAGES = [
  { label: 'ALLOCATING 3D STARFIELD & CELESTIAL BUFFERS...', pct: 25 },
  { label: 'COMPILING PBR FLIGHT SHADERS & MATERIALS...', pct: 55 },
  { label: 'WARMING ION THRUSTER AVIONICS & WEAPONS...', pct: 80 },
  { label: 'CALIBRATING TACTICAL RADAR SENSORS...', pct: 95 },
  { label: 'AVIONICS LOCKED — FLIGHT SYSTEMS READY', pct: 100 }
];

export function Preloader({ onComplete }: PreloaderProps) {
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    soundManager.playUI('click');
    let frameId: number;
    const startTime = performance.now();
    const duration = 1200; // 1.2s smooth pre-warm

    const update = (now: number) => {
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / duration);
      // Smooth ease-out curve
      const smoothRatio = 1 - Math.pow(1 - ratio, 2.5);
      const currentPct = Math.round(smoothRatio * 100);
      setProgress(currentPct);

      if (currentPct < 30) {
        setCurrentStageIndex(0);
      } else if (currentPct < 60) {
        setCurrentStageIndex(1);
      } else if (currentPct < 85) {
        setCurrentStageIndex(2);
      } else if (currentPct < 98) {
        setCurrentStageIndex(3);
      } else {
        setCurrentStageIndex(4);
      }

      if (ratio < 1) {
        frameId = requestAnimationFrame(update);
      } else {
        soundManager.playResourcePickup();
        setTimeout(() => {
          onComplete();
        }, 150);
      }
    };

    frameId = requestAnimationFrame(update);

    return () => cancelAnimationFrame(frameId);
  }, [onComplete]);

  const stage = STAGES[currentStageIndex];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center p-6 select-none font-mono text-slate-100">
      <div className="w-full max-w-md space-y-6">
        {/* Header telemetry */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase tracking-wider">
            <Radio className="w-4 h-4 animate-pulse text-amber-400" />
            <span>DELTA ORBIT // AVIONICS PRE-WARM</span>
          </div>
          <span className="text-[10px] text-slate-400">STATUS: INITIALIZING</span>
        </div>

        {/* Central Icon Stage */}
        <div className="flex items-center justify-center py-4">
          <div className="relative w-20 h-20 rounded-full border border-amber-500/40 bg-amber-500/5 flex items-center justify-center shadow-[0_0_30px_rgba(245,158,11,0.15)]">
            <Cpu className="w-10 h-10 text-amber-400 animate-pulse" />
            <div className="absolute inset-0 rounded-full border border-amber-400/20 animate-ping" />
          </div>
        </div>

        {/* Status Stage Text */}
        <div className="text-center space-y-1">
          <div className="text-xs sm:text-sm font-bold text-slate-200 uppercase tracking-wide">
            {stage.label}
          </div>
          <div className="text-[11px] text-slate-400">
            PRE-LOADING ASSETS & SHADERS FOR 60 FPS FLIGHT
          </div>
        </div>

        {/* Progress bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-amber-400 font-mono font-bold">
            <span>CALIBRATION</span>
            <span>{progress}%</span>
          </div>
          <div className="w-full bg-slate-900 border border-slate-700 h-2.5 rounded overflow-hidden p-0.5 shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-300 rounded-sm transition-all duration-75 shadow-[0_0_12px_rgba(245,158,11,0.6)]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* System telemetry footer tags */}
        <div className="grid grid-cols-3 gap-2 text-[10px] text-slate-400 text-center pt-2">
          <div className="bg-slate-900/80 border border-slate-800 rounded p-1.5 flex items-center justify-center gap-1">
            <Zap className="w-3 h-3 text-sky-400" />
            <span>WebGL 2.0</span>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded p-1.5 flex items-center justify-center gap-1">
            <Shield className="w-3 h-3 text-emerald-400" />
            <span>PBR Shaders</span>
          </div>
          <div className="bg-slate-900/80 border border-slate-800 rounded p-1.5 flex items-center justify-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-amber-400" />
            <span>Spatial Audio</span>
          </div>
        </div>
      </div>
    </div>
  );
}
