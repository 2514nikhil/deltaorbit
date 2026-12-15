// Lightweight zero-allocation bridge for 3D-to-2D HUD target & lead PIP projection
export interface TargetProjectionData {
  active: boolean;
  isHostile: boolean;
  onScreen: boolean;
  screenX: number; // 0..100 viewport %
  screenY: number; // 0..100 viewport %
  leadOnScreen: boolean;
  leadX: number;   // 0..100 viewport %
  leadY: number;   // 0..100 viewport %
  offscreenAngleDeg: number; // degrees clockwise from top (0 = up)
  distance: number;
  name: string;
}

export const hudProjectionState: TargetProjectionData = {
  active: false,
  isHostile: false,
  onScreen: false,
  screenX: 50,
  screenY: 50,
  leadOnScreen: false,
  leadX: 50,
  leadY: 50,
  offscreenAngleDeg: 0,
  distance: 0,
  name: ''
};
