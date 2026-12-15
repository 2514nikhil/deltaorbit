import { useState, useEffect } from 'react';
import {
  Play,
  Wrench,
  MapPin,
  Sliders,
  Star,
  Coins,
  Skull,
  Target,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Trophy,
  User,
  Edit3
} from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';
import { HULL_CATALOG } from '../../types';
import { isFullscreen, toggleFullscreen } from '../../utils/fullscreen';
import { PilotRegistrationModal } from './PilotRegistrationModal';

interface HomePageProps {
  onPlay: () => void;
}

export function HomePage({ onPlay }: HomePageProps) {
  const [fullScreenActive, setFullScreenActive] = useState(false);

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

  const credits = useGameStore((s) => s.credits);
  const stars = useGameStore((s) => s.stars);
  const careerKills = useGameStore((s) => s.careerKills);
  const hullClass = useGameStore((s) => s.hullClass);
  const unlockedHulls = useGameStore((s) => s.unlockedHulls);
  const currentSector = useGameStore((s) => s.currentSector);
  const openModal = useGameStore((s) => s.openModal);
  const quests = useGameStore((s) => s.quests);
  const isMuted = useGameStore((s) => s.isMuted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const initAudio = useGameStore((s) => s.initAudio);
  const pilotName = useGameStore((s) => s.pilotName);
  const leaderboard = useGameStore((s) => s.leaderboard);

  const [showPilotModal, setShowPilotModal] = useState(false);
  const currentHull = HULL_CATALOG.find((h) => h.id === hullClass) || HULL_CATALOG[0];

  const handleLaunchClick = () => {
    initAudio();
    onPlay();
  };

  const handleConfirmLaunch = () => {
    setShowPilotModal(false);
    initAudio();
    onPlay();
  };

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden select-none text-slate-100 flex flex-col justify-between pointer-events-none">
      {/* Subtle Vignette over the live 3D space scene behind */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#05080f]/85 via-[#05080f]/45 to-[#05080f]/75 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#05080f]/85 via-transparent to-[#05080f]/70 pointer-events-none" />

      {/* Top Navigation Bar */}
      <header className="relative z-10 px-3 sm:px-8 py-2 sm:py-3.5 flex items-center justify-between border-b border-slate-400/15 bg-[#06090f]/80 backdrop-blur-md pointer-events-auto shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="w-1.5 sm:w-2 h-5 sm:h-6 bg-amber-500" />
            <span className="text-base sm:text-xl font-bold tracking-[0.16em] sm:tracking-[0.18em] text-white uppercase">
              DELTA ORBIT
            </span>
          </div>
          <span className="hidden md:inline-block text-xs font-mono text-slate-400 border-l border-slate-700 pl-4">
            {currentSector.name.toUpperCase()}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 font-mono text-xs">
          <button
            onClick={() => setShowPilotModal(true)}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 rounded text-slate-200 transition-colors cursor-pointer"
            title="Edit Pilot Callsign"
          >
            <User className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-bold tracking-wider">{pilotName}</span>
            <Edit3 className="w-3 h-3 text-slate-500" />
          </button>

          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900/80 border border-slate-700/80 rounded text-amber-400 font-bold">
            <Star className="w-3.5 h-3.5 fill-amber-400" />
            <span>{stars}</span>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900/80 border border-slate-700/80 rounded text-slate-100 font-bold">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>{credits.toLocaleString()}</span>
            <span className="text-[10px] text-slate-400">CR</span>
          </div>

          <button
            id="home-audio-toggle"
            onClick={() => {
              initAudio();
              toggleMute();
            }}
            className="p-2 rounded bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-slate-300" />}
          </button>

          <button
            id="home-fullscreen-toggle"
            onClick={async () => {
              const fs = await toggleFullscreen();
              setFullScreenActive(fs);
            }}
            className="p-2 rounded bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title={fullScreenActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            {fullScreenActive ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>

          <button
            id="home-settings-button"
            onClick={() => openModal('settings')}
            className="p-2 rounded bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Settings & Audio"
          >
            <Sliders className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 px-3 sm:px-8 lg:px-12 py-3 sm:py-6 max-w-6xl mx-auto w-full flex-1 overflow-y-auto flex flex-col lg:flex-row items-start lg:items-center justify-center lg:justify-between gap-4 lg:gap-8 pointer-events-auto">
        {/* Left: Mission Launch & Loadout */}
        <div className="max-w-lg w-full space-y-3 sm:space-y-5 my-auto">
          <div>
            <div className="text-[10px] sm:text-xs font-mono tracking-[0.22em] text-amber-400 uppercase mb-0.5 sm:mb-1">
              {currentHull.designation} // {currentHull.name}
            </div>
            <h1 className="text-3xl sm:text-5xl md:text-7xl font-bold tracking-wider text-white uppercase leading-none">
              DELTA ORBIT
            </h1>
            <p className="text-xs sm:text-base text-slate-300/90 mt-1.5 sm:mt-2 max-w-md">
              Patrol contested orbital sectors, mine mineral belts, and intercept hostile dreadnoughts.
            </p>
          </div>

          {/* Primary Launch Button */}
          <div className="flex flex-row gap-2">
            <button
              id="home-play-button"
              onClick={handleLaunchClick}
              className="flex-1 px-4 sm:px-6 py-2.5 sm:py-3.5 sci-btn bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm sm:text-base tracking-[0.16em] sm:tracking-[0.18em] uppercase transition-colors flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>LAUNCH SORTIE</span>
            </button>

            <button
              onClick={() => setShowPilotModal(true)}
              className="sm:hidden px-3 py-2.5 hud-panel text-[11px] font-mono text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <User className="w-3.5 h-3.5 text-amber-400" />
              <span className="max-w-20 truncate">{pilotName}</span>
            </button>
          </div>

          {/* Secondary Menu Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
            <button
              id="home-hangar-button"
              onClick={() => openModal('hangar')}
              className="px-3 py-2.5 hud-panel hover:border-sky-400/70 hover:text-white text-slate-200 font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5 text-amber-400" />
              <span>SHIPYARD</span>
            </button>

            <button
              id="home-map-button"
              onClick={() => openModal('sectorMap')}
              className="px-3 py-2.5 hud-panel hover:border-sky-400/70 hover:text-white text-slate-200 font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-sky-400" />
              <span>STAR MAP</span>
            </button>

            <button
              id="home-directives-button"
              onClick={() => openModal('quests')}
              className="px-3 py-2.5 hud-panel hover:border-sky-400/70 hover:text-white text-slate-200 font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Target className="w-3.5 h-3.5 text-amber-400" />
              <span>QUESTS ({quests.length})</span>
            </button>

            <button
              id="home-leaderboard-button"
              onClick={() => openModal('leaderboard')}
              className="px-3 py-2.5 hud-panel hover:border-sky-400/70 hover:text-white text-slate-200 font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>RANKS</span>
            </button>
          </div>

          {/* Compact Career Telemetry */}
          <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-xs text-slate-400">
            <div>
              HULLS: <span className="text-slate-200 font-bold">{unlockedHulls.length}/5</span>
            </div>
            <div className="h-3 w-px bg-slate-700" />
            <div className="flex items-center gap-1">
              <Skull className="w-3.5 h-3.5 text-red-400" />
              CAREER KILLS: <span className="text-slate-200 font-bold">{careerKills}</span>
            </div>
          </div>
        </div>

        {/* Right: Clean Top Pilots Standings Panel (Desktop) */}
        <div className="hidden lg:flex flex-col w-84 hud-panel overflow-hidden shrink-0">
          <div className="px-4 py-3 border-b border-sky-400/20 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono font-bold tracking-wider text-slate-200 uppercase">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>TOP PILOTS</span>
            </div>
            <button
              onClick={() => openModal('leaderboard')}
              className="text-[11px] font-mono text-amber-400 hover:text-amber-300 cursor-pointer"
            >
              ALL [L]
            </button>
          </div>

          <div className="divide-y divide-slate-800/70 font-mono">
            {leaderboard.slice(0, 5).map((entry, idx) => (
              <div
                key={entry.id}
                onClick={() => openModal('leaderboard')}
                className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-800/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-5 text-xs font-bold ${
                      idx === 0 ? 'text-amber-400' : idx === 1 ? 'text-slate-300' : idx === 2 ? 'text-amber-600' : 'text-slate-500'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-100 truncate">{entry.pilotName}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {entry.hullName} · {entry.kills} kills
                    </div>
                  </div>
                </div>
                <div className="text-xs font-bold text-amber-300 shrink-0">
                  {entry.score.toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Bottom Controls Strip */}
      <footer className="relative z-10 px-4 sm:px-8 py-3 border-t border-slate-400/10 bg-[#06090f]/70 backdrop-blur-sm hidden lg:flex items-center justify-between font-mono text-[11px] text-slate-400 pointer-events-auto">
        <div className="flex items-center gap-4">
          <span><strong className="text-slate-200">WASD</strong> Flight</span>
          <span><strong className="text-slate-200">Q / E</strong> Roll</span>
          <span><strong className="text-slate-200">MOUSE</strong> Aim</span>
          <span><strong className="text-slate-200">LMB / SPACE</strong> Fire</span>
          <span><strong className="text-slate-200">RMB</strong> Missile Salvo</span>
          <span><strong className="text-slate-200">T</strong> Lock Target</span>
          <span><strong className="text-slate-200">Z</strong> 180° Flip</span>
        </div>
        <div>
          <span><strong className="text-slate-200">1–5</strong> Weapons · <strong className="text-slate-200">V</strong> Camera · <strong className="text-slate-200">ESC</strong> Pause</span>
        </div>
      </footer>

      <PilotRegistrationModal
        isOpen={showPilotModal}
        onClose={() => setShowPilotModal(false)}
        onConfirmLaunch={handleConfirmLaunch}
      />
    </div>
  );
}
