import { useState, useEffect } from 'react';
import { X, Volume2, VolumeX, Sliders, RefreshCw, Music, Disc } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';
import { soundManager } from '../../systems/audio';
import { MusicTheme } from '../../types';

export function SettingsModal() {
  const closeModal = useGameStore((s) => s.closeModal);
  const resetGame = useGameStore((s) => s.resetGame);
  const mouseSensitivity = useGameStore((s) => s.mouseSensitivity);
  const autoAimEnabled = useGameStore((s) => s.autoAimEnabled);

  const masterVolume = useGameStore((s) => s.masterVolume);
  const musicVolume = useGameStore((s) => s.musicVolume);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const musicTheme = useGameStore((s) => s.musicTheme);
  const isMuted = useGameStore((s) => s.isMuted);

  const setMasterVolume = useGameStore((s) => s.setMasterVolume);
  const setMusicVolume = useGameStore((s) => s.setMusicVolume);
  const setSfxVolume = useGameStore((s) => s.setSfxVolume);
  const setMusicTheme = useGameStore((s) => s.setMusicTheme);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const initAudio = useGameStore((s) => s.initAudio);

  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    initAudio();
    soundManager.resumeAudio().catch(() => {});
  }, [initAudio]);

  const handleTestSound = () => {
    initAudio();
    soundManager.resumeAudio().catch(() => {});
    soundManager.playTestChime();
  };

  return (
    <div
      onClick={closeModal}
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 font-mono text-slate-200 select-none overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-modal w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-4 border-b border-sky-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-amber-400 font-bold text-sm uppercase tracking-wider">
            <Sliders className="w-4 h-4" />
            <span>SETTINGS</span>
          </div>
          <button
            id="close-settings-modal"
            onClick={closeModal}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Audio Mixing */}
          <div className="p-4 rounded bg-slate-950/70 border border-slate-800 space-y-3.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span className="flex items-center gap-2">
                {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
                AUDIO
              </span>
              <div className="flex items-center gap-2">
                <button
                  id="audio-test-sound-button"
                  type="button"
                  onClick={handleTestSound}
                  className="px-2.5 py-1 text-[11px] rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 cursor-pointer flex items-center gap-1"
                >
                  <Disc className="w-3 h-3" /> TEST
                </button>
                <button
                  id="audio-mute-toggle"
                  onClick={toggleMute}
                  className={`px-2.5 py-1 text-[11px] rounded font-bold cursor-pointer ${
                    isMuted ? 'bg-red-950/80 text-red-300 border border-red-800' : 'bg-slate-800 text-amber-300'
                  }`}
                >
                  {isMuted ? 'UNMUTE' : 'MUTE'}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Master</span>
                <span className="text-amber-400 font-bold">{Math.round(masterVolume * 100)}%</span>
              </div>
              <input
                id="master-volume-slider"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={masterVolume}
                onChange={(e) => setMasterVolume(parseFloat(e.target.value))}
                disabled={isMuted}
                className="w-full h-1.5 bg-slate-800 rounded accent-amber-500 cursor-pointer disabled:opacity-40"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5"><Music className="w-3 h-3 text-sky-400" /> Music</span>
                <span className="text-sky-400 font-bold">{Math.round(musicVolume * 100)}%</span>
              </div>
              <input
                id="music-volume-slider"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={musicVolume}
                onChange={(e) => setMusicVolume(parseFloat(e.target.value))}
                disabled={isMuted}
                className="w-full h-1.5 bg-slate-800 rounded accent-sky-400 cursor-pointer disabled:opacity-40"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-slate-300">
                <span>SFX</span>
                <span className="text-emerald-400 font-bold">{Math.round(sfxVolume * 100)}%</span>
              </div>
              <input
                id="sfx-volume-slider"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={sfxVolume}
                onChange={(e) => {
                  setSfxVolume(parseFloat(e.target.value));
                  soundManager.playUI('click');
                }}
                disabled={isMuted}
                className="w-full h-1.5 bg-slate-800 rounded accent-emerald-500 cursor-pointer disabled:opacity-40"
              />
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="text-xs text-slate-300">Soundtrack Mode</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {[
                  { id: 'adaptive', label: 'Adaptive' },
                  { id: 'combat', label: 'Combat' },
                  { id: 'ambient', label: 'Ambient' },
                  { id: 'math_trig', label: 'Synth Wave' },
                  { id: 'off', label: 'Off' }
                ].map((item) => (
                  <button
                    key={item.id}
                    id={`music-mode-${item.id}`}
                    type="button"
                    onClick={() => {
                      setMusicTheme(item.id as MusicTheme);
                      soundManager.playUI('click');
                    }}
                    className={`py-1.5 px-2.5 rounded text-xs font-bold border cursor-pointer ${
                      musicTheme === item.id
                        ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                        : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Flight Controls */}
          <div className="p-4 rounded bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex justify-between text-xs font-bold">
              <span>STEERING SENSITIVITY</span>
              <span className="text-amber-400">{mouseSensitivity.toFixed(1)}x</span>
            </div>
            <input
              id="sensitivity-slider"
              type="range"
              min="0.4"
              max="2.5"
              step="0.1"
              value={mouseSensitivity}
              onChange={(e) => useGameStore.setState({ mouseSensitivity: parseFloat(e.target.value) })}
              className="w-full h-1.5 bg-slate-800 rounded accent-amber-500 cursor-pointer"
            />

            <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
              <span>Gimbal Aim Assist</span>
              <button
                type="button"
                onClick={() => useGameStore.setState({ autoAimEnabled: !autoAimEnabled })}
                className={`px-3 py-1 rounded font-bold cursor-pointer border ${
                  autoAimEnabled
                    ? 'bg-emerald-950/50 border-emerald-600/60 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {autoAimEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Controls Quick Reference */}
          <div className="p-4 rounded bg-slate-950/70 border border-slate-800 space-y-1.5 text-[11px] text-slate-300">
            <div className="font-bold text-slate-200 mb-1">KEYBINDINGS</div>
            <div className="flex justify-between"><span>Thrust / Brake / Strafe</span><strong className="text-white">W / S / A / D</strong></div>
            <div className="flex justify-between"><span>Roll / Ascend / Descend</span><strong className="text-white">Q / E / R / F</strong></div>
            <div className="flex justify-between"><span>Boost / 180° Flip</span><strong className="text-white">Shift / Z</strong></div>
            <div className="flex justify-between"><span>Fire / Secondary Salvo</span><strong className="text-sky-400">Space or LMB / RMB</strong></div>
            <div className="flex justify-between"><span>Weapons / Lock Target</span><strong className="text-amber-400">1–5, X / T</strong></div>
            <div className="flex justify-between"><span>Quests / Shipyard / Map</span><strong className="text-slate-300">J / H / M</strong></div>
          </div>

          <button
            id="resume-flight-button"
            onClick={closeModal}
            className="w-full py-3 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs tracking-wider cursor-pointer"
          >
            DONE
          </button>

          <div>
            {!confirmReset ? (
              <button
                id="reset-game-prompt"
                onClick={() => setConfirmReset(true)}
                className="w-full py-2 rounded border border-red-900/50 bg-red-950/20 hover:bg-red-950/40 text-red-400 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> RESET SAVE DATA
              </button>
            ) : (
              <div className="p-3 bg-red-950/60 border border-red-600/70 rounded flex items-center justify-between gap-3 text-xs">
                <span className="text-red-200 font-bold">Erase all unlocks & upgrades?</span>
                <div className="flex gap-2">
                  <button
                    id="confirm-reset-button"
                    onClick={() => {
                      resetGame();
                      closeModal();
                    }}
                    className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white font-bold rounded cursor-pointer"
                  >
                    CONFIRM
                  </button>
                  <button
                    id="cancel-reset-button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1 bg-slate-800 text-slate-300 rounded cursor-pointer"
                  >
                    CANCEL
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
