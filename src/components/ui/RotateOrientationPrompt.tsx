import { useState, useEffect } from 'react';
import { Smartphone, Maximize, Minimize, RotateCw, Compass } from 'lucide-react';
import { isFullscreen, toggleFullscreen } from '../../utils/fullscreen';

export function RotateOrientationPrompt() {
  const [isPortrait, setIsPortrait] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [fullScreenActive, setFullScreenActive] = useState(false);

  useEffect(() => {
    const updateOrientation = () => {
      const isTouch =
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        window.innerWidth < 1024;

      const isVertical = window.innerHeight > window.innerWidth;
      setIsPortrait(Boolean(isTouch && isVertical));
      setFullScreenActive(isFullscreen());
    };

    updateOrientation();

    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    document.addEventListener('fullscreenchange', updateOrientation);
    document.addEventListener('webkitfullscreenchange', updateOrientation);
    screen.orientation?.addEventListener?.('change', updateOrientation);

    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      document.removeEventListener('fullscreenchange', updateOrientation);
      document.removeEventListener('webkitfullscreenchange', updateOrientation);
      screen.orientation?.removeEventListener?.('change', updateOrientation);
    };
  }, []);

  if (!isPortrait || dismissed) {
    return null;
  }

  const handleFullscreenClick = async () => {
    const fs = await toggleFullscreen();
    setFullScreenActive(fs);
  };

  return (
    <div
      id="rotate-phone-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 bg-slate-950/95 backdrop-blur-xl font-mono text-slate-100 select-none"
    >
      {/* Background Starfield Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.15)_0%,rgba(2,6,23,0.95)_100%)] pointer-events-none" />

      {/* Military Cockpit Frame Accents */}
      <div className="absolute top-4 left-4 w-6 h-6 border-t-2 border-l-2 border-amber-500/60" />
      <div className="absolute top-4 right-4 w-6 h-6 border-t-2 border-r-2 border-amber-500/60" />
      <div className="absolute bottom-4 left-4 w-6 h-6 border-b-2 border-l-2 border-amber-500/60" />
      <div className="absolute bottom-4 right-4 w-6 h-6 border-b-2 border-r-2 border-amber-500/60" />

      <div className="relative z-10 max-w-sm w-full flex flex-col items-center text-center space-y-6">
        {/* Status Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/40 text-amber-400 text-xs font-bold uppercase tracking-wider">
          <Compass className="w-3.5 h-3.5 animate-spin text-amber-400" style={{ animationDuration: '6s' }} />
          <span>ORIENTATION LOCK DETECTED</span>
        </div>

        {/* Animated Rotating Phone Device Graphic */}
        <div className="relative my-2 flex items-center justify-center w-36 h-36 hud-panel">
          {/* Circular orbit track */}
          <div className="absolute inset-2 rounded-full border border-dashed border-amber-500/30 animate-spin" style={{ animationDuration: '14s' }} />

          {/* Phone Icon with Animated 90deg Rotation to Sideways Landscape */}
          <div className="relative z-10 flex items-center justify-center animate-rotate-device text-amber-400">
            <Smartphone className="w-16 h-16 drop-shadow-[0_0_12px_rgba(245,158,11,0.6)]" />
          </div>

          {/* Corner Rotation Arrow */}
          <div className="absolute -top-1.5 -right-1.5 p-1.5 rounded-full bg-amber-500 text-slate-950 shadow-md">
            <RotateCw className="w-3.5 h-3.5 animate-pulse" />
          </div>
        </div>

        {/* Required User Prompt Message */}
        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-wide leading-snug drop-shadow-md">
            Please rotate your phone sideways to play!
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed max-w-xs mx-auto">
            Delta Orbit tactical avionics and widescreen cockpit HUD require horizontal landscape orientation for optimal flight control.
          </p>
        </div>

        {/* Fullscreen Trigger Button */}
        <div className="w-full pt-2 flex flex-col gap-2.5">
          <button
            id="rotate-overlay-fullscreen-button"
            onClick={handleFullscreenClick}
            className="w-full py-3.5 px-5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black text-xs sm:text-sm tracking-wider uppercase rounded-xl shadow-[0_0_20px_rgba(245,158,11,0.4)] flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
          >
            {fullScreenActive ? (
              <>
                <Minimize className="w-4 h-4" />
                <span>EXIT FULLSCREEN</span>
              </>
            ) : (
              <>
                <Maximize className="w-4 h-4" />
                <span>ENTER FULLSCREEN & ROTATE</span>
              </>
            )}
          </button>

          <span className="text-[11px] text-amber-400/80 tracking-wide font-medium">
            {fullScreenActive
              ? 'Fullscreen activated! Turn phone sideways to continue.'
              : 'Tap above for full immersion, then tilt device horizontally.'}
          </span>

          <button
            onClick={() => setDismissed(true)}
            className="mt-1 py-2 px-4 sci-btn border border-slate-700/80 bg-slate-900/70 hover:bg-slate-800 text-slate-300 text-[11px] font-bold tracking-wider uppercase cursor-pointer"
          >
            CONTINUE IN PORTRAIT
          </button>
        </div>
      </div>
    </div>
  );
}
