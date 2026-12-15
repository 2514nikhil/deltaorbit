import {
  Play,
  X,
  Sliders,
  Wrench,
  MapPin,
  Eye,
  LogOut,
  Shield,
  Zap,
  Flame,
  Crosshair,
  Compass,
  Star,
  Coins,
  Package,
  Gauge,
  Trophy
} from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';
import { HULL_CATALOG, WEAPON_CATALOG } from '../../types';

interface PauseModalProps {
  onExitToMenu?: () => void;
}

export function PauseModal({ onExitToMenu }: PauseModalProps) {
  const closeModal = useGameStore((s) => s.closeModal);
  const openModal = useGameStore((s) => s.openModal);
  const health = useGameStore((s) => s.health);
  const maxHealth = useGameStore((s) => s.maxHealth);
  const shield = useGameStore((s) => s.shield);
  const maxShield = useGameStore((s) => s.maxShield);
  const fuel = useGameStore((s) => s.fuel);
  const maxFuel = useGameStore((s) => s.maxFuel);
  const speed = useGameStore((s) => s.speed);
  const credits = useGameStore((s) => s.credits);
  const stars = useGameStore((s) => s.stars);
  const kills = useGameStore((s) => s.kills);
  const hullClass = useGameStore((s) => s.hullClass);
  const currentWeapon = useGameStore((s) => s.currentWeapon || 'pulse_cannon');
  const cargo = useGameStore((s) => s.cargo);
  const maxCargoCapacity = useGameStore((s) => s.maxCargoCapacity);
  const currentSector = useGameStore((s) => s.currentSector);
  const currentSectorCoord = useGameStore((s) => s.currentSectorCoord);
  const sectorEnemiesDefeated = useGameStore((s) => s.sectorEnemiesDefeated);
  const enemies = useGameStore((s) => s.enemies);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const toggleCameraMode = useGameStore((s) => s.toggleCameraMode);
  const switchWeapon = useGameStore((s) => s.switchWeapon);

  const hullInfo = HULL_CATALOG.find((h) => h.id === hullClass) || HULL_CATALOG[0];
  const currentCargoCount = Object.values(cargo).reduce((a, b) => a + b, 0);
  const bossActive = enemies.some((e) => e.type === 'boss');
  const nextBossProgress = sectorEnemiesDefeated % 12;

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 font-mono select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-modal w-full max-w-3xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-sky-500/20 flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-amber-400 tracking-widest uppercase">
              FLIGHT SUSPENDED // PAUSE
            </div>
            <div className="text-[11px] text-slate-400">
              {currentSector.name} [{currentSectorCoord[0]}, {currentSectorCoord[2]}] · {hullInfo.name}
            </div>
          </div>

          <button
            id="close-pause-modal"
            onClick={closeModal}
            className="p-1.5 sci-btn bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-slate-200">
          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5"><Star className="w-3.5 h-3.5 text-amber-400" /> STARS</span>
              <span className="font-bold text-amber-300">{stars}</span>
            </div>
            <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5"><Coins className="w-3.5 h-3.5 text-amber-400" /> CREDITS</span>
              <span className="font-bold text-slate-200">{credits.toLocaleString()}</span>
            </div>
            <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5"><Gauge className="w-3.5 h-3.5 text-sky-400" /> SPEED</span>
              <span className="font-bold text-sky-300">{Math.round(speed * 3.6)} KM/H</span>
            </div>
            <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5"><Package className="w-3.5 h-3.5 text-amber-400" /> CARGO</span>
              <span className="font-bold text-slate-200">{currentCargoCount}/{maxCargoCapacity}</span>
            </div>
          </div>

          {/* Vessel Integrity */}
          <div className="p-4 rounded bg-slate-950/70 border border-slate-800 space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-sky-400 flex items-center gap-1.5 font-bold"><Shield className="w-3.5 h-3.5" /> SHIELD</span>
              <span>{Math.round(shield)} / {maxShield} MW</span>
            </div>
            <div className="w-full bg-slate-900 h-2 rounded-xs overflow-hidden">
              <div className="h-full bg-sky-400" style={{ width: `${Math.max(0, (shield / maxShield) * 100)}%` }} />
            </div>

            <div className="flex justify-between pt-1">
              <span className="text-emerald-400 flex items-center gap-1.5 font-bold"><Zap className="w-3.5 h-3.5" /> HULL</span>
              <span>{Math.round(health)} / {maxHealth} HP</span>
            </div>
            <div className="w-full bg-slate-900 h-2 rounded-xs overflow-hidden">
              <div
                className={`h-full ${health < maxHealth * 0.3 ? 'bg-red-500' : 'bg-emerald-500'}`}
                style={{ width: `${Math.max(0, (health / maxHealth) * 100)}%` }}
              />
            </div>

            <div className="flex justify-between pt-1">
              <span className="text-amber-400 flex items-center gap-1.5 font-bold"><Flame className="w-3.5 h-3.5" /> BOOST FUEL</span>
              <span>{Math.round((fuel / maxFuel) * 100)}%</span>
            </div>
            <div className="w-full bg-slate-900 h-1.5 rounded-xs overflow-hidden">
              <div className="h-full bg-amber-400" style={{ width: `${Math.max(0, (fuel / maxFuel) * 100)}%` }} />
            </div>
          </div>

          {/* Sector Status */}
          <div className="p-4 rounded bg-slate-950/70 border border-slate-800 flex flex-col sm:flex-row justify-between gap-3 text-xs">
            <div>
              <div className="text-amber-400 font-bold flex items-center gap-1.5 mb-1">
                <Compass className="w-3.5 h-3.5" /> {currentSector.name.toUpperCase()} (THREAT {currentSector.dangerLevel}/5)
              </div>
              <p className="text-slate-400 text-[11px]">{currentSector.description}</p>
            </div>
            <div className="space-y-1 shrink-0 sm:text-right">
              <div>
                SORTIE KILLS: <strong className="text-red-400">{kills}</strong>
              </div>
              <div>
                NEXT BOSS WAVE:{' '}
                <strong className={bossActive ? 'text-red-400' : 'text-amber-300'}>
                  {bossActive ? 'BOSS ACTIVE' : `${nextBossProgress} / 12`}
                </strong>
              </div>
            </div>
          </div>

          {/* Weapon Switcher */}
          <div className="p-4 rounded bg-slate-950/70 border border-slate-800 space-y-2.5">
            <div className="text-xs font-bold text-sky-400 flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5" /> ACTIVE WEAPON
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {WEAPON_CATALOG.map((w) => (
                <button
                  key={w.id}
                  id={`pause-weapon-${w.id}`}
                  onClick={() => switchWeapon(w.id)}
                  className={`p-2 rounded border text-left transition-colors cursor-pointer ${
                    currentWeapon === w.id
                      ? 'bg-sky-950/80 border-sky-400 text-sky-200'
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-600 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span>{w.label}</span>
                    <span className="text-[9px] text-slate-500">[{w.hotkey}]</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 truncate">{w.name}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 text-xs">
            <button
              id="pause-hangar-button"
              onClick={() => openModal('hangar')}
              className="px-3 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5 text-amber-400" /> SHIPYARD
            </button>
            <button
              id="pause-map-button"
              onClick={() => openModal('sectorMap')}
              className="px-3 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-sky-400" /> MAP
            </button>
            <button
              id="pause-settings-button"
              onClick={() => openModal('settings')}
              className="px-3 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-amber-400" /> SETTINGS
            </button>
            <button
              id="pause-leaderboard-button"
              onClick={() => openModal('leaderboard')}
              className="px-3 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" /> RANKS
            </button>
            <button
              id="pause-camera-toggle-btn"
              onClick={toggleCameraMode}
              className="px-3 py-2 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer col-span-2 sm:col-span-1"
            >
              <Eye className="w-3.5 h-3.5 text-sky-400" /> {cameraMode.toUpperCase()}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {onExitToMenu && (
              <button
                id="pause-exit-menu-button"
                onClick={onExitToMenu}
                className="px-3.5 py-2 rounded bg-slate-900 hover:bg-red-950/60 border border-slate-700 hover:border-red-600 text-slate-300 hover:text-red-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>MENU</span>
              </button>
            )}

            <button
              id="resume-flight-main-btn"
              onClick={closeModal}
              className="flex-1 sm:flex-none px-5 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>RESUME</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
