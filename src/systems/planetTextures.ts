import * as THREE from 'three';

// Cache loaded textures to avoid redundant network/memory allocations
const textureCache = new Map<string, THREE.Texture>();
const textureLoader = new THREE.TextureLoader();

// Helper to safely load a texture with high-quality filtering and fallback
export function getPlanetTexture(path: string): THREE.Texture {
  if (textureCache.has(path)) {
    return textureCache.get(path)!;
  }

  const texture = textureLoader.load(
    path,
    (loadedTex) => {
      loadedTex.wrapS = THREE.RepeatWrapping;
      loadedTex.wrapT = THREE.ClampToEdgeWrapping;
      loadedTex.generateMipmaps = true;
      loadedTex.minFilter = THREE.LinearMipmapLinearFilter;
      loadedTex.magFilter = THREE.LinearFilter;
      loadedTex.colorSpace = THREE.SRGBColorSpace;
      loadedTex.needsUpdate = true;
    },
    undefined,
    (err) => {
      console.warn(`[TextureLoader] Failed to load ${path}, fallback active`, err);
    }
  );

  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  textureCache.set(path, texture);
  return texture;
}

// Pre-define asset paths for all celestial bodies
export const PLANET_ASSETS = {
  earth: {
    map: '/textures/planets/earthmap1k.jpg',
    bump: '/textures/planets/earthbump1k.jpg',
    specular: '/textures/planets/earthspec1k.jpg',
    clouds: '/textures/planets/earthcloudmaptrans.jpg'
  },
  jupiter: {
    map: '/textures/planets/jupitermap.jpg'
  },
  saturn: {
    map: '/textures/planets/saturnmap.jpg',
    ring: '/textures/planets/saturnringcolor.jpg'
  },
  mars: {
    map: '/textures/planets/marsmap1k.jpg',
    bump: '/textures/planets/marsbump1k.jpg'
  },
  venus: {
    map: '/textures/planets/venusmap.jpg'
  },
  neptune: {
    map: '/textures/planets/neptunemap.jpg'
  },
  moon: {
    map: '/textures/planets/moonmap1k.jpg'
  },
  sun: {
    map: '/textures/planets/sunmap.jpg'
  },
  starfield: {
    map: '/textures/planets/galaxy_starfield.png'
  }
};
