import React, { useRef, useState, useCallback } from 'react';
import { Crosshair, Flame, ShieldAlert, Rocket, RefreshCw, RotateCcw, Eye } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';

export function TouchControls() {
  const setControls = useGameStore((s) => s.setControls);
  const initAudio = useGameStore((s) => s.initAudio);
  const cycleWeapon = useGameStore((s) => s.cycleWeapon);
  const quickTurn180 = useGameStore((s) => s.quickTurn180);
  const toggleCameraMode = useGameStore((s) => s.toggleCameraMode);
  const currentWeapon = useGameStore((s) => s.currentWeapon || 'pulse_cannon');
  const secondaryAmmo = useGameStore((s) => s.secondaryAmmo);
  const maxSecondaryAmmo = useGameStore((s) => s.maxSecondaryAmmo);

  const joystickBaseRef = useRef<HTMLDivElement>(null);
  const [joystickActive, setJoystickActive] = useState(false);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchIdRef = useRef<number | null>(null);
  const isMouseDownRef = useRef(false);

  const updateJoystick = useCallback(
    (clientX: number, clientY: number) => {
      if (!joystickBaseRef.current) return;
      const rect = joystickBaseRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = clientX - centerX;
      const deltaY = clientY - centerY;
      const radius = rect.width / 2;

      const dist = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      const clampedDist = Math.min(dist, radius);
      const angle = Math.atan2(deltaY, deltaX);

      const knobX = Math.cos(angle) * clampedDist;
      const knobY = Math.sin(angle) * clampedDist;

      setKnobPos({ x: knobX, y: knobY });

      // Normalized input: -1 to 1. Invert Y so up is positive and down is negative
      const normX = knobX / radius;
      const joyY = -(knobY / radius);

      setControls({
        joystickX: normX,
        joystickY: joyY,
        forward: joyY > 0.35,
        backward: false,
        strafeLeft: normX < -0.35,
        strafeRight: normX > 0.35
      });
    },
    [setControls]
  );

  const handleJoystickTouchStart = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();
      initAudio();
      const touch = e.changedTouches[0];
      touchIdRef.current = touch.identifier;
      setJoystickActive(true);
      updateJoystick(touch.clientX, touch.clientY);
    },
    [initAudio, updateJoystick]
  );

  const handleJoystickTouchMove = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchIdRef.current) {
          updateJoystick(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
          break;
        }
      }
    },
    [updateJoystick]
  );

  const handleJoystickTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchIdRef.current) {
          touchIdRef.current = null;
          setJoystickActive(false);
          setKnobPos({ x: 0, y: 0 });
          setControls({
            joystickX: 0,
            joystickY: 0,
            forward: false,
            backward: false,
            strafeLeft: false,
            strafeRight: false
          });
          break;
        }
      }
    },
    [setControls]
  );

  // Mouse emulation for desktop testing / tablet stylus
  const handleMouseDown = (e: React.MouseEvent) => {
    isMouseDownRef.current = true;
    setJoystickActive(true);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isMouseDownRef.current) {
      updateJoystick(e.clientX, e.clientY);
    }
  };

  const handleMouseUp = () => {
    if (isMouseDownRef.current) {
      isMouseDownRef.current = false;
      setJoystickActive(false);
      setKnobPos({ x: 0, y: 0 });
      setControls({
        joystickX: 0,
        joystickY: 0,
        forward: false,
        backward: false,
        strafeLeft: false,
        strafeRight: false
      });
    }
  };

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-30 flex items-end justify-between safe-hud-pad sm:p-4 touch-none opacity-85 transition-opacity duration-200">
      {/* Left Virtual Flight Joystick (Compact, Sleek & Ergonomic) */}
      <div className="pointer-events-auto flex flex-col items-start gap-1.5">
        <div className="flex items-center gap-1">
          {/* Quick 180° Reverse Turn Button */}
          <button
            id="touch-quick-turn-button"
            onTouchStart={(e) => {
              e.preventDefault();
              initAudio();
              quickTurn180();
            }}
            onClick={() => {
              initAudio();
              quickTurn180();
            }}
            className="px-2 py-1 hud-panel flex items-center gap-1 text-amber-300 active:scale-90 active:bg-amber-800/60 shadow-sm transition-transform cursor-pointer"
            title="Quick 180° Tactical Turn"
          >
            <RotateCcw className="w-3 h-3 text-amber-400" />
            <span className="text-[8px] font-mono font-black tracking-wider uppercase">180°</span>
          </button>

          {/* Cockpit / Chase View Toggle */}
          <button
            id="touch-camera-button"
            onTouchStart={(e) => {
              e.preventDefault();
              initAudio();
              toggleCameraMode();
            }}
            onClick={() => {
              initAudio();
              toggleCameraMode();
            }}
            className="px-2 py-1 hud-panel flex items-center gap-1 text-sky-300 active:scale-90 active:bg-sky-900/60 shadow-sm transition-transform cursor-pointer"
            title="Toggle Camera View"
          >
            <Eye className="w-3 h-3 text-sky-400" />
            <span className="text-[8px] font-mono font-black tracking-wider uppercase">VIEW</span>
          </button>
        </div>

        <div
          ref={joystickBaseRef}
          onTouchStart={handleJoystickTouchStart}
          onTouchMove={handleJoystickTouchMove}
          onTouchEnd={handleJoystickTouchEnd}
          onTouchCancel={handleJoystickTouchEnd}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-full border transition-colors flex items-center justify-center backdrop-blur-xs cursor-pointer ${
            joystickActive
              ? 'border-amber-400/60 bg-slate-900/35 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
              : 'border-slate-600/30 bg-slate-950/25 shadow-sm'
          }`}
        >
          {/* Inner neutral ring */}
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-slate-600/30 pointer-events-none" />

          {/* Dynamic Knob */}
          <div
            className="absolute w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-tr from-amber-500/45 to-amber-300/45 border border-amber-200/50 shadow-sm flex items-center justify-center transition-transform duration-75 pointer-events-none"
            style={{
              transform: `translate(${knobPos.x}px, ${knobPos.y}px)`
            }}
          >
            <div className="w-2.5 h-2.5 rounded-full bg-white/70 shadow-sm" />
          </div>
        </div>
      </div>

      {/* Right Touch Action Cluster: Compact & Sleek Mobile Layout */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2">
        {/* Top Utility Row: Cycle Weapon, Secondary Salvo, Airbrake */}
        <div className="flex items-center gap-1.5">
          {/* Weapon Cycle Button */}
          <button
            id="touch-cycle-weapon-button"
            onTouchStart={(e) => {
              e.preventDefault();
              initAudio();
              cycleWeapon();
            }}
            onClick={() => {
              initAudio();
              cycleWeapon();
            }}
            className="w-9 h-9 sm:w-10 sm:h-10 sci-btn bg-sky-950/55 hover:bg-sky-900/65 border border-sky-400/45 flex flex-col items-center justify-center text-sky-200/90 active:bg-sky-800/60 active:scale-95 transition-transform"
            title="Cycle Weapon"
          >
            <RefreshCw className="w-3.5 h-3.5 text-sky-400/90" />
            <span className="text-[7px] sm:text-[8px] font-mono font-bold mt-0.5 uppercase tracking-wide">CYCLE</span>
          </button>

          {/* Secondary Missile Salvo Button with live Ammo Pips */}
          <button
            id="touch-secondary-fire-button"
            onTouchStart={(e) => {
              e.preventDefault();
              initAudio();
              setControls({ fireSecondary: true });
            }}
            onTouchEnd={() => setControls({ fireSecondary: false })}
            onTouchCancel={() => setControls({ fireSecondary: false })}
            onMouseDown={() => {
              initAudio();
              setControls({ fireSecondary: true });
            }}
            onMouseUp={() => setControls({ fireSecondary: false })}
            className={`w-10 h-10 sci-btn border flex flex-col items-center justify-center active:scale-95 transition-transform ${
              secondaryAmmo > 0
                ? 'bg-purple-950/65 hover:bg-purple-900/75 border-purple-400/60 text-purple-200'
                : 'bg-slate-950/65 border-slate-700/50 text-slate-500'
            }`}
            title="Fire Guided Missiles"
          >
            <Rocket className="w-3.5 h-3.5 text-purple-300/90" />
            <div className="flex items-center gap-0.5 mt-0.5">
              {Array.from({ length: maxSecondaryAmmo }).map((_, idx) => (
                <span
                  key={idx}
                  className={`w-1.5 h-1 rounded-xs ${idx < secondaryAmmo ? 'bg-purple-400' : 'bg-slate-700'}`}
                />
              ))}
            </div>
          </button>

          {/* Airbrake / Decelerate Button */}
          <button
            id="touch-brake-button"
            onTouchStart={(e) => {
              e.preventDefault();
              initAudio();
              setControls({ brake: true });
            }}
            onTouchEnd={() => setControls({ brake: false })}
            onTouchCancel={() => setControls({ brake: false })}
            onMouseDown={() => {
              initAudio();
              setControls({ brake: true });
            }}
            onMouseUp={() => setControls({ brake: false })}
            className="w-10 h-10 sci-btn bg-slate-950/65 hover:bg-slate-900/75 border border-slate-500/45 flex flex-col items-center justify-center text-slate-200/90 active:bg-slate-800/60 active:scale-95 transition-transform"
            title="Airbrake"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-slate-300/90" />
            <span className="text-[7px] sm:text-[8px] font-mono font-bold mt-0.5 tracking-wide">BRAKE</span>
          </button>
        </div>

        {/* Bottom Primary Row: Boost / Afterburner + Compact Fire Button */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Boost / Afterburner Button */}
          <button
            id="touch-boost-button"
            onTouchStart={(e) => {
              e.preventDefault();
              initAudio();
              setControls({ boost: true });
            }}
            onTouchEnd={() => setControls({ boost: false })}
            onTouchCancel={() => setControls({ boost: false })}
            onMouseDown={() => {
              initAudio();
              setControls({ boost: true });
            }}
            onMouseUp={() => setControls({ boost: false })}
            className="w-11 h-11 sm:w-12 sm:h-12 sci-btn bg-amber-950/65 hover:bg-amber-900/75 border border-amber-400/50 flex flex-col items-center justify-center text-amber-200/90 active:bg-amber-800/60 active:scale-95 transition-transform"
            title="Afterburner Boost"
          >
            <Flame className="w-4 h-4 text-amber-400/90" />
            <span className="text-[8px] font-mono font-black mt-0.5 tracking-wider">BOOST</span>
          </button>

          {/* Primary Cannon Fire (Compact thumb button) */}
          <button
            id="touch-primary-fire"
            onTouchStart={(e) => {
              e.preventDefault();
              initAudio();
              setControls({ firePrimary: true });
            }}
            onTouchEnd={() => setControls({ firePrimary: false })}
            onTouchCancel={() => setControls({ firePrimary: false })}
            onMouseDown={() => {
              initAudio();
              setControls({ firePrimary: true });
            }}
            onMouseUp={() => setControls({ firePrimary: false })}
            className="w-14 h-14 sm:w-15 sm:h-15 sci-btn bg-amber-500/80 border border-amber-300/80 flex flex-col items-center justify-center text-slate-950 font-bold active:bg-amber-300/95 active:scale-95 transition-transform cursor-pointer"
            title="Fire Cannons"
          >
            <Crosshair className="w-5 h-5 text-slate-950/90" />
            <span className="text-[8px] sm:text-[9px] font-black tracking-widest mt-0.5 uppercase">
              {currentWeapon === 'pulse_cannon'
                ? 'PULSE'
                : currentWeapon === 'bullet'
                ? 'BULLET'
                : currentWeapon === 'laser'
                ? 'LASER'
                : currentWeapon === 'missile'
                ? 'MISSILE'
                : 'SWARM'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
