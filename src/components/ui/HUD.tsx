import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Shield,
  Zap,
  Crosshair,
  MapPin,
  Flame,
  Sliders,
  Eye,
  Coins,
  Package,
  Star,
  Wrench,
  Skull,
  Pause,
  Target,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  AlertTriangle,
  Radio,
  Anchor
} from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';
import { WEAPON_CATALOG, SectorLandmark } from '../../types';
import { isFullscreen, toggleFullscreen } from '../../utils/fullscreen';
import { hudProjectionState } from '../../systems/hudProjection';

interface TelemetrySnapshot {
  health: number;
  maxHealth: number;
  shield: number;
  maxShield: number;
  fuel: number;
  maxFuel: number;
  speed: number;
  weaponHeat: number;
  secondaryAmmo: number;
  maxSecondaryAmmo: number;
  secondaryRechargeProgress: number;
  lastHitTime: number;
  lastHitType: 'shield' | 'hull' | 'kill' | null;
  damageFlashTime: number;
  damageAngle: number;
  missileLockWarningUntil: number;
  comboCount: number;
  playerPos: [number, number, number];
  playerRot: [number, number, number];
  enemies: ReturnType<typeof useGameStore.getState>['enemies'];
  asteroids: ReturnType<typeof useGameStore.getState>['asteroids'];
  collectibles: ReturnType<typeof useGameStore.getState>['collectibles'];
}

function readTelemetry(): TelemetrySnapshot {
  const s = useGameStore.getState();
  return {
    health: s.health,
    maxHealth: s.maxHealth,
    shield: s.shield,
    maxShield: s.maxShield,
    fuel: s.fuel,
    maxFuel: s.maxFuel,
    speed: s.speed,
    weaponHeat: s.weaponHeat,
    secondaryAmmo: s.secondaryAmmo,
    maxSecondaryAmmo: s.maxSecondaryAmmo,
    secondaryRechargeProgress: s.secondaryRechargeProgress,
    lastHitTime: s.lastHitTime,
    lastHitType: s.lastHitType,
    damageFlashTime: s.damageFlashTime,
    damageAngle: s.damageAngle,
    missileLockWarningUntil: s.missileLockWarningUntil,
    comboCount: s.comboCount,
    playerPos: s.position,
    playerRot: s.rotation,
    enemies: s.enemies,
    asteroids: s.asteroids,
    collectibles: s.collectibles
  };
}

export function HUD() {
  // Discrete event-driven subscriptions (never re-render at 60Hz)
  const credits = useGameStore((s) => s.credits);
  const score = useGameStore((s) => s.score);
  const kills = useGameStore((s) => s.kills);
  const stars = useGameStore((s) => s.stars);
  const isOverheated = useGameStore((s) => s.isOverheated);
  const cargo = useGameStore((s) => s.cargo);
  const maxCargoCapacity = useGameStore((s) => s.maxCargoCapacity);
  const currentSector = useGameStore((s) => s.currentSector);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const isWarping = useGameStore((s) => s.isWarping);
  const targetedEntityId = useGameStore((s) => s.targetedEntityId);
  const tacticalAlert = useGameStore((s) => s.tacticalAlert);
  const currentWeapon = useGameStore((s) => s.currentWeapon || 'pulse_cannon');
  const switchWeapon = useGameStore((s) => s.switchWeapon);
  const cycleWeapon = useGameStore((s) => s.cycleWeapon);
  const cycleTarget = useGameStore((s) => s.cycleTarget);
  const quests = useGameStore((s) => s.quests);

  const toggleCameraMode = useGameStore((s) => s.toggleCameraMode);
  const openModal = useGameStore((s) => s.openModal);
  const isMuted = useGameStore((s) => s.isMuted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const initAudio = useGameStore((s) => s.initAudio);
  const nearbyStationId = useGameStore((s) => s.nearbyStationId);
  const activeLandmarkId = useGameStore((s) => s.activeLandmarkId);
  const dockAtStation = useGameStore((s) => s.dockAtStation);
  const securedSectors = useGameStore((s) => s.securedSectors);

  // Sample continuous flight telemetry at 20Hz instead of 60Hz to keep WebGL silky smooth
  const [tel, setTel] = useState<TelemetrySnapshot>(readTelemetry);
  const [fullScreenActive, setFullScreenActive] = useState(false);

  const targetBoxRef = useRef<HTMLDivElement>(null);
  const targetBoxLabelRef = useRef<HTMLDivElement>(null);
  const leadPipRef = useRef<HTMLDivElement>(null);
  const offscreenArrowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTel(readTelemetry());
    }, 50);
    return () => window.clearInterval(id);
  }, []);

  // 60fps zero-re-render 3D->2D HUD target bracket, predictive lead PIP, and offscreen arrow
  useEffect(() => {
    let rafId = 0;
    const syncProjection = () => {
      const p = hudProjectionState;
      const boxEl = targetBoxRef.current;
      const lblEl = targetBoxLabelRef.current;
      const pipEl = leadPipRef.current;
      const arrowEl = offscreenArrowRef.current;

      if (boxEl) {
        if (p.active && p.onScreen) {
          boxEl.style.opacity = '1';
          boxEl.style.transform = `translate3d(${p.screenX * 100}vw, ${p.screenY * 100}vh, 0) translate(-50%, -50%)`;
          boxEl.style.borderColor = p.isHostile ? 'rgba(245, 158, 11, 0.85)' : 'rgba(56, 189, 248, 0.8)';
          if (lblEl) {
            lblEl.textContent = `${p.name} · ${p.distance}M`;
          }
        } else {
          boxEl.style.opacity = '0';
        }
      }

      if (pipEl) {
        if (p.active && p.isHostile && p.leadOnScreen) {
          pipEl.style.opacity = '1';
          pipEl.style.transform = `translate3d(${p.leadX * 100}vw, ${p.leadY * 100}vh, 0) translate(-50%, -50%)`;
        } else {
          pipEl.style.opacity = '0';
        }
      }

      if (arrowEl) {
        if (p.active && !p.onScreen) {
          arrowEl.style.opacity = '1';
          const rad = (p.offscreenAngleDeg * Math.PI) / 180;
          const arrowRadius = Math.min(window.innerWidth, window.innerHeight) * 0.34;
          const rx = Math.cos(rad) * arrowRadius;
          const ry = Math.sin(rad) * arrowRadius;
          arrowEl.style.transform = `translate3d(calc(50vw + ${rx}px), calc(50vh + ${ry}px), 0) translate(-50%, -50%) rotate(${p.offscreenAngleDeg + 90}deg)`;
        } else {
          arrowEl.style.opacity = '0';
        }
      }

      rafId = window.requestAnimationFrame(syncProjection);
    };
    rafId = window.requestAnimationFrame(syncProjection);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    const updateFs = () => setFullScreenActive(isFullscreen());
    updateFs();
    document.addEventListener('fullscreenchange', updateFs);
    document.addEventListener('webkitfullscreenchange', updateFs);
    return () => {
      document.removeEventListener('fullscreenchange', updateFs);
      document.removeEventListener('webkitfullscreenchange', updateFs);
    };
  }, []);

  const currentCargoCount = Object.values(cargo).reduce((a, b) => a + b, 0);
  const activeWeaponSpec = WEAPON_CATALOG.find((w) => w.id === currentWeapon) || WEAPON_CATALOG[0];

  const activeBoss = useMemo(() => {
    return tel.enemies.find((e) => e.type === 'boss');
  }, [tel.enemies]);

  const targetedInfo = useMemo(() => {
    if (!targetedEntityId) return null;
    const enemy = tel.enemies.find((e) => e.id === targetedEntityId);
    if (enemy) {
      const dx = enemy.position[0] - tel.playerPos[0];
      const dy = enemy.position[1] - tel.playerPos[1];
      const dz = enemy.position[2] - tel.playerPos[2];
      const dist = Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz));
      return {
        name: enemy.name,
        type: enemy.type.toUpperCase(),
        distance: dist,
        hpRatio: enemy.health / enemy.maxHealth,
        shieldRatio: enemy.shield / enemy.maxShield,
        isHostile: true
      };
    }
    const asteroid = tel.asteroids.find((a) => a.id === targetedEntityId);
    if (asteroid) {
      const dx = asteroid.position[0] - tel.playerPos[0];
      const dy = asteroid.position[1] - tel.playerPos[1];
      const dz = asteroid.position[2] - tel.playerPos[2];
      const dist = Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz));
      return {
        name: `${asteroid.mineralType.toUpperCase()} ASTEROID`,
        type: 'MINERAL ORE',
        distance: dist,
        hpRatio: asteroid.health / asteroid.maxHealth,
        shieldRatio: 0,
        isHostile: false
      };
    }
    const planet = currentSector.planets.find((p) => p.id === targetedEntityId);
    if (planet) {
      const dx = planet.position[0] - tel.playerPos[0];
      const dy = planet.position[1] - tel.playerPos[1];
      const dz = planet.position[2] - tel.playerPos[2];
      const dist = Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz));
      return {
        name: planet.name.toUpperCase(),
        type: 'PLANETARY BODY',
        distance: dist,
        hpRatio: 1,
        shieldRatio: 0,
        isHostile: false
      };
    }
    const landmark = (currentSector.landmarks || []).find((l) => l.id === targetedEntityId);
    if (landmark) {
      const dx = landmark.position[0] - tel.playerPos[0];
      const dy = landmark.position[1] - tel.playerPos[1];
      const dz = landmark.position[2] - tel.playerPos[2];
      const dist = Math.round(Math.sqrt(dx * dx + dy * dy + dz * dz));
      return {
        name: landmark.name.toUpperCase(),
        type: landmark.type.replace('_', ' ').toUpperCase(),
        distance: dist,
        hpRatio: landmark.type === 'relay' ? Math.max(0, landmark.health / landmark.maxHealth) : landmark.captureProgress / 100,
        shieldRatio: 0,
        isHostile: landmark.faction === 'hostile'
      };
    }
    return null;
  }, [targetedEntityId, tel.enemies, tel.asteroids, tel.playerPos, currentSector.planets, currentSector.landmarks]);

  const rollDeg = Math.round((tel.playerRot[2] * 180) / Math.PI);
  const nowMs = Date.now();
  const showHitMarker = nowMs - tel.lastHitTime < 180;
  const showDamageArc = nowMs - tel.damageFlashTime < 450;
  const showMissileLock = tel.missileLockWarningUntil > nowMs;
  const isSectorSecured = securedSectors.includes(currentSector.id);
  const activeZoneLandmark = activeLandmarkId
    ? (currentSector.landmarks || []).find((l) => l.id === activeLandmarkId)
    : null;
  const nearbyStation = nearbyStationId
    ? (currentSector.landmarks || []).find((l) => l.id === nearbyStationId)
    : null;

  return (
    <div className="absolute inset-0 pointer-events-none select-none flex flex-col justify-between safe-hud-pad sm:p-4 font-mono text-[10px] sm:text-[11px] text-slate-200">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-2 relative z-30">
        {/* Left: Sci-Fi Command Strip + Sector Readout */}
        <div className="flex flex-col gap-1 sm:gap-1.5 pointer-events-auto">
          <div className="flex items-center flex-wrap gap-1 sm:gap-1.5">
            <button
              id="hud-pause-button"
              onClick={() => openModal('pause')}
              className="flex items-center gap-1.5 p-1.5 sm:px-3 sm:py-1.5 hud-panel hover:border-amber-400/80 text-amber-400 font-bold cursor-pointer transition-colors"
              title="Pause [P / Esc]"
            >
              <Pause className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline tracking-wider">SYS·PAUSE</span>
            </button>

            <button
              id="hud-hangar-button"
              onClick={() => openModal('hangar')}
              className="flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 hud-panel hover:border-sky-400/70 text-slate-200 font-bold cursor-pointer transition-colors"
              title="Shipyard [H]"
            >
              <Wrench className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden xl:inline tracking-wider">SHIPYARD</span>
            </button>

            <button
              id="hud-map-button"
              onClick={() => openModal('sectorMap')}
              className="flex items-center gap-1.5 p-1.5 sm:px-2.5 sm:py-1.5 hud-panel hover:border-sky-400/70 text-slate-200 font-bold cursor-pointer transition-colors"
              title="Star Map [M]"
            >
              <MapPin className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden xl:inline tracking-wider">NAVMAP</span>
            </button>

            <button
              id="hud-directives-button"
              onClick={() => openModal('quests')}
              className="flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 hud-panel hover:border-sky-400/70 text-slate-200 font-bold cursor-pointer transition-colors"
              title="Quests [J]"
            >
              <Target className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden xl:inline tracking-wider">OPS</span>
              <span className="text-[9px] sm:text-[10px] text-sky-300">[{quests.length}]</span>
            </button>

            <button
              id="hud-settings-button"
              onClick={() => openModal('settings')}
              className="p-1.5 hud-panel hover:border-sky-400/70 text-slate-300 hover:text-white cursor-pointer transition-colors"
              title="Settings"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>

            <button
              id="hud-audio-toggle"
              onClick={() => {
                initAudio();
                toggleMute();
              }}
              className="p-1.5 hud-panel hover:border-sky-400/70 text-slate-300 hover:text-white cursor-pointer transition-colors"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-sky-300" />}
            </button>

            <button
              id="hud-fullscreen-toggle"
              onClick={async () => {
                const fs = await toggleFullscreen();
                setFullScreenActive(fs);
              }}
              className="hidden sm:flex p-1.5 hud-panel hover:border-sky-400/70 text-slate-300 hover:text-white cursor-pointer transition-colors"
              title={fullScreenActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            >
              {fullScreenActive ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Sector & Score Strip */}
          <div className="flex items-center flex-wrap gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1 sm:py-1.5 hud-panel w-fit text-[9px] sm:text-[11px] pointer-events-none">
            <span className="text-sky-300 uppercase tracking-wider font-semibold">{currentSector.name}</span>
            {isSectorSecured && (
              <span className="px-1 py-0.5 text-[8px] sm:text-[9px] bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-bold">
                SECURED
              </span>
            )}
            {currentSector.modifier !== 'clear' && (
              <span className="hidden md:inline-block px-1.5 py-0.5 text-[9px] bg-amber-500/15 border border-amber-400/40 text-amber-300 font-bold uppercase">
                {currentSector.modifierLabel}
              </span>
            )}
            <span className="text-slate-600">//</span>
            <span>SCORE <strong className="text-amber-400">{score.toLocaleString()}</strong></span>
            <span className="hidden sm:inline text-slate-600">//</span>
            <span className="hidden sm:flex items-center gap-1">
              <Skull className="w-3 h-3 text-red-400" />
              <strong className="text-slate-100">{kills}</strong>
            </span>
            {tel.comboCount > 1 && (
              <span className="px-1.5 py-0.5 text-[8px] sm:text-[9px] bg-amber-500/25 border border-amber-400 text-amber-200 font-bold animate-pulse">
                {tel.comboCount}X STREAK
              </span>
            )}
          </div>
        </div>

        {/* Center: Active Boss Banner + Alert Toast */}
        <div className="absolute top-14 left-1/2 -translate-x-1/2 sm:static sm:translate-x-0 flex flex-col items-center gap-1.5 sm:gap-2 pointer-events-none w-56 sm:w-auto sm:max-w-sm z-20">
          {activeBoss && (
            <div className="hud-panel border-red-500/70 px-3 sm:px-4 py-1.5 sm:py-2 w-full sm:w-72">
              <div className="flex items-center justify-between text-red-400 text-[9px] sm:text-[10px] font-bold tracking-widest uppercase mb-1">
                <span className="flex items-center gap-1.5 truncate">
                  <Skull className="w-3 h-3 text-red-500 shrink-0" />
                  <span className="truncate">{activeBoss.name}</span>
                </span>
                <span className="text-slate-300 shrink-0 ml-2">
                  {Math.round((activeBoss.health / activeBoss.maxHealth) * 100)}%
                </span>
              </div>
              <div className="space-y-1">
                {activeBoss.shield > 0 && (
                  <div className="w-full bg-slate-900 h-1 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all duration-150"
                      style={{ width: `${Math.max(0, (activeBoss.shield / activeBoss.maxShield) * 100)}%` }}
                    />
                  </div>
                )}
                <div className="w-full bg-slate-900 h-1.5 overflow-hidden">
                  <div
                    className="h-full bg-red-500 transition-all duration-150"
                    style={{ width: `${Math.max(0, (activeBoss.health / activeBoss.maxHealth) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {tacticalAlert && (
            <div
              className={`hud-panel px-3 sm:px-4 py-1 sm:py-1.5 text-center ${
                tacticalAlert.type === 'boss' || tacticalAlert.type === 'hostile'
                  ? 'border-red-500/60 text-red-300'
                  : tacticalAlert.type === 'victory'
                  ? 'border-emerald-500/60 text-emerald-300'
                  : 'border-sky-400/50 text-sky-200'
              }`}
            >
              <div className="text-[10px] sm:text-[11px] font-bold tracking-widest uppercase">{tacticalAlert.message}</div>
              {tacticalAlert.subtext && (
                <div className="text-[8px] sm:text-[9px] text-slate-400 uppercase">{tacticalAlert.subtext}</div>
              )}
            </div>
          )}
        </div>

        {/* Right: Resources & Tactical Radar */}
        <div className="flex items-start gap-1.5 sm:gap-2.5">
          <div className="flex flex-col items-end gap-1 sm:gap-1.5">
            <div className="flex items-center gap-1 sm:gap-1.5">
              <div className="flex items-center gap-1 px-2 sm:px-2.5 py-1 hud-panel text-amber-400 font-bold text-[9px] sm:text-xs">
                <Star className="w-3 h-3 fill-amber-400" />
                <span>{stars}</span>
              </div>
              <div className="flex items-center gap-1 px-2 sm:px-2.5 py-1 hud-panel text-slate-100 font-bold text-[9px] sm:text-xs">
                <Coins className="w-3 h-3 text-amber-400" />
                <span>{credits.toLocaleString()}</span>
              </div>
            </div>
            <button
              onClick={cycleTarget}
              className="pointer-events-auto flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 hud-panel hover:border-sky-400/70 text-[9px] sm:text-[10px] text-sky-300 cursor-pointer"
              title="Cycle Hostile Target [T]"
            >
              <Target className="w-3 h-3" />
              <span className="hidden sm:inline">TARGET [T]</span>
              <span className="sm:hidden">LOCK</span>
            </button>
          </div>

          <RadarDisplay
            playerPos={tel.playerPos}
            playerRot={tel.playerRot}
            enemies={tel.enemies}
            asteroids={tel.asteroids}
            collectibles={tel.collectibles}
            planets={currentSector.planets}
            landmarks={currentSector.landmarks || []}
          />
        </div>
      </div>

      {/* 60FPS Projected Target Bracket, Lead PIP, & Offscreen Direction Arrow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-20">
        <div
          ref={targetBoxRef}
          style={{ opacity: 0 }}
          className="fixed top-0 left-0 w-10 h-10 border-2 rounded-sm transition-opacity duration-75 pointer-events-none"
        >
          <div
            ref={targetBoxLabelRef}
            className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] font-bold tracking-wider px-1.5 py-0.5 bg-slate-950/85 border border-slate-700/80 text-amber-300"
          />
        </div>
        <div
          ref={leadPipRef}
          style={{ opacity: 0 }}
          className="fixed top-0 left-0 w-4 h-4 rounded-full border-2 border-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)] flex items-center justify-center pointer-events-none"
        >
          <div className="w-1 h-1 rounded-full bg-amber-300" />
        </div>
        <div
          ref={offscreenArrowRef}
          style={{ opacity: 0 }}
          className="fixed top-0 left-0 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[12px] border-b-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.9)] pointer-events-none"
        />
      </div>

      {/* Center Aerospace Gimbal Reticle & Target Readout */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="relative flex items-center justify-center">
          <svg width="112" height="112" viewBox="0 0 112 112" className="overflow-visible opacity-90">
            <g transform={`rotate(${-rollDeg} 56 56)`}>
              <line x1="20" y1="56" x2="36" y2="56" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.7" />
              <line x1="76" y1="56" x2="92" y2="56" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.7" />
            </g>
            <circle cx="56" cy="56" r="20" fill="none" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.45" strokeDasharray="6 4" />
            <circle cx="56" cy="56" r="2.2" fill={targetedInfo?.isHostile ? '#f59e0b' : '#38bdf8'} />
            <path d="M 30 37 L 30 30 L 37 30" fill="none" stroke="#7dd3fc" strokeWidth="1.2" strokeOpacity="0.65" />
            <path d="M 75 30 L 82 30 L 82 37" fill="none" stroke="#7dd3fc" strokeWidth="1.2" strokeOpacity="0.65" />
            <path d="M 30 75 L 30 82 L 37 82" fill="none" stroke="#7dd3fc" strokeWidth="1.2" strokeOpacity="0.65" />
            <path d="M 75 82 L 82 82 L 82 75" fill="none" stroke="#7dd3fc" strokeWidth="1.2" strokeOpacity="0.65" />

            {/* 4-Tick Combat Hit Marker */}
            {showHitMarker && (
              <g
                stroke={tel.lastHitType === 'kill' ? '#ef4444' : tel.lastHitType === 'shield' ? '#38bdf8' : '#f59e0b'}
                strokeWidth={tel.lastHitType === 'kill' ? '2.4' : '1.8'}
              >
                <line x1="41" y1="41" x2="48" y2="48" />
                <line x1="71" y1="41" x2="64" y2="48" />
                <line x1="41" y1="71" x2="48" y2="64" />
                <line x1="71" y1="71" x2="64" y2="64" />
              </g>
            )}

            {/* Directional Crimson Damage Arc */}
            {showDamageArc && (
              <g transform={`rotate(${(tel.damageAngle * 180) / Math.PI} 56 56)`}>
                <path
                  d="M 28 24 A 42 42 0 0 1 84 24"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeOpacity="0.9"
                />
              </g>
            )}
          </svg>
        </div>

        {/* Missile Lock & Beam Charge Warning */}
        {showMissileLock && (
          <div className="absolute top-[28%] hud-panel border-red-500 px-3.5 py-1.5 flex items-center gap-2 text-red-400 font-bold tracking-widest uppercase animate-pulse">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <span>INCOMING HEAVY LOCK // EVADE</span>
          </div>
        )}

        {/* Contested Nav Zone Capture Progress */}
        {activeZoneLandmark && (
          <div className="absolute top-[20%] hud-panel border-emerald-400/70 px-4 py-2 min-w-56 text-center">
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold text-emerald-300 uppercase">
              <Radio className="w-3.5 h-3.5" />
              <span>CAPTURING {activeZoneLandmark.name}</span>
            </div>
            <div className="w-full bg-slate-900 h-1.5 mt-1.5 overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-100"
                style={{ width: `${Math.round(activeZoneLandmark.captureProgress)}%` }}
              />
            </div>
          </div>
        )}

        {/* Station Docking Prompt */}
        {nearbyStation && (
          <button
            onClick={dockAtStation}
            className="pointer-events-auto absolute bottom-16 sm:bottom-auto sm:top-[69%] hud-panel border-emerald-400 px-3 sm:px-4 py-1.5 sm:py-2 flex items-center gap-2 text-emerald-300 hover:bg-emerald-950/60 font-bold text-[10px] sm:text-xs tracking-wider uppercase cursor-pointer z-30"
          >
            <Anchor className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
            <span>[B] DOCK AT {nearbyStation.name}</span>
          </button>
        )}

        {/* Target Lock Telemetry */}
        {targetedInfo && (
          <div className="absolute top-[58%] hud-panel border-sky-400/55 px-2.5 sm:px-3.5 py-1 sm:py-2 min-w-40 sm:min-w-52">
            <div className="flex items-center justify-between text-[9px] sm:text-[10px] gap-2 sm:gap-3">
              <span className={`font-bold truncate max-w-28 sm:max-w-36 ${targetedInfo.isHostile ? 'text-amber-300' : 'text-sky-300'}`}>
                {targetedInfo.name}
              </span>
              <span className="text-sky-200 font-bold">{targetedInfo.distance}M</span>
            </div>
            {targetedInfo.shieldRatio > 0 && (
              <div className="w-full bg-slate-900 h-1 overflow-hidden mt-1">
                <div className="h-full bg-sky-400" style={{ width: `${Math.max(0, targetedInfo.shieldRatio * 100)}%` }} />
              </div>
            )}
            <div className="w-full bg-slate-900 h-1.5 overflow-hidden mt-0.5">
              <div
                className={`h-full ${targetedInfo.isHostile ? 'bg-red-500' : 'bg-amber-400'}`}
                style={{ width: `${Math.max(0, targetedInfo.hpRatio * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Warp Overlay */}
        {isWarping && (
          <div className="absolute inset-0 bg-sky-950/35 flex flex-col items-center justify-center text-center">
            <div className="text-xl sm:text-2xl font-bold text-sky-200 tracking-[0.28em] uppercase">
              HYPERSPACE TRANSIT
            </div>
            <div className="text-xs text-sky-400 mt-1">Jumping to target coordinates</div>
          </div>
        )}
      </div>

      {/* Compact Bottom-Center Mobile Telemetry Strip (between left stick and right fire buttons) */}
      <div className="lg:hidden flex flex-col items-center justify-end pointer-events-none pb-0.5">
        <div className="hud-panel px-2.5 py-1.5 w-44 sm:w-56 space-y-1">
          <div className="flex items-center justify-between text-[9px] font-bold">
            <span className="text-amber-400">
              {Math.round(tel.speed * 3.6)} <span className="text-[8px] text-slate-400">KM/H</span>
            </span>
            <span className={isOverheated ? 'text-red-400 animate-pulse' : 'text-sky-300'}>
              {isOverheated ? 'OVERHEAT' : activeWeaponSpec.label.slice(0, 6)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="flex items-center gap-1">
              <span className="text-[8px] text-sky-400 font-bold">SHD</span>
              <div className="flex-1 bg-slate-900 h-1.5 overflow-hidden">
                <div className="h-full bg-sky-400" style={{ width: `${Math.max(0, (tel.shield / tel.maxShield) * 100)}%` }} />
              </div>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[8px] text-emerald-400 font-bold">HUL</span>
              <div className="flex-1 bg-slate-900 h-1.5 overflow-hidden">
                <div
                  className={`h-full ${tel.health < tel.maxHealth * 0.3 ? 'bg-red-500' : 'bg-emerald-400'}`}
                  style={{ width: `${Math.max(0, (tel.health / tel.maxHealth) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Desktop Instrumentation */}
      <div className="hidden lg:flex flex-row items-end justify-between gap-3">
        {/* Left: Shield, Hull, Boost */}
        <div className="hud-panel p-3.5 min-w-60 space-y-2">
          <div>
            <div className="flex justify-between items-center text-[10px] mb-0.5 font-bold">
              <span className="flex items-center gap-1 text-sky-400">
                <Shield className="w-3 h-3" /> DEFLECTOR
              </span>
              <span className="text-sky-200">
                {Math.round(tel.shield)} / {tel.maxShield}
              </span>
            </div>
            <div className="w-full bg-slate-900/90 h-1.5 overflow-hidden border border-sky-500/20">
              <div
                className="h-full bg-sky-400 transition-all duration-100"
                style={{ width: `${Math.max(0, (tel.shield / tel.maxShield) * 100)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center text-[10px] mb-0.5 font-bold">
              <span className="flex items-center gap-1 text-emerald-400">
                <Zap className="w-3 h-3" /> HULL INTEGRITY
              </span>
              <span className={tel.health < tel.maxHealth * 0.3 ? 'text-red-400 font-bold' : 'text-emerald-200'}>
                {Math.round(tel.health)} / {tel.maxHealth}
              </span>
            </div>
            <div className="w-full bg-slate-900/90 h-1.5 overflow-hidden border border-emerald-500/20">
              <div
                className={`h-full transition-all duration-100 ${
                  tel.health < tel.maxHealth * 0.3 ? 'bg-red-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.max(0, (tel.health / tel.maxHealth) * 100)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center text-[10px] mb-0.5 font-bold">
              <span className="flex items-center gap-1 text-amber-400">
                <Flame className="w-3 h-3" /> THRUST BOOST [SHIFT]
              </span>
              <span className="text-amber-200">{Math.round((tel.fuel / tel.maxFuel) * 100)}%</span>
            </div>
            <div className="w-full bg-slate-900/90 h-1.5 overflow-hidden border border-amber-500/20">
              <div
                className="h-full bg-amber-400 transition-all duration-100"
                style={{ width: `${Math.max(0, (tel.fuel / tel.maxFuel) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Center: Speed & View Toggle */}
        <div className="hud-panel px-6 py-2.5 flex flex-col items-center">
          <div className="text-xl font-bold text-amber-400 tracking-wider">
            {Math.round(tel.speed * 3.6)} <span className="text-[11px] font-normal text-sky-300/70">KM/H</span>
          </div>
          <button
            id="camera-toggle-btn"
            onClick={toggleCameraMode}
            className="pointer-events-auto mt-0.5 flex items-center gap-1 text-[10px] text-slate-400 hover:text-sky-300 transition-colors cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>{cameraMode.toUpperCase()} [V]</span>
          </button>
        </div>

        {/* Right: Weapons & Cargo */}
        <div className="hud-panel p-3.5 min-w-68 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-sky-300">
            <div className="flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-sky-400" />
              <span className="uppercase tracking-wider">{activeWeaponSpec.name}</span>
            </div>
            <button
              id="cycle-weapon-btn"
              onClick={cycleWeapon}
              className="pointer-events-auto text-[10px] px-1.5 py-0.5 bg-slate-900 border border-sky-500/30 hover:border-sky-400 text-sky-300 cursor-pointer"
            >
              [X]
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1 pointer-events-auto">
            {WEAPON_CATALOG.map((w) => (
              <button
                key={w.id}
                id={`weapon-select-${w.id}`}
                onClick={() => switchWeapon(w.id)}
                className={`py-1 px-1 sci-btn border text-[9px] transition-colors cursor-pointer text-center ${
                  currentWeapon === w.id
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-bold'
                    : 'bg-slate-900/70 border-slate-700/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                {w.hotkey}·{w.label.slice(0, 4)}
              </button>
            ))}
          </div>

          <div>
            <div className="flex justify-between items-center text-[9px] mb-0.5">
              <span className={isOverheated ? 'text-red-400 font-bold' : 'text-slate-400'}>
                {isOverheated ? 'THERMAL LOCKOUT' : 'CORE TEMP'}
              </span>
              <span className={tel.weaponHeat > 80 ? 'text-red-400 font-bold' : 'text-sky-300'}>
                {Math.round(tel.weaponHeat)}%
              </span>
            </div>
            <div className="w-full bg-slate-900/90 h-1.5 overflow-hidden border border-sky-500/20">
              <div
                className={`h-full transition-all duration-100 ${
                  isOverheated ? 'bg-red-500' : tel.weaponHeat > 70 ? 'bg-orange-500' : 'bg-sky-400'
                }`}
                style={{ width: `${tel.weaponHeat}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-[9px]">
            <span className="text-purple-300 font-bold">SALVO [RMB]</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: tel.maxSecondaryAmmo }).map((_, idx) => (
                <span
                  key={idx}
                  className={`w-3.5 h-1.5 border ${
                    idx < tel.secondaryAmmo
                      ? 'bg-purple-400 border-purple-300'
                      : 'bg-slate-900 border-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] pt-1 border-t border-sky-500/15 text-slate-300">
            <span className="flex items-center gap-1">
              <Package className="w-3 h-3 text-amber-400" />
              CARGO BAY: {currentCargoCount}/{maxCargoCapacity} T
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function RadarDisplay({
  playerPos,
  playerRot,
  enemies,
  asteroids,
  collectibles,
  planets,
  landmarks
}: {
  playerPos: [number, number, number];
  playerRot: [number, number, number];
  enemies: Array<{ id: string; position: [number, number, number]; type: string }>;
  asteroids: Array<{ id: string; position: [number, number, number] }>;
  collectibles?: Array<{ id: string; position: [number, number, number]; mineralType: string }>;
  planets: Array<{ id: string; position: [number, number, number]; name: string }>;
  landmarks: SectorLandmark[];
}) {
  const radarRange = 900;
  const yaw = playerRot[1];

  const toRadarStyle = (pos: [number, number, number]) => {
    const dx = pos[0] - playerPos[0];
    const dz = pos[2] - playerPos[2];
    const localRight = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    const localForward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
    const dist = Math.sqrt(localRight * localRight + localForward * localForward);
    if (dist > radarRange) return null;
    return {
      left: `${50 + (localRight / radarRange) * 44}%`,
      top: `${50 + (-localForward / radarRange) * 44}%`
    };
  };

  return (
    <div className="relative w-16 h-16 sm:w-22 sm:h-22 md:w-26 md:h-26 rounded-full bg-[#060d18]/90 border border-sky-400/35 shadow-[0_0_20px_rgba(14,165,233,0.15)] overflow-hidden flex items-center justify-center">
      <div className="absolute w-3/4 h-3/4 rounded-full border border-sky-400/20" />
      <div className="absolute w-1/2 h-1/2 rounded-full border border-sky-400/20" />
      <div className="absolute w-full h-px bg-sky-400/20" />
      <div className="absolute h-full w-px bg-sky-400/20" />

      <div className="absolute w-1.5 h-1.5 rounded-full bg-amber-400 z-10" />
      <div className="absolute w-0 h-0 border-l-[3px] border-l-transparent border-r-[3px] border-r-transparent border-b-[6px] border-b-amber-300 -translate-y-2 z-10" />

      {landmarks.map((lm) => {
        if (lm.isCompleted && lm.type !== 'station') return null;
        const posStyle = toRadarStyle(lm.position);
        if (!posStyle) return null;
        const cls =
          lm.type === 'station'
            ? 'w-2.5 h-2.5 bg-emerald-400 border border-white'
            : lm.type === 'relay'
            ? 'w-2 h-2 bg-orange-500 rotate-45 border border-amber-200'
            : lm.type === 'contested_zone'
            ? 'w-2.5 h-2.5 rounded-full border border-emerald-400'
            : 'w-1.5 h-1.5 bg-cyan-300';
        return <div key={lm.id} className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 ${cls}`} style={posStyle} />;
      })}

      {planets.map((p) => {
        const dx = p.position[0] - playerPos[0];
        const dz = p.position[2] - playerPos[2];
        const localRight = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        const localForward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
        const dist = Math.sqrt(localRight * localRight + localForward * localForward);
        if (dist > radarRange) return null;

        return (
          <div
            key={p.id}
            className="absolute w-2.5 h-2.5 rounded-full border border-sky-400/80 bg-sky-950/90 -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${50 + (localRight / radarRange) * 44}%`,
              top: `${50 + (-localForward / radarRange) * 44}%`
            }}
          />
        );
      })}

      {asteroids.slice(0, 18).map((a) => {
        const dx = a.position[0] - playerPos[0];
        const dz = a.position[2] - playerPos[2];
        const localRight = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        const localForward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
        const dist = Math.sqrt(localRight * localRight + localForward * localForward);
        if (dist > radarRange) return null;

        return (
          <div
            key={a.id}
            className="absolute w-1 h-1 rounded-full bg-slate-500 -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${50 + (localRight / radarRange) * 44}%`,
              top: `${50 + (-localForward / radarRange) * 44}%`
            }}
          />
        );
      })}

      {collectibles
        ?.filter((c) => c.mineralType === 'shield_core' || c.mineralType === 'health_core')
        .map((c) => {
          const dx = c.position[0] - playerPos[0];
          const dz = c.position[2] - playerPos[2];
          const localRight = dx * Math.cos(yaw) - dz * Math.sin(yaw);
          const localForward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
          const dist = Math.sqrt(localRight * localRight + localForward * localForward);
          if (dist > radarRange) return null;
          const isHealth = c.mineralType === 'health_core';

          return (
            <div
              key={c.id}
              className={`absolute w-2 h-2 border border-white rotate-45 -translate-x-1/2 -translate-y-1/2 z-30 ${
                isHealth ? 'bg-emerald-400' : 'bg-sky-300'
              }`}
              style={{
                left: `${50 + (localRight / radarRange) * 44}%`,
                top: `${50 + (-localForward / radarRange) * 44}%`
              }}
            />
          );
        })}

      {enemies.map((e) => {
        const dx = e.position[0] - playerPos[0];
        const dz = e.position[2] - playerPos[2];
        const localRight = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        const localForward = -dx * Math.sin(yaw) - dz * Math.cos(yaw);
        const dist = Math.sqrt(localRight * localRight + localForward * localForward);
        if (dist > radarRange) return null;
        const isBoss = e.type === 'boss';
        const isCruiser = e.type === 'cruiser';

        return (
          <div
            key={e.id}
            className={`absolute rounded-full -translate-x-1/2 -translate-y-1/2 ${
              isBoss
                ? 'w-2.5 h-2.5 bg-red-500 border border-white z-20'
                : isCruiser
                ? 'w-2 h-2 bg-orange-400'
                : 'w-1.5 h-1.5 bg-red-500'
            }`}
            style={{
              left: `${50 + (localRight / radarRange) * 44}%`,
              top: `${50 + (-localForward / radarRange) * 44}%`
            }}
          />
        );
      })}
    </div>
  );
}
