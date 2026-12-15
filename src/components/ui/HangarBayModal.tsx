import { useState } from 'react';
import {
  Shield,
  Zap,
  Flame,
  Crosshair,
  Package,
  Magnet,
  Coins,
  Wrench,
  Check,
  Star,
  Lock,
  ChevronRight,
  X
} from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';
import {
  UpgradesState,
  HULL_CATALOG,
  UPGRADE_COSTS,
  MINERAL_PRICES,
  HullClass,
  SHIP_MODS_CATALOG
} from '../../types';
import { HullPreviewCanvas } from './HullPreviewCanvas';

export function HangarBayModal() {
  const credits = useGameStore((s) => s.credits);
  const health = useGameStore((s) => s.health);
  const maxHealth = useGameStore((s) => s.maxHealth);
  const stars = useGameStore((s) => s.stars);
  const hullClass = useGameStore((s) => s.hullClass);
  const unlockedHulls = useGameStore((s) => s.unlockedHulls);
  const upgrades = useGameStore((s) => s.upgrades);
  const cargo = useGameStore((s) => s.cargo);
  const maxCargoCapacity = useGameStore((s) => s.maxCargoCapacity);
  const unlockedMods = useGameStore((s) => s.unlockedMods);
  const equippedMods = useGameStore((s) => s.equippedMods);

  const selectHull = useGameStore((s) => s.selectHull);
  const unlockHull = useGameStore((s) => s.unlockHull);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const unlockMod = useGameStore((s) => s.unlockMod);
  const toggleMod = useGameStore((s) => s.toggleMod);
  const sellCargo = useGameStore((s) => s.sellCargo);
  const sellAllCargo = useGameStore((s) => s.sellAllCargo);
  const repairShip = useGameStore((s) => s.repairShip);
  const closeModal = useGameStore((s) => s.closeModal);

  const [activeTab, setActiveTab] = useState<'hulls' | 'upgrades' | 'mods' | 'cargo'>('hulls');
  const [previewHullId, setPreviewHullId] = useState<HullClass>(hullClass);

  const UPGRADE_DATA: Array<{
    id: keyof UpgradesState;
    title: string;
    description: string;
    icon: typeof Zap;
    statLabel: string;
    statValue: (tier: number) => string;
  }> = [
    {
      id: 'hull',
      title: 'Composite Hull Armor',
      description: 'Reinforces airframe plating and raises maximum hull integrity.',
      icon: Zap,
      statLabel: 'Armor Bonus',
      statValue: (tier) => `+${tier * 50} HP`
    },
    {
      id: 'engine',
      title: 'Ion Thruster Drive',
      description: 'Increases cruise velocity, boost acceleration, and fuel tank capacity.',
      icon: Flame,
      statLabel: 'Top Cruise Speed',
      statValue: (tier) => `${Math.round((48 + tier * 14) * 3.6)} km/h`
    },
    {
      id: 'shield',
      title: 'Deflector Array',
      description: 'Expands shield capacity and increases out-of-combat recharge rate.',
      icon: Shield,
      statLabel: 'Shield Bonus',
      statValue: (tier) => `+${tier * 30} MW (${(4 + tier * 2.5).toFixed(1)}/s)`
    },
    {
      id: 'weapon',
      title: 'Weapons Overcharge',
      description: 'Increases weapon damage and unlocks a center accelerator cannon at Tier 3+.',
      icon: Crosshair,
      statLabel: 'Damage Bonus',
      statValue: (tier) => `+${Math.round((tier - 1) * 35)}%`
    },
    {
      id: 'cargo',
      title: 'Cargo Hold Expansion',
      description: 'Adds modular ore storage bays for asteroid mining runs.',
      icon: Package,
      statLabel: 'Capacity',
      statValue: (tier) => `${20 + tier * 15} Tons`
    },
    {
      id: 'magnet',
      title: 'Tractor Scoop Array',
      description: 'Extends salvage pickup range for mineral ores and field cores.',
      icon: Magnet,
      statLabel: 'Pull Radius',
      statValue: (tier) => `${35 + tier * 30} m`
    }
  ];

  const currentCargoCount = Object.values(cargo).reduce((a, b) => a + b, 0);
  const repairCost = Math.ceil((maxHealth - health) * 0.8);

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-sm font-mono text-slate-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-modal relative w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-sky-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Wrench className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold text-white tracking-wider uppercase">
              SHIPYARD // TERMINAL
            </h2>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <div className="flex items-center gap-1.5 px-2.5 py-1 sci-card text-amber-400 font-bold">
              <Star className="w-3.5 h-3.5 fill-amber-400" />
              <span>{stars}</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 sci-card text-slate-100 font-bold">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>{credits.toLocaleString()} CR</span>
            </div>
            <button
              onClick={closeModal}
              className="p-1.5 sci-btn bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex overflow-x-auto border-b border-slate-800 bg-slate-950/50 px-3 sm:px-5 gap-1 sm:gap-2 shrink-0">
          <button
            onClick={() => setActiveTab('hulls')}
            className={`py-2.5 px-2.5 sm:px-4 font-bold text-[11px] sm:text-xs uppercase tracking-wider border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'hulls'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            HULLS
          </button>
          <button
            onClick={() => setActiveTab('upgrades')}
            className={`py-2.5 px-2.5 sm:px-4 font-bold text-[11px] sm:text-xs uppercase tracking-wider border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'upgrades'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            UPGRADES
          </button>
          <button
            onClick={() => setActiveTab('mods')}
            className={`py-2.5 px-2.5 sm:px-4 font-bold text-[11px] sm:text-xs uppercase tracking-wider border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'mods'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            MODS ({equippedMods.length}/3)
          </button>
          <button
            onClick={() => setActiveTab('cargo')}
            className={`py-2.5 px-2.5 sm:px-4 font-bold text-[11px] sm:text-xs uppercase tracking-wider border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'cargo'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            CARGO ({currentCargoCount}/{maxCargoCapacity})
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {activeTab === 'hulls' && (() => {
            const previewHull = HULL_CATALOG.find((h) => h.id === previewHullId) || HULL_CATALOG[0];

            return (
              <div className="space-y-4">
                <div className="bg-slate-950/80 border border-slate-800 rounded p-4 grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="md:col-span-6 h-56 sm:h-64 w-full">
                    <HullPreviewCanvas hullId={previewHullId} />
                  </div>

                  <div className="md:col-span-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="text-[11px] text-sky-400 font-bold uppercase tracking-wider">
                            {previewHull.designation} · {previewHull.role}
                          </div>
                          <h3 className="text-lg font-bold text-white mt-0.5">{previewHull.name}</h3>
                        </div>
                        {unlockedHulls.includes(previewHull.id) ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold flex items-center gap-1">
                            <Check className="w-3 h-3" /> OWNED
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold flex items-center gap-1">
                            <Star className="w-3 h-3 fill-amber-300" /> {previewHull.requiredStars}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">{previewHull.description}</p>

                      <div className="grid grid-cols-4 gap-2 mt-4 text-center bg-slate-900 border border-slate-800 rounded p-2 text-[10px]">
                        <div>
                          <div className="text-slate-500">HULL</div>
                          <div className="font-bold text-emerald-400 text-xs mt-0.5">{previewHull.baseHealth}</div>
                        </div>
                        <div>
                          <div className="text-slate-500">SHIELD</div>
                          <div className="font-bold text-sky-400 text-xs mt-0.5">{previewHull.baseShield}</div>
                        </div>
                        <div>
                          <div className="text-slate-500">SPEED</div>
                          <div className="font-bold text-amber-400 text-xs mt-0.5">{Math.round(previewHull.speedMultiplier * 100)}%</div>
                        </div>
                        <div>
                          <div className="text-slate-500">ARMOR</div>
                          <div className="font-bold text-slate-200 text-xs mt-0.5">{Math.round(previewHull.collisionResistance * 100)}%</div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800">
                      {hullClass === previewHull.id ? (
                        <div className="w-full py-2 text-center text-xs font-bold text-amber-300 bg-amber-500/10 rounded border border-amber-500/30">
                          ACTIVE AIRFRAME
                        </div>
                      ) : unlockedHulls.includes(previewHull.id) ? (
                        <button
                          onClick={() => selectHull(previewHull.id)}
                          className="w-full py-2 px-3 rounded bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <span>EQUIP HULL</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      ) : stars >= previewHull.requiredStars ? (
                        <button
                          onClick={() => unlockHull(previewHull.id)}
                          className="w-full py-2 px-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Star className="w-4 h-4 fill-slate-950" />
                          <span>UNLOCK ({previewHull.requiredStars} STARS)</span>
                        </button>
                      ) : (
                        <div className="w-full py-2 text-center text-xs text-slate-500 bg-slate-900 rounded border border-slate-800 flex items-center justify-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" />
                          <span>REQUIRES {previewHull.requiredStars - stars} MORE STARS</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {HULL_CATALOG.map((hull) => {
                    const isUnlocked = unlockedHulls.includes(hull.id);
                    const isEquipped = hullClass === hull.id;
                    const isSelected = previewHullId === hull.id;
                    const canUnlock = stars >= hull.requiredStars;

                    return (
                      <div
                        key={hull.id}
                        onClick={() => setPreviewHullId(hull.id)}
                        className={`border rounded p-3 flex flex-col justify-between cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-sky-400 bg-slate-950'
                            : isEquipped
                            ? 'border-amber-500/50 bg-slate-950/90'
                            : 'border-slate-800 bg-slate-900/60 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="text-sm font-bold text-slate-100 flex items-center gap-2">
                              <span>{hull.name}</span>
                              {isEquipped && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                                  ACTIVE
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {hull.designation} · {hull.role}
                            </div>
                          </div>

                          <div>
                            {isUnlocked ? (
                              <span className="text-[10px] text-emerald-400 font-bold">OWNED</span>
                            ) : (
                              <span className="text-xs text-amber-400 font-bold flex items-center gap-1">
                                <Star className="w-3 h-3 fill-amber-400" /> {hull.requiredStars}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">
                            HP {hull.baseHealth} · SHD {hull.baseShield} · SPD {Math.round(hull.speedMultiplier * 100)}%
                          </span>
                          {!isEquipped && isUnlocked && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                selectHull(hull.id);
                              }}
                              className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer"
                            >
                              EQUIP
                            </button>
                          )}
                          {!isUnlocked && canUnlock && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                unlockHull(hull.id);
                              }}
                              className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                            >
                              UNLOCK
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {activeTab === 'upgrades' && (
            <div className="space-y-4">
              {health < maxHealth && (
                <div className="bg-red-950/35 border border-red-700/60 rounded p-3 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-red-400">HULL REPAIRS AVAILABLE</div>
                    <div className="text-[11px] text-slate-400">
                      Missing {Math.round(maxHealth - health)} HP
                    </div>
                  </div>
                  <button
                    onClick={repairShip}
                    disabled={credits < repairCost}
                    className="px-4 py-1.5 bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white font-bold text-xs rounded cursor-pointer"
                  >
                    REPAIR ({repairCost} CR)
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {UPGRADE_DATA.map((up) => {
                  const currentTier = upgrades[up.id];
                  const isMax = currentTier >= 5;
                  const nextCost = UPGRADE_COSTS[up.id][currentTier] || 0;
                  const canAfford = credits >= nextCost;

                  return (
                    <div
                      key={up.id}
                      className="border border-slate-800 bg-slate-950/70 rounded p-3.5 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2">
                            <up.icon className="w-4 h-4 text-amber-400" />
                            <span className="font-bold text-xs text-slate-100">{up.title}</span>
                          </div>
                          <span className="text-[11px] text-amber-400 font-bold">
                            LVL {currentTier}/5
                          </span>
                        </div>

                        <div className="flex gap-1 mb-2">
                          {[1, 2, 3, 4, 5].map((t) => (
                            <div
                              key={t}
                              className={`h-1 flex-1 rounded-xs ${
                                t <= currentTier ? 'bg-amber-400' : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>

                        <p className="text-[11px] text-slate-400 mb-2">{up.description}</p>

                        <div className="flex justify-between text-[11px] text-slate-400 pt-1.5 border-t border-slate-800">
                          <span>{up.statLabel}:</span>
                          <strong className="text-slate-200">{up.statValue(currentTier)}</strong>
                        </div>
                      </div>

                      <div className="mt-3">
                        {isMax ? (
                          <div className="w-full py-1.5 text-center text-xs font-bold text-emerald-400 bg-emerald-950/30 rounded border border-emerald-800/40">
                            MAX LEVEL
                          </div>
                        ) : (
                          <button
                            onClick={() => buyUpgrade(up.id)}
                            disabled={!canAfford}
                            className="w-full py-1.5 px-3 rounded bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                          >
                            UPGRADE LVL {currentTier + 1} · {nextCost.toLocaleString()} CR
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'mods' && (
            <div className="space-y-4">
              <div className="bg-slate-950/80 border border-sky-500/25 rounded p-3 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-sky-300 uppercase">TACTICAL AUGMENT SLOTS</div>
                  <div className="text-[11px] text-slate-400">
                    Equip up to 3 specialized combat & flight mods simultaneously.
                  </div>
                </div>
                <span className="px-3 py-1 bg-slate-900 border border-sky-500/40 text-amber-400 font-bold">
                  {equippedMods.length} / 3 ACTIVE
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {SHIP_MODS_CATALOG.map((mod) => {
                  const isUnlocked = unlockedMods.includes(mod.id);
                  const isEquipped = equippedMods.includes(mod.id);
                  const canAfford = credits >= mod.cost;

                  return (
                    <div
                      key={mod.id}
                      className={`border rounded p-3.5 flex flex-col justify-between bg-slate-950/70 ${
                        isEquipped ? 'border-sky-400/70' : 'border-slate-800'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-bold text-xs text-slate-100 uppercase tracking-wider" style={{ color: mod.accent }}>
                            {mod.name}
                          </span>
                          {isEquipped ? (
                            <span className="text-[10px] px-2 py-0.5 bg-sky-500/20 border border-sky-400/50 text-sky-300 font-bold">
                              ACTIVE
                            </span>
                          ) : isUnlocked ? (
                            <span className="text-[10px] px-2 py-0.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                              OWNED
                            </span>
                          ) : (
                            <span className="text-[10px] text-amber-400 font-bold">
                              {mod.cost.toLocaleString()} CR
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{mod.description}</p>
                      </div>

                      <div className="mt-3">
                        {isUnlocked ? (
                          <button
                            onClick={() => toggleMod(mod.id)}
                            disabled={!isEquipped && equippedMods.length >= 3}
                            className={`w-full py-1.5 px-3 rounded font-bold text-xs transition-colors cursor-pointer ${
                              isEquipped
                                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600'
                                : 'bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white'
                            }`}
                          >
                            {isEquipped ? 'UNEQUIP MOD' : equippedMods.length >= 3 ? 'SLOTS FULL (MAX 3)' : 'EQUIP MOD'}
                          </button>
                        ) : (
                          <button
                            onClick={() => unlockMod(mod.id)}
                            disabled={!canAfford}
                            className="w-full py-1.5 px-3 rounded bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
                          >
                            UNLOCK · {mod.cost.toLocaleString()} CR
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'cargo' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-slate-950/80 border border-slate-800 rounded p-3">
                <div className="text-xs text-slate-300">
                  Payload: <strong className="text-white">{currentCargoCount}</strong> / {maxCargoCapacity} Tons
                </div>
                {currentCargoCount > 0 && (
                  <button
                    onClick={sellAllCargo}
                    className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded cursor-pointer"
                  >
                    SELL ALL CARGO
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    { id: 'iron', name: 'Iron Ore', color: '#94a3b8' },
                    { id: 'titanium', name: 'Titanium Crystal', color: '#38bdf8' },
                    { id: 'plasma', name: 'Quantum Plasma', color: '#a855f7' },
                    { id: 'nova', name: 'Nova Shards', color: '#f97316' }
                  ] as const
                ).map((mineral) => {
                  const qty = cargo[mineral.id] || 0;
                  const unitVal = MINERAL_PRICES[mineral.id];
                  const totalVal = qty * unitVal;

                  return (
                    <div
                      key={mineral.id}
                      className="border border-slate-800 bg-slate-950/60 rounded p-3 flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: mineral.color }} />
                          <span>{mineral.name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1">
                          Qty: <strong className="text-white">{qty}</strong> · {unitVal} CR/unit
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-xs font-bold text-amber-400 mb-1">
                          {totalVal.toLocaleString()} CR
                        </div>
                        <button
                          onClick={() => sellCargo(mineral.id)}
                          disabled={qty <= 0}
                          className="px-3 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 font-bold text-[11px] rounded border border-slate-700 cursor-pointer"
                        >
                          SELL
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs">
          <div className="text-slate-400 text-[11px]">
            HULL: <strong className="text-emerald-400">{Math.round(health)}</strong>/{maxHealth} HP
          </div>
          <button
            onClick={closeModal}
            className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded flex items-center gap-1.5 cursor-pointer"
          >
            <span>DONE</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
