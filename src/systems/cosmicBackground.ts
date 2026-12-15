import * as THREE from 'three';

let cachedTexture: THREE.CanvasTexture | null = null;

export function getCosmicBackgroundTexture(): THREE.CanvasTexture {
  if (cachedTexture) return cachedTexture;

  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return new THREE.CanvasTexture(canvas);
  }

  // 1. Deep Space Cosmic Base Gradient (Crisp, dark interstellar obsidian canvas)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#000105');
  bgGrad.addColorStop(0.3, '#02040e');
  bgGrad.addColorStop(0.5, '#010208');
  bgGrad.addColorStop(0.7, '#02040e');
  bgGrad.addColorStop(1, '#000105');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Softened Deep Velvet Purple and Magenta Cosmic Nebula Gas Clouds
  // Nebula Cloud 1: Magenta-Purple Veil
  const neb1 = ctx.createRadialGradient(width * 0.28, height * 0.45, 20, width * 0.28, height * 0.45, 380);
  neb1.addColorStop(0, 'rgba(168, 85, 247, 0.15)'); // softened purple
  neb1.addColorStop(0.35, 'rgba(126, 34, 206, 0.09)');
  neb1.addColorStop(0.7, 'rgba(59, 7, 100, 0.03)');
  neb1.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = neb1;
  ctx.fillRect(0, 0, width, height);

  // Nebula Cloud 2: Electric Violet & Cyan Aurora Belt
  const neb2 = ctx.createRadialGradient(width * 0.72, height * 0.55, 30, width * 0.72, height * 0.55, 400);
  neb2.addColorStop(0, 'rgba(147, 51, 234, 0.13)');
  neb2.addColorStop(0.3, 'rgba(107, 33, 168, 0.08)');
  neb2.addColorStop(0.65, 'rgba(14, 165, 233, 0.04)');
  neb2.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, width, height);

  // Nebula Cloud 3: Warm Nova Dust Ribbon
  const neb3 = ctx.createRadialGradient(width * 0.48, height * 0.28, 10, width * 0.48, height * 0.28, 300);
  neb3.addColorStop(0, 'rgba(225, 29, 72, 0.11)');
  neb3.addColorStop(0.4, 'rgba(192, 38, 211, 0.06)');
  neb3.addColorStop(0.8, 'rgba(76, 29, 149, 0.02)');
  neb3.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = neb3;
  ctx.fillRect(0, 0, width, height);

  // 3. Majestic Spiral Galaxy with Glowing Nucleus and Spiral Arms
  const gx = width * 0.65;
  const gy = height * 0.4;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(-0.35);

  // Galaxy Core Glow
  const galCore = ctx.createRadialGradient(0, 0, 5, 0, 0, 160);
  galCore.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  galCore.addColorStop(0.15, 'rgba(254, 240, 138, 0.85)'); // golden center
  galCore.addColorStop(0.4, 'rgba(192, 132, 252, 0.55)'); // violet
  galCore.addColorStop(0.7, 'rgba(56, 189, 248, 0.25)'); // cyan
  galCore.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = galCore;
  ctx.beginPath();
  ctx.arc(0, 0, 240, 0, Math.PI * 2);
  ctx.fill();

  // Draw 2 sweeping spiral galaxy arms with stellar dust
  for (let arm = 0; arm < 2; arm++) {
    const baseAngle = arm * Math.PI;
    for (let i = 0; i < 600; i++) {
      const dist = (i / 600) * 340;
      const angle = baseAngle + (i / 600) * 3.8;
      const scatter = (Math.random() - 0.5) * (30 + dist * 0.22);
      const px = Math.cos(angle) * dist + Math.sin(angle) * scatter;
      const py = (Math.sin(angle) * dist * 0.45) + Math.cos(angle) * scatter * 0.35;
      const starRadius = 0.6 + Math.random() * 1.6;

      ctx.fillStyle = i < 150 ? 'rgba(255, 255, 230, 0.85)' : i < 380 ? 'rgba(192, 132, 252, 0.7)' : 'rgba(56, 189, 248, 0.6)';
      ctx.beginPath();
      ctx.arc(px, py, starRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 4. Brilliant Solar System Sun in Background (Crisp and Radiant)
  const sunX = width * 0.18;
  const sunY = height * 0.32;

  // Outer Solar Corona (Refined celestial star)
  const sunCorona = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 180);
  sunCorona.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  sunCorona.addColorStop(0.12, 'rgba(254, 240, 138, 0.7)');
  sunCorona.addColorStop(0.35, 'rgba(245, 158, 11, 0.25)');
  sunCorona.addColorStop(0.7, 'rgba(239, 68, 68, 0.05)');
  sunCorona.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sunCorona;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 180, 0, Math.PI * 2);
  ctx.fill();

  // Sun Core Disc
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 20, 0, Math.PI * 2);
  ctx.fill();

  // 5. Rich, Crisp Starfield across the entire panoramic canvas
  const starColors = [
    'rgba(255, 255, 255, 0.95)',
    'rgba(254, 240, 138, 0.9)',
    'rgba(125, 211, 252, 0.9)',
    'rgba(244, 114, 182, 0.85)',
    'rgba(192, 132, 252, 0.85)'
  ];

  for (let s = 0; s < 1800; s++) {
    const sx = Math.random() * width;
    const sy = Math.random() * height;
    const size = Math.random() < 0.92 ? 0.6 + Math.random() * 0.8 : 1.4 + Math.random() * 1.5;
    const color = starColors[Math.floor(Math.random() * starColors.length)];

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(sx, sy, size, 0, Math.PI * 2);
    ctx.fill();

    // Occasional bright star flare
    if (size > 2.2) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(sx - 8, sy);
      ctx.lineTo(sx + 8, sy);
      ctx.moveTo(sx, sy - 8);
      ctx.lineTo(sx, sy + 8);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  cachedTexture = texture;
  return texture;
}
