/**
 * Cross-browser Fullscreen & Orientation Lock utilities
 */

interface DocumentWithFullscreen extends Document {
  webkitFullscreenElement?: Element;
  mozFullScreenElement?: Element;
  msFullscreenElement?: Element;
  webkitExitFullscreen?: () => Promise<void>;
  mozCancelFullScreen?: () => Promise<void>;
  msExitFullscreen?: () => Promise<void>;
}

interface HTMLElementWithFullscreen extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void>;
  mozRequestFullScreen?: () => Promise<void>;
  msRequestFullscreen?: () => Promise<void>;
}

export function isFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as DocumentWithFullscreen;
  return Boolean(
    doc.fullscreenElement ||
    doc.webkitFullscreenElement ||
    doc.mozFullScreenElement ||
    doc.msFullscreenElement
  );
}

export async function requestLandscapeOrientation(): Promise<void> {
  try {
    const orientation = screen.orientation as unknown as {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // Many mobile browsers (or desktop) silently reject lock if not supported or not in fullscreen.
    // The visual prompt serves as the primary guidance.
  }
}

export async function toggleFullscreen(targetElement?: HTMLElement): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const doc = document as DocumentWithFullscreen;
  const el = (targetElement || document.documentElement) as HTMLElementWithFullscreen;

  try {
    if (!isFullscreen()) {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      } else if (el.mozRequestFullScreen) {
        await el.mozRequestFullScreen();
      } else if (el.msRequestFullscreen) {
        await el.msRequestFullscreen();
      }
      // Attempt landscape lock when entering fullscreen
      await requestLandscapeOrientation();
      return true;
    } else {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen();
      } else if (doc.mozCancelFullScreen) {
        await doc.mozCancelFullScreen();
      } else if (doc.msExitFullscreen) {
        await doc.msExitFullscreen();
      }
      return false;
    }
  } catch (err) {
    console.warn('Fullscreen toggle request was prevented or not supported:', err);
    return isFullscreen();
  }
}
