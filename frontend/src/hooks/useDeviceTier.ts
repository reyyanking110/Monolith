import { useMemo } from 'react';

export interface DeviceTier {
  webglSupported: boolean;
  isLowEnd: boolean;
  maxDpr: number;
  particleCount: number;
  ringSegments: number;
}

function checkWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

export function useDeviceTier(): DeviceTier {
  return useMemo(() => {
    const webglSupported = checkWebGLSupport();
    const cores =
      typeof navigator !== 'undefined' && navigator.hardwareConcurrency
        ? navigator.hardwareConcurrency
        : 4;
    const dpr =
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const isLowEnd = cores <= 2;

    return {
      webglSupported,
      isLowEnd,
      maxDpr: isLowEnd ? 1 : Math.min(dpr, 1.75),
      particleCount: isLowEnd ? 28 : 72,
      ringSegments: isLowEnd ? 64 : 128,
    };
  }, []);
}
