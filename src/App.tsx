import { useState, useEffect, useRef, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { useGameStore } from './stores/useGameStore';
import { GameScene } from './components/scene/GameScene';
import { HUD } from './components/ui/HUD';
import { TouchControls } from './components/ui/TouchControls';
import { HangarBayModal } from './components/ui/HangarBayModal';
import { SectorMapModal } from './components/ui/SectorMapModal';
import { SettingsModal } from './components/ui/SettingsModal';
import { PauseModal } from './components/ui/PauseModal';
import { GameOverModal } from './components/ui/GameOverModal';
import { QuestsModal } from './components/ui/QuestsModal';
import { LeaderboardModal } from './components/ui/LeaderboardModal';
import { HomePage } from './components/ui/HomePage';
import { RotateOrientationPrompt } from './components/ui/RotateOrientationPrompt';

export function App() {
  const activeModal = useGameStore((s) => s.activeModal);
  const setControls = useGameStore((s) => s.setControls);
  const resetControls = useGameStore((s) => s.resetControls);
  const initAudio = useGameStore((s) => s.initAudio);
  const loadGame = useGameStore((s) => s.loadGame);

  const [hasEngaged, setHasEngaged] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkDevice = () => {
      const isTouch =
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.innerWidth < 1024;
      setIsTouchDevice(isTouch);
    };

    checkDevice();
    window.addEventListener('resize', checkDevice);
    window.addEventListener('orientationchange', checkDevice);

    loadGame();

    const handleUserInteraction = () => {
      initAudio();
    };

    window.addEventListener('pointerdown', handleUserInteraction, { passive: true });
    window.addEventListener('keydown', handleUserInteraction, { passive: true });
    window.addEventListener('touchstart', handleUserInteraction, { passive: true });

    return () => {
      window.removeEventListener('resize', checkDevice);
      window.removeEventListener('orientationchange', checkDevice);
      window.removeEventListener('pointerdown', handleUserInteraction);
      window.removeEventListener('keydown', handleUserInteraction);
      window.removeEventListener('touchstart', handleUserInteraction);
    };
  }, [loadGame, initAudio]);

  const handleLaunchFlight = useCallback(() => {
    initAudio();
    setHasEngaged(true);
    useGameStore.getState().startGame();

    if (!isTouchDevice && canvasContainerRef.current) {
      try {
        canvasContainerRef.current.requestPointerLock?.();
      } catch {
        // pointer lock optional
      }
    }
  }, [initAudio, isTouchDevice]);

  // Unified Keyboard Input & Hotkeys (zero duplicate listeners or conflicting keys)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      const state = useGameStore.getState();
      const curModal = state.activeModal;

      // Global Modal Toggles
      if (e.code === 'Escape') {
        e.preventDefault();
        if (curModal !== 'none' && curModal !== 'gameOver') {
          state.closeModal();
        } else if (hasEngaged && curModal === 'none' && !state.isPlayerDestroyed) {
          state.openModal('pause');
        }
        return;
      }

      if (e.code === 'KeyP' && hasEngaged && !state.isPlayerDestroyed) {
        if (curModal === 'none') {
          e.preventDefault();
          state.openModal('pause');
          return;
        } else if (curModal === 'pause') {
          e.preventDefault();
          state.closeModal();
          return;
        }
      }

      if (e.code === 'KeyL') {
        e.preventDefault();
        if (curModal === 'leaderboard') {
          state.closeModal();
        } else if (curModal !== 'gameOver') {
          state.openModal('leaderboard');
        }
        return;
      }

      if (e.code === 'KeyJ') {
        e.preventDefault();
        if (curModal === 'quests') {
          state.closeModal();
        } else if (curModal === 'none' || curModal === 'pause') {
          state.openModal('quests');
        }
        return;
      }

      if (e.code === 'KeyH') {
        e.preventDefault();
        if (curModal === 'hangar') {
          state.closeModal();
        } else if (curModal === 'none' || curModal === 'pause') {
          state.openModal('hangar');
        }
        return;
      }

      if (e.code === 'KeyM' || e.code === 'Tab') {
        e.preventDefault();
        if (curModal === 'sectorMap') {
          state.closeModal();
        } else if (curModal === 'none' || curModal === 'pause') {
          state.openModal('sectorMap');
        }
        return;
      }

      // Flight Controls (active only during unpaused flight)
      if (!hasEngaged || curModal !== 'none') return;

      initAudio();

      if (e.code === 'KeyW' || e.code === 'ArrowUp') setControls({ forward: true });
      if (e.code === 'KeyS' || e.code === 'ArrowDown') setControls({ backward: false, brake: true });
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') setControls({ strafeLeft: true });
      if (e.code === 'KeyD' || e.code === 'ArrowRight') setControls({ strafeRight: true });

      if (e.code === 'KeyR') setControls({ ascend: true });
      if (e.code === 'KeyF') setControls({ descend: true });
      if (e.code === 'KeyQ') setControls({ rollLeft: true });
      if (e.code === 'KeyE') setControls({ rollRight: true });
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') setControls({ boost: true });

      if (e.code === 'Space') {
        e.preventDefault();
        setControls({ firePrimary: true });
      }

      if (e.code === 'Digit1') state.switchWeapon('pulse_cannon');
      if (e.code === 'Digit2') state.switchWeapon('bullet');
      if (e.code === 'Digit3') state.switchWeapon('laser');
      if (e.code === 'Digit4') state.switchWeapon('missile');
      if (e.code === 'Digit5') state.switchWeapon('mini_missile');
      if (e.code === 'KeyX' || e.code === 'KeyC') state.cycleWeapon();
      if (e.code === 'KeyT') state.cycleTarget();
      if (e.code === 'KeyZ') state.quickTurn180();
      if (e.code === 'KeyV') state.toggleCameraMode();
      if (e.code === 'KeyB') state.dockAtStation();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') setControls({ forward: false });
      if (e.code === 'KeyS' || e.code === 'ArrowDown') setControls({ backward: false, brake: false });
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') setControls({ strafeLeft: false });
      if (e.code === 'KeyD' || e.code === 'ArrowRight') setControls({ strafeRight: false });
      if (e.code === 'KeyR') setControls({ ascend: false });
      if (e.code === 'KeyF') setControls({ descend: false });
      if (e.code === 'KeyQ') setControls({ rollLeft: false });
      if (e.code === 'KeyE') setControls({ rollRight: false });
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') setControls({ boost: false });
      if (e.code === 'Space') setControls({ firePrimary: false });
    };

    const handleBlur = () => {
      resetControls();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [hasEngaged, initAudio, setControls, resetControls]);

  // Desktop Mouse Steering & Firing
  useEffect(() => {
    if (!hasEngaged) return;

    let mouseTimeout: number;
    let isDragging = false;
    let lastX = 0;
    let lastY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      if (useGameStore.getState().activeModal !== 'none') return;

      const isLocked = document.pointerLockElement === canvasContainerRef.current;
      const isMouseDown = (e.buttons & 1) !== 0 || isDragging;

      let dx = 0;
      let dy = 0;

      if (isLocked) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (isMouseDown) {
        if (lastX !== 0 || lastY !== 0) {
          dx = e.clientX - lastX;
          dy = e.clientY - lastY;
        }
        lastX = e.clientX;
        lastY = e.clientY;
      } else {
        lastX = e.clientX;
        lastY = e.clientY;
        return;
      }

      if (dx !== 0 || dy !== 0) {
        // Guard against pointer-lock browser spike artifacts
        if (Math.abs(dx) > 90) dx = Math.sign(dx) * 90;
        if (Math.abs(dy) > 90) dy = Math.sign(dy) * 90;

        setControls({ mouseX: dx, mouseY: dy });

        clearTimeout(mouseTimeout);
        mouseTimeout = window.setTimeout(() => {
          setControls({ mouseX: 0, mouseY: 0 });
        }, 36);
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'BUTTON' ||
        target.closest('button') ||
        target.tagName === 'INPUT' ||
        target.closest('input')
      ) {
        return;
      }

      initAudio();

      if (useGameStore.getState().activeModal !== 'none') return;

      if (!isTouchDevice && canvasContainerRef.current && document.pointerLockElement !== canvasContainerRef.current) {
        try {
          canvasContainerRef.current.requestPointerLock?.();
        } catch {
          // pointer lock optional
        }
      }

      if (e.button === 0) {
        isDragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        setControls({ firePrimary: true });
      } else if (e.button === 2) {
        e.preventDefault();
        setControls({ fireSecondary: true });
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        isDragging = false;
        lastX = 0;
        lastY = 0;
        setControls({ firePrimary: false, mouseX: 0, mouseY: 0 });
      } else if (e.button === 2) {
        setControls({ fireSecondary: false });
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handlePointerLockChange = () => {
      lastX = 0;
      lastY = 0;
      setControls({ mouseX: 0, mouseY: 0 });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('pointerlockchange', handlePointerLockChange);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      clearTimeout(mouseTimeout);
    };
  }, [hasEngaged, initAudio, isTouchDevice, setControls]);

  // Release pointer lock and clear controls whenever any modal opens
  useEffect(() => {
    if (activeModal !== 'none') {
      resetControls();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }, [activeModal, resetControls]);

  const handleExitToMenu = useCallback(() => {
    useGameStore.getState().exitToMenu();
    setHasEngaged(false);
  }, []);

  return (
    <div
      ref={canvasContainerRef}
      id="delta-orbit-container"
      className="relative w-screen h-[100dvh] overflow-hidden bg-[#06090f] select-none touch-none"
    >
      {/* Live 3D WebGL Space Canvas (visible behind main menu as orbital showcase and active during flight) */}
      <div className="absolute inset-0 z-0">
        <Canvas
          dpr={isTouchDevice ? [1, 1.25] : [1, 1.75]}
          camera={{ position: [0, 4, 15], fov: 60, near: 0.1, far: 9000 }}
          gl={{
            antialias: !isTouchDevice,
            powerPreference: 'high-performance',
            precision: isTouchDevice ? 'mediump' : 'highp'
          }}
        >
          <GameScene />
        </Canvas>
      </div>

      {/* Home Page */}
      {!hasEngaged && (
        <div className="absolute inset-0 z-10">
          <HomePage onPlay={handleLaunchFlight} />
        </div>
      )}

      {/* Flight HUD & Touch Controls */}
      {hasEngaged && (
        <div className="relative z-20 pointer-events-none w-full h-full">
          <HUD />
          {isTouchDevice && <TouchControls />}
        </div>
      )}

      {/* Mobile Portrait Orientation Prompt */}
      <RotateOrientationPrompt />

      {/* Modals */}
      {activeModal === 'sectorMap' && <SectorMapModal />}
      {activeModal === 'hangar' && <HangarBayModal />}
      {activeModal === 'settings' && <SettingsModal />}
      {activeModal === 'quests' && <QuestsModal />}
      {activeModal === 'leaderboard' && <LeaderboardModal />}
      {activeModal === 'pause' && <PauseModal onExitToMenu={handleExitToMenu} />}
      {activeModal === 'gameOver' && <GameOverModal onExitGame={handleExitToMenu} />}
    </div>
  );
}

export default App;
