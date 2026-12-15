import { useState } from 'react';
import { X, Navigation, Globe, Compass, ChevronRight, ShieldAlert, CheckCircle2, Zap } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';
import { generateSectorData } from '../../systems/procedural';

export function SectorMapModal() {
  const currentSectorCoord = useGameStore((s) => s.currentSectorCoord);
  const securedSectors = useGameStore((s) => s.securedSectors);
  const startWarpToSector = useGameStore((s) => s.startWarpToSector);
  const isGameActive = useGameStore((s) => s.isGameActive);
  const closeModal = useGameStore((s) => s.closeModal);

  const [selectedCoord, setSelectedCoord] = useState<[number, number, number]>(currentSectorCoord);

  const [cx, cy, cz] = currentSectorCoord;
  const gridCoords: Array<[number, number, number]> = [];
  const range = 2;

  for (let z = cz - range; z <= cz + range; z++) {
    for (let x = cx - range; x <= cx + range; x++) {
      gridCoords.push([x, cy, z]);
    }
  }

  const selectedSector = generateSectorData(selectedCoord);
  const isCurrent =
    selectedCoord[0] === currentSectorCoord[0] &&
    selectedCoord[1] === currentSectorCoord[1] &&
    selectedCoord[2] === currentSectorCoord[2];

  const dx = selectedCoord[0] - currentSectorCoord[0];
  const dz = selectedCoord[2] - currentSectorCoord[2];
  const distanceLY = Math.round(Math.sqrt(dx * dx + dz * dz) * 14.2 * 10) / 10;

  const starColors: Record<number, { core: string; glow: string; type: string }> = {
    1: { core: '#60a5fa', glow: 'rgba(96, 165, 250, 0.35)', type: 'Blue Subgiant' },
    2: { core: '#bae6fd', glow: 'rgba(186, 230, 253, 0.35)', type: 'Yellow-White' },
    3: { core: '#fbbf24', glow: 'rgba(251, 191, 36, 0.4)', type: 'G-Type Yellow' },
    4: { core: '#fb923c', glow: 'rgba(251, 146, 60, 0.45)', type: 'Orange Giant' },
    5: { core: '#f87171', glow: 'rgba(248, 113, 113, 0.5)', type: 'Red Supergiant' }
  };

  const currentStarInfo = starColors[selectedSector.dangerLevel] || starColors[3];

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 font-mono select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-modal w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-3.5 border-b border-sky-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Compass className="w-4 h-4 text-sky-400" />
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">STAR MAP</h2>
              <div className="text-[10px] text-slate-400">
                SECTOR [{currentSectorCoord[0]}, {currentSectorCoord[2]}]
              </div>
            </div>
          </div>

          <button
            id="close-sector-map"
            onClick={closeModal}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 flex flex-col items-center justify-center bg-slate-950/80 p-4 rounded border border-slate-800">
            <div className="grid grid-cols-5 gap-2 w-full max-w-xs sm:max-w-sm aspect-square">
              {gridCoords.map(([x, y, z]) => {
                const sector = generateSectorData([x, y, z]);
                const isSelected =
                  selectedCoord[0] === x && selectedCoord[1] === y && selectedCoord[2] === z;
                const isHere =
                  currentSectorCoord[0] === x &&
                  currentSectorCoord[1] === y &&
                  currentSectorCoord[2] === z;
                const isSecured = securedSectors.includes(sector.id);
                const star = starColors[sector.dangerLevel] || starColors[3];

                return (
                  <button
                    id={`sector-star-${x}-${z}`}
                    key={`chart-${x}-${y}-${z}`}
                    onClick={() => setSelectedCoord([x, y, z])}
                    className={`relative rounded p-1 flex flex-col items-center justify-center transition-colors cursor-pointer border ${
                      isSelected
                        ? 'bg-slate-800/90 border-sky-400'
                        : isHere
                        ? 'bg-sky-950/40 border-sky-500/50 hover:bg-slate-900'
                        : isSecured
                        ? 'bg-emerald-950/25 border-emerald-500/40 hover:bg-slate-800/80'
                        : 'bg-slate-900/60 hover:bg-slate-800/80 border-slate-800'
                    }`}
                  >
                    {isHere && (
                      <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-sky-400" />
                    )}
                    {isSecured && (
                      <CheckCircle2 className="absolute top-1 left-1 w-2.5 h-2.5 text-emerald-400" />
                    )}

                    <div className="relative w-6 h-6 flex items-center justify-center">
                      <div className="absolute inset-0 rounded-full blur-xs" style={{ backgroundColor: star.glow }} />
                      <div className="w-3 h-3 rounded-full relative z-10" style={{ backgroundColor: star.core }} />
                    </div>

                    <span className="text-[9px] font-bold text-slate-300 mt-1">
                      [{x},{z}]
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col justify-between space-y-3 bg-slate-950/60 p-4 rounded border border-slate-800">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white">{selectedSector.name}</h3>
                    {securedSectors.includes(selectedSector.id) && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-bold">
                        SECURED
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-sky-400">{currentStarInfo.type}</div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                  [{selectedCoord[0]}, {selectedCoord[2]}]
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 flex items-center gap-1.5 text-[11px]">
                      <Zap className="w-3.5 h-3.5 text-amber-400" /> ENVIRONMENT
                    </span>
                    <span className="font-bold text-amber-300 uppercase text-[11px]">
                      {selectedSector.modifierLabel}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">{selectedSector.modifierDesc}</div>
                </div>
                <div className="flex items-center justify-between p-2 rounded bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 flex items-center gap-1.5 text-[11px]">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400" /> THREAT
                  </span>
                  <span
                    className={`font-bold ${
                      selectedSector.dangerLevel >= 4
                        ? 'text-red-400'
                        : selectedSector.dangerLevel >= 2
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    LEVEL {selectedSector.dangerLevel}/5
                  </span>
                </div>

                <div className="flex items-center justify-between p-2 rounded bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 flex items-center gap-1.5 text-[11px]">
                    <Navigation className="w-3.5 h-3.5 text-sky-400" /> DISTANCE
                  </span>
                  <span className="font-bold text-sky-300">
                    {isCurrent ? 'CURRENT' : `${distanceLY} LY`}
                  </span>
                </div>

                <div className="flex items-center justify-between p-2 rounded bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 flex items-center gap-1.5 text-[11px]">
                    <Globe className="w-3.5 h-3.5 text-emerald-400" /> BODIES & SITES
                  </span>
                  <span className="font-bold text-slate-200">
                    {selectedSector.planets.length} PLANETS · {(selectedSector.landmarks || []).length} SITES
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              {isCurrent ? (
                <div className="text-center py-2.5 text-xs font-bold text-sky-400 bg-sky-950/30 rounded border border-sky-800/40">
                  CURRENT SECTOR
                </div>
              ) : (
                <button
                  id="engage-warp-button"
                  onClick={() => startWarpToSector(selectedCoord)}
                  className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold tracking-wider text-xs rounded flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Navigation className="w-4 h-4" />
                  <span>{isGameActive ? `WARP TO SECTOR (${distanceLY} LY)` : 'SET STARTING SECTOR'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
