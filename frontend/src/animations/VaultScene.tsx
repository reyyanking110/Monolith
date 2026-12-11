import {
  Component,
  useEffect,
  useMemo,
  useRef,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import type { VaultVisualState } from '../hooks/useAuth';
import { useDeviceTier } from '../hooks/useDeviceTier';
import { useReducedMotion } from '../hooks/useReducedMotion';

export type AuthViewKey =
  | 'login'
  | 'register'
  | 'forgot'
  | 'reset'
  | 'verify'
  | 'success';

interface VaultSceneProps {
  visualState: VaultVisualState;
  activeView: AuthViewKey;
  compact?: boolean;
}

interface PointerTarget {
  x: number;
  y: number;
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Gracefully degrade to static vector fallback if WebGL context fails
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function StaticVaultFallback({ visualState }: { visualState: VaultVisualState }) {
  const accentStroke =
    visualState === 'success'
      ? '#c8b89a'
      : visualState === 'error'
        ? '#c97a7a'
        : '#9aa1ae';

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#07080a]">
      <div className="hairline-grid absolute inset-0 opacity-60" />
      <svg
        viewBox="0 0 320 320"
        className="relative h-56 w-56 opacity-85 sm:h-72 sm:w-72"
        fill="none"
      >
        <circle
          cx="160"
          cy="160"
          r="128"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.5"
        />
        <ellipse
          cx="160"
          cy="160"
          rx="104"
          ry="72"
          transform="rotate(-24 160 160)"
          stroke="rgba(212,216,225,0.28)"
          strokeWidth="1.5"
        />
        <ellipse
          cx="160"
          cy="160"
          rx="82"
          ry="52"
          transform="rotate(32 160 160)"
          stroke={accentStroke}
          strokeWidth="1.5"
        />
        <polygon
          points="160,114 198,142 184,196 136,196 122,142"
          fill="rgba(18,21,27,0.9)"
          stroke="rgba(255,255,255,0.24)"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
}

const VIEW_ORIENTATION: Record<AuthViewKey, [number, number]> = {
  login: [0.14, -0.22],
  register: [-0.12, 0.28],
  forgot: [0.22, 0.14],
  reset: [-0.18, -0.26],
  verify: [0.06, 0.34],
  success: [0, 0],
};

function GyroscopicVault({
  visualState,
  activeView,
  pointerRef,
  reducedMotion,
  ringSegments,
  particleCount,
}: {
  visualState: VaultVisualState;
  activeView: AuthViewKey;
  pointerRef: React.MutableRefObject<PointerTarget>;
  reducedMotion: boolean;
  ringSegments: number;
  particleCount: number;
}) {
  const rootGroupRef = useRef<THREE.Group>(null);
  const coreGroupRef = useRef<THREE.Group>(null);
  const innerRingRef = useRef<THREE.Group>(null);
  const middleRingRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const entranceProgress = useRef(0);
  const errorImpulse = useRef(0);
  const prevVisualState = useRef<VaultVisualState>(visualState);
  const { viewport } = useThree();

  // Trigger brief mechanical recoil on error transition
  useEffect(() => {
    if (visualState === 'error' && prevVisualState.current !== 'error') {
      errorImpulse.current = 1;
    }
    prevVisualState.current = visualState;
  }, [visualState]);

  const materials = useMemo(() => {
    const obsidianCore = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c0e13'),
      metalness: 0.88,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      reflectivity: 1.0,
      envMapIntensity: 1.45,
    });

    const champagneTitanium = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cbb796'),
      metalness: 0.94,
      roughness: 0.22,
      envMapIntensity: 1.35,
    });

    const brushedPlatinum = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#b6bcc8'),
      metalness: 0.92,
      roughness: 0.26,
      envMapIntensity: 1.25,
    });

    const darkAnodized = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#272c36'),
      metalness: 0.86,
      roughness: 0.34,
      envMapIntensity: 1.1,
    });

    const coreWire = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#cbb796'),
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });

    return {
      obsidianCore,
      champagneTitanium,
      brushedPlatinum,
      darkAnodized,
      coreWire,
    };
  }, []);

  useEffect(() => {
    return () => {
      materials.obsidianCore.dispose();
      materials.champagneTitanium.dispose();
      materials.brushedPlatinum.dispose();
      materials.darkAnodized.dispose();
      materials.coreWire.dispose();
    };
  }, [materials]);

  // Precompute radial horological tick indices for middle ring
  const middleTicks = useMemo(() => {
    const count = 12;
    return Array.from({ length: count }, (_, idx) => {
      const angle = (idx / count) * Math.PI * 2;
      const radius = 1.52;
      return {
        key: idx,
        position: [Math.cos(angle) * radius, Math.sin(angle) * radius, 0] as [
          number,
          number,
          number,
        ],
        rotation: [0, 0, angle] as [number, number, number],
      };
    });
  }, []);

  // Subtle floating dust particles in deep space
  const particleGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const r = 2.4 + Math.random() * 2.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi) * 0.65;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [particleCount]);

  useEffect(() => {
    return () => {
      particleGeometry.dispose();
    };
  }, [particleGeometry]);

  // Responsive scale based on canvas viewport width
  const responsiveScale = Math.min(1.06, Math.max(0.76, viewport.width / 5.4));

  useFrame((state, delta) => {
    const clampedDelta = Math.min(delta, 0.05);

    if (entranceProgress.current < 1) {
      entranceProgress.current = Math.min(
        1,
        entranceProgress.current + clampedDelta * 1.15,
      );
    }
    const easeOutExpo =
      entranceProgress.current >= 1
        ? 1
        : 1 - Math.pow(2, -10 * entranceProgress.current);

    const [viewRotX, viewRotY] = VIEW_ORIENTATION[activeView];
    const pointerStrength = reducedMotion ? 0.06 : 0.24;
    const targetX = viewRotX - pointerRef.current.y * pointerStrength;
    const targetY = viewRotY + pointerRef.current.x * pointerStrength;

    if (errorImpulse.current > 0.001) {
      errorImpulse.current = THREE.MathUtils.damp(
        errorImpulse.current,
        0,
        7,
        clampedDelta,
      );
    } else {
      errorImpulse.current = 0;
    }

    const recoilOffset =
      errorImpulse.current > 0
        ? Math.sin(state.clock.elapsedTime * 38) * 0.07 * errorImpulse.current
        : 0;

    if (rootGroupRef.current) {
      rootGroupRef.current.rotation.x = THREE.MathUtils.damp(
        rootGroupRef.current.rotation.x,
        targetX,
        4.5,
        clampedDelta,
      );
      rootGroupRef.current.rotation.y = THREE.MathUtils.damp(
        rootGroupRef.current.rotation.y,
        targetY + recoilOffset,
        4.5,
        clampedDelta,
      );

      const finalScale = responsiveScale * (0.86 + 0.14 * easeOutExpo);
      rootGroupRef.current.scale.setScalar(finalScale);

      if (!reducedMotion) {
        const floatY =
          visualState === 'success'
            ? 0.06 + Math.sin(state.clock.elapsedTime * 1.2) * 0.025
            : Math.sin(state.clock.elapsedTime * 0.9) * 0.04;
        rootGroupRef.current.position.y = THREE.MathUtils.damp(
          rootGroupRef.current.position.y,
          floatY,
          4,
          clampedDelta,
        );
      }
    }

    if (reducedMotion) {
      return;
    }

    const speedMultiplier =
      visualState === 'loading'
        ? 2.8
        : visualState === 'focus'
          ? 0.65
          : visualState === 'success'
            ? 0.35
            : 1.0;

    if (coreGroupRef.current) {
      coreGroupRef.current.rotation.y += clampedDelta * 0.32 * speedMultiplier;
      coreGroupRef.current.rotation.x += clampedDelta * 0.16 * speedMultiplier;
    }

    if (innerRingRef.current) {
      if (visualState === 'success') {
        innerRingRef.current.rotation.x = THREE.MathUtils.damp(
          innerRingRef.current.rotation.x,
          0.18,
          3.2,
          clampedDelta,
        );
        innerRingRef.current.rotation.y = THREE.MathUtils.damp(
          innerRingRef.current.rotation.y,
          0.1,
          3.2,
          clampedDelta,
        );
      } else {
        innerRingRef.current.rotation.x += clampedDelta * 0.44 * speedMultiplier;
        innerRingRef.current.rotation.z += clampedDelta * 0.22 * speedMultiplier;
      }
    }

    if (middleRingRef.current) {
      if (visualState === 'success') {
        middleRingRef.current.rotation.x = THREE.MathUtils.damp(
          middleRingRef.current.rotation.x,
          -0.14,
          3.2,
          clampedDelta,
        );
        middleRingRef.current.rotation.y = THREE.MathUtils.damp(
          middleRingRef.current.rotation.y,
          -0.08,
          3.2,
          clampedDelta,
        );
      } else {
        middleRingRef.current.rotation.y -= clampedDelta * 0.28 * speedMultiplier;
        middleRingRef.current.rotation.x += clampedDelta * 0.14 * speedMultiplier;
      }
    }

    if (outerRingRef.current) {
      if (visualState === 'success') {
        outerRingRef.current.rotation.x = THREE.MathUtils.damp(
          outerRingRef.current.rotation.x,
          0.08,
          3.2,
          clampedDelta,
        );
        outerRingRef.current.rotation.y = THREE.MathUtils.damp(
          outerRingRef.current.rotation.y,
          0,
          3.2,
          clampedDelta,
        );
      } else {
        outerRingRef.current.rotation.z -= clampedDelta * 0.15 * speedMultiplier;
        outerRingRef.current.rotation.y += clampedDelta * 0.12 * speedMultiplier;
      }
    }

    if (particlesRef.current) {
      particlesRef.current.rotation.y += clampedDelta * 0.028;
    }
  });

  return (
    <>
      <group ref={rootGroupRef}>
        {/* Central Obsidian Polyhedral Core */}
        <group ref={coreGroupRef}>
          <mesh castShadow receiveShadow material={materials.obsidianCore}>
            <icosahedronGeometry args={[0.68, 0]} />
          </mesh>
          <mesh material={materials.coreWire}>
            <icosahedronGeometry args={[0.71, 0]} />
          </mesh>
        </group>

        {/* Inner Champagne-Titanium Gimbal Ring */}
        <group ref={innerRingRef} rotation={[0.55, 0.35, 0]}>
          <mesh castShadow material={materials.champagneTitanium}>
            <torusGeometry args={[1.14, 0.022, 24, ringSegments]} />
          </mesh>
          {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((angle, i) => (
            <mesh
              key={i}
              position={[Math.cos(angle) * 1.14, Math.sin(angle) * 1.14, 0]}
              rotation={[0, 0, angle]}
              material={materials.brushedPlatinum}
            >
              <cylinderGeometry args={[0.032, 0.032, 0.09, 12]} />
            </mesh>
          ))}
        </group>

        {/* Middle Brushed-Platinum Horological Ring */}
        <group ref={middleRingRef} rotation={[-0.45, 0.72, 0.25]}>
          <mesh castShadow receiveShadow material={materials.brushedPlatinum}>
            <torusGeometry args={[1.52, 0.034, 28, ringSegments]} />
          </mesh>
          {middleTicks.map((tick) => (
            <mesh
              key={tick.key}
              position={tick.position}
              rotation={tick.rotation}
              material={materials.champagneTitanium}
            >
              <boxGeometry args={[0.06, 0.016, 0.075]} />
            </mesh>
          ))}
        </group>

        {/* Outer Anodized-Gunmetal Structural Frame */}
        <group ref={outerRingRef} rotation={[0.28, -0.35, 0.6]}>
          <mesh castShadow receiveShadow material={materials.darkAnodized}>
            <torusGeometry args={[1.92, 0.048, 32, ringSegments]} />
          </mesh>
          {/* Twin Counterweight Clamps */}
          {[0, Math.PI].map((angle, idx) => (
            <mesh
              key={idx}
              position={[Math.cos(angle) * 1.92, Math.sin(angle) * 1.92, 0]}
              rotation={[0, 0, angle]}
              material={materials.champagneTitanium}
            >
              <boxGeometry args={[0.14, 0.09, 0.14]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Subtle Spatial Micro-Motes */}
      <points ref={particlesRef} geometry={particleGeometry}>
        <pointsMaterial
          color="#a8b0be"
          size={0.018}
          sizeAttenuation
          transparent
          opacity={0.32}
          depthWrite={false}
        />
      </points>
    </>
  );
}

export function VaultScene({
  visualState,
  activeView,
  compact = false,
}: VaultSceneProps) {
  const reducedMotion = useReducedMotion();
  const deviceTier = useDeviceTier();
  const pointerRef = useRef<PointerTarget>({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerRef.current = { x: nx, y: ny };
  };

  const handlePointerLeave = () => {
    pointerRef.current = { x: 0, y: 0 };
  };

  if (!deviceTier.webglSupported) {
    return <StaticVaultFallback visualState={visualState} />;
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative h-full w-full select-none"
      aria-hidden="true"
    >
      <WebGLErrorBoundary fallback={<StaticVaultFallback visualState={visualState} />}>
        <Canvas
          shadows={!deviceTier.isLowEnd}
          dpr={[1, deviceTier.maxDpr]}
          camera={{
            position: [0, 0.15, compact ? 5.6 : 5.1],
            fov: compact ? 42 : 38,
            near: 0.1,
            far: 40,
          }}
          gl={{
            antialias: !deviceTier.isLowEnd,
            powerPreference: 'high-performance',
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
        >
          <color attach="background" args={['#07080a']} />
          <fog attach="fog" args={['#07080a', 7.5, 16]} />

          {/* Studio Lighting Rig */}
          <ambientLight intensity={0.22} color="#cdd4e0" />
          <directionalLight
            position={[4.5, 6, 4.5]}
            intensity={2.2}
            color="#f5f7fa"
            castShadow={!deviceTier.isLowEnd}
            shadow-mapSize-width={512}
            shadow-mapSize-height={512}
          />
          <pointLight
            position={[-4, -2.5, 3]}
            intensity={1.1}
            color="#c8b89a"
            distance={14}
          />
          <pointLight
            position={[3.5, -3, -3.5]}
            intensity={0.9}
            color="#7d90ad"
            distance={14}
          />

          {/* Procedural Studio Reflections (zero external network fetches) */}
          <Environment resolution={256}>
            <group rotation={[-Math.PI / 3, 0, 0.25]}>
              <Lightformer
                form="rect"
                intensity={2.6}
                color="#f4f6fa"
                position={[0, 4, 2]}
                scale={[8, 2.2, 1]}
              />
              <Lightformer
                form="rect"
                intensity={1.5}
                color="#c8b89a"
                position={[-5, 1, 1]}
                rotation={[0, Math.PI / 2, 0]}
                scale={[6, 2, 1]}
              />
              <Lightformer
                form="rect"
                intensity={1.3}
                color="#8ea0b8"
                position={[5, -1, 0]}
                rotation={[0, -Math.PI / 2, 0]}
                scale={[6, 2, 1]}
              />
              <Lightformer
                form="ring"
                intensity={0.9}
                color="#d8dde6"
                position={[0, -4, -2]}
                rotation={[Math.PI / 2, 0, 0]}
                scale={[5, 5, 1]}
              />
            </group>
          </Environment>

          <GyroscopicVault
            visualState={visualState}
            activeView={activeView}
            pointerRef={pointerRef}
            reducedMotion={reducedMotion}
            ringSegments={deviceTier.ringSegments}
            particleCount={deviceTier.particleCount}
          />

          {!deviceTier.isLowEnd && (
            <ContactShadows
              position={[0, -2.35, 0]}
              opacity={0.42}
              scale={9}
              blur={2.6}
              far={4.5}
              resolution={256}
              color="#000000"
            />
          )}
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
