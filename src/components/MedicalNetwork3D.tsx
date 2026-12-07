"use client";

import React, { useMemo, useRef, useState, useCallback, useEffect, Suspense } from "react";
import * as THREE from "three";
import { Canvas, useFrame, ThreeEvent } from "@react-three/fiber";
import { OrbitControls, Environment, Lightformer, Float, Html } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

interface MedicalNetwork3DProps {
  isDark?: boolean;
}

interface NodeConfig {
  id: string;
  label: string;
  position: [number, number, number];
  radius: number;
  ringRotation: [number, number, number];
  iconRotation?: [number, number, number];
}

// Distributed intentionally across X, Y, and Z axes (-1.65 to +1.65 in Z)
// so every branch occupies genuine 3D space and orbits with full depth.
const NODES: Record<string, NodeConfig> = {
  center: {
    id: "center",
    label: "Core Healthcare Hub",
    position: [0, 0, 0],
    radius: 0.88,
    ringRotation: [0.18, -0.22, 0],
    iconRotation: [0, 0.12, 0],
  },
  flask: {
    id: "flask",
    label: "Diagnostics & Lab",
    position: [-1.18, 0.98, 0.96],
    radius: 0.52,
    ringRotation: [-0.35, 0.45, 0.2],
    iconRotation: [0.08, 0.3, 0],
  },
  atom: {
    id: "atom",
    label: "Medical Research",
    position: [1.02, 1.18, -1.04],
    radius: 0.52,
    ringRotation: [0.4, -0.35, -0.25],
    iconRotation: [0.2, -0.3, 0],
  },
  bandage: {
    id: "bandage",
    label: "Urgent & First Aid",
    position: [1.58, 0.16, 0.88],
    radius: 0.52,
    ringRotation: [0.25, -0.5, 0.15],
    iconRotation: [0.1, -0.35, 0.28],
  },
  thermometer: {
    id: "thermometer",
    label: "Vitals Monitoring",
    position: [1.15, -1.12, -0.92],
    radius: 0.52,
    ringRotation: [-0.3, -0.4, 0.3],
    iconRotation: [-0.1, -0.25, -Math.PI / 4],
  },
  pills: {
    id: "pills",
    label: "Pharmacy & Rx",
    position: [-1.45, -0.78, -0.76],
    radius: 0.62,
    ringRotation: [-0.25, 0.42, -0.18],
    iconRotation: [0.1, 0.28, 0],
  },
  // Secondary & Z-axis satellite branches
  satTopLeft: {
    id: "satTopLeft",
    label: "Pathology Network",
    position: [-1.92, 1.72, 1.54],
    radius: 0.34,
    ringRotation: [0.55, 0.4, 0.2],
  },
  satTopRight: {
    id: "satTopRight",
    label: "Care Sync",
    position: [2.16, 0.92, 0.22],
    radius: 0.28,
    ringRotation: [-0.4, 0.6, 0.1],
  },
  satBottom: {
    id: "satBottom",
    label: "Patient Wellness",
    position: [-0.88, -1.68, -1.42],
    radius: 0.38,
    ringRotation: [0.45, -0.3, 0.4],
  },
  satFrontZ: {
    id: "satFrontZ",
    label: "Live Triage Node",
    position: [0.22, -0.48, 1.62],
    radius: 0.34,
    ringRotation: [0.75, 0.25, -0.2],
  },
  satBackZ: {
    id: "satBackZ",
    label: "Cloud EHR Sync",
    position: [-0.32, 0.46, -1.62],
    radius: 0.34,
    ringRotation: [-0.7, -0.35, 0.25],
  },
  satBackRight: {
    id: "satBackRight",
    label: "Genomics & Data",
    position: [1.66, -1.68, -1.58],
    radius: 0.28,
    ringRotation: [0.5, 0.5, -0.3],
  },
};

const BONDS: Array<[keyof typeof NODES, keyof typeof NODES]> = [
  ["center", "flask"],
  ["flask", "satTopLeft"],
  ["center", "atom"],
  ["center", "bandage"],
  ["bandage", "satTopRight"],
  ["center", "thermometer"],
  ["thermometer", "satBackRight"],
  ["center", "pills"],
  ["pills", "satBottom"],
  ["center", "satFrontZ"],
  ["center", "satBackZ"],
];

function createRoundedCrossGeometry() {
  const armLen = 0.54;
  const armHalfW = 0.16;
  const r = 0.04;
  const s = new THREE.Shape();

  s.moveTo(-armHalfW + r, armLen);
  s.lineTo(armHalfW - r, armLen);
  s.quadraticCurveTo(armHalfW, armLen, armHalfW, armLen - r);
  s.lineTo(armHalfW, armHalfW);
  s.lineTo(armLen - r, armHalfW);
  s.quadraticCurveTo(armLen, armHalfW, armLen, armHalfW - r);
  s.lineTo(armLen, -armHalfW + r);
  s.quadraticCurveTo(armLen, -armHalfW, armLen - r, -armHalfW);
  s.lineTo(armHalfW, -armHalfW);
  s.lineTo(armHalfW, -armLen + r);
  s.quadraticCurveTo(armHalfW, -armLen, armHalfW - r, -armLen);
  s.lineTo(-armHalfW + r, -armLen);
  s.quadraticCurveTo(-armHalfW, -armLen, -armHalfW, -armLen + r);
  s.lineTo(-armHalfW, -armHalfW);
  s.lineTo(-armLen + r, -armHalfW);
  s.quadraticCurveTo(-armLen, -armHalfW, -armLen, -armHalfW + r);
  s.lineTo(-armLen, armHalfW - r);
  s.quadraticCurveTo(-armLen, armHalfW, -armLen + r, armHalfW);
  s.lineTo(-armHalfW, armHalfW);
  s.lineTo(-armHalfW, armLen - r);
  s.quadraticCurveTo(-armHalfW, armLen, -armHalfW + r, armLen);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.035,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

function createLathedFlaskGeometries() {
  // Full 360-degree 3D Erlenmeyer flask glass vessel profile
  const glassPoints = [
    new THREE.Vector2(0.0, -0.25),
    new THREE.Vector2(0.2, -0.25),
    new THREE.Vector2(0.25, -0.22),
    new THREE.Vector2(0.25, -0.16),
    new THREE.Vector2(0.085, 0.1),
    new THREE.Vector2(0.085, 0.27),
    new THREE.Vector2(0.115, 0.295),
    new THREE.Vector2(0.115, 0.32),
    new THREE.Vector2(0.072, 0.32),
    new THREE.Vector2(0.072, 0.105),
    new THREE.Vector2(0.225, -0.16),
    new THREE.Vector2(0.22, -0.22),
    new THREE.Vector2(0.0, -0.22),
  ];
  const glassGeo = new THREE.LatheGeometry(glassPoints, 36);

  // Solid 3D internal liquid cone filling lower half of flask
  const liquidPoints = [
    new THREE.Vector2(0.0, -0.215),
    new THREE.Vector2(0.205, -0.215),
    new THREE.Vector2(0.218, -0.175),
    new THREE.Vector2(0.165, -0.055),
    new THREE.Vector2(0.0, -0.055),
  ];
  const liquidGeo = new THREE.LatheGeometry(liquidPoints, 32);

  return { glassGeo, liquidGeo };
}

function createRoundedRectGeometry(w: number, h: number, r: number, depth: number) {
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, hh);
  s.lineTo(hw - r, hh);
  s.quadraticCurveTo(hw, hh, hw, hh - r);
  s.lineTo(hw, -hh + r);
  s.quadraticCurveTo(hw, -hh, hw - r, -hh);
  s.lineTo(-hw + r, -hh);
  s.quadraticCurveTo(-hw, -hh, -hw, -hh + r);
  s.lineTo(-hw, hh - r);
  s.quadraticCurveTo(-hw, hh, -hw + r, hh);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 3,
    curveSegments: 14,
  });
  geo.center();
  return geo;
}

interface NodeOrbShellProps {
  config: NodeConfig;
  isHovered: boolean;
  onEnter: (id: string) => void;
  onLeave: (id: string) => void;
  isDark: boolean;
  children: React.ReactNode;
}

function getNodePalette(isHovered: boolean, isDark: boolean) {
  if (isHovered) {
    return {
      primary: "#0EA5E9",
      secondary: "#38BDF8",
      emissive: "#0284C7",
      emissiveIntensity: 0.35,
      orbTint: "#38BDF8",
      orbOpacity: isDark ? 0.34 : 0.28,
      detail: "#E0F2FE",
    };
  }
  return {
    primary: isDark ? "#94A3B8" : "#64748B",
    secondary: isDark ? "#CBD5E1" : "#94A3B8",
    emissive: "#000000",
    emissiveIntensity: 0,
    orbTint: isDark ? "#94A3B8" : "#CBD5E1",
    orbOpacity: isDark ? 0.16 : 0.22,
    detail: isDark ? "#F1F5F9" : "#F8FAFC",
  };
}

function NodeOrbShell({ config, isHovered, onEnter, onLeave, isDark, children }: NodeOrbShellProps) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const palette = getNodePalette(isHovered, isDark);

  const phase = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < config.id.length; i++) hash += config.id.charCodeAt(i) * (i + 1);
    return (hash % 628) / 100;
  }, [config.id]);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    const bob = Math.sin(t * 1.4 + phase) * 0.03;
    groupRef.current.position.y = config.position[1] + bob;
    const targetScale = isHovered ? 1.16 : 1;
    groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.14);

    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.25 + phase;
    }
  });

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onEnter(config.id);
  };

  const handleOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onLeave(config.id);
  };

  return (
    <group
      ref={groupRef}
      position={config.position}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
    >
      {/* Primary tilted 3D gyroscope torus ring */}
      <group rotation={config.ringRotation}>
        <mesh ref={ringRef}>
          <torusGeometry args={[config.radius, 0.024, 20, 72]} />
          <meshPhysicalMaterial
            color={palette.primary}
            emissive={palette.emissive}
            emissiveIntensity={palette.emissiveIntensity}
            roughness={isHovered ? 0.14 : 0.22}
            metalness={isHovered ? 0.3 : 0.45}
            clearcoat={0.95}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* Secondary orthogonal subtle inner ring for true 3D orbital silhouette */}
        <mesh rotation={[Math.PI / 2, 0.35, 0]}>
          <torusGeometry args={[config.radius * 0.96, 0.012, 14, 64]} />
          <meshPhysicalMaterial
            color={palette.secondary}
            emissive={palette.emissive}
            emissiveIntensity={isHovered ? 0.25 : 0}
            transparent
            opacity={isHovered ? 0.72 : 0.4}
            roughness={0.22}
            metalness={0.35}
          />
        </mesh>
      </group>

      {/* Volumetric 3D translucent glass sphere (reads spherically from every angle) */}
      <mesh>
        <sphereGeometry args={[config.radius * 0.94, 32, 32]} />
        <meshPhysicalMaterial
          color={palette.orbTint}
          transparent
          opacity={palette.orbOpacity}
          roughness={0.08}
          metalness={0.05}
          clearcoat={1}
          clearcoatRoughness={0.06}
          depthWrite={false}
        />
      </mesh>

      {children}

      {isHovered && (
        <Html position={[0, -config.radius - 0.18, 0.2]} center distanceFactor={6}>
          <div
            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap shadow-md border pointer-events-none select-none ${
              isDark
                ? "bg-zinc-900/95 border-sky-500/40 text-sky-200"
                : "bg-white/95 border-sky-200 text-sky-700"
            }`}
          >
            {config.label}
          </div>
        </Html>
      )}
    </group>
  );
}

function MolecularBond({ from, to, isDark }: { from: NodeConfig; to: NodeConfig; isDark: boolean }) {
  const { mid, quat, length, p1, p2 } = useMemo(() => {
    const a = new THREE.Vector3(...from.position);
    const b = new THREE.Vector3(...to.position);
    const dir = new THREE.Vector3().subVectors(b, a);
    const fullDist = dir.length();
    dir.normalize();

    const startPt = a.clone().addScaledVector(dir, from.radius * 0.94);
    const endPt = b.clone().addScaledVector(dir, -to.radius * 0.94);
    const len = Math.max(0.05, fullDist - from.radius * 0.94 - to.radius * 0.94);
    const center = new THREE.Vector3().addVectors(startPt, endPt).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    return { mid: center, quat: q, length: len, p1: startPt, p2: endPt };
  }, [from, to]);

  const bondColor = isDark ? "#94A3B8" : "#64748B";
  const jointColor = isDark ? "#CBD5E1" : "#475569";

  return (
    <group>
      {/* 3D cylindrical branch strut */}
      <mesh position={mid} quaternion={quat}>
        <cylinderGeometry args={[0.024, 0.024, length, 16]} />
        <meshPhysicalMaterial
          color={bondColor}
          roughness={0.22}
          metalness={0.45}
          clearcoat={0.9}
        />
      </mesh>
      {/* Spherical socket joints on both ends */}
      <mesh position={p1}>
        <sphereGeometry args={[0.042, 14, 14]} />
        <meshPhysicalMaterial color={jointColor} roughness={0.2} metalness={0.45} clearcoat={0.95} />
      </mesh>
      <mesh position={p2}>
        <sphereGeometry args={[0.042, 14, 14]} />
        <meshPhysicalMaterial color={jointColor} roughness={0.2} metalness={0.45} clearcoat={0.95} />
      </mesh>
    </group>
  );
}

function AtomIcon({ isDark, isHovered }: { isDark: boolean; isHovered: boolean }) {
  const e1 = useRef<THREE.Mesh>(null);
  const e2 = useRef<THREE.Mesh>(null);
  const e3 = useRef<THREE.Mesh>(null);
  const palette = getNodePalette(isHovered, isDark);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (e1.current) e1.current.position.set(Math.cos(t * 1.9) * 0.32, Math.sin(t * 1.9) * 0.14, 0);
    if (e2.current) e2.current.position.set(Math.cos(t * 1.9 + 2.1) * 0.32, Math.sin(t * 1.9 + 2.1) * 0.14, 0);
    if (e3.current) e3.current.position.set(Math.cos(t * 1.9 + 4.2) * 0.32, Math.sin(t * 1.9 + 4.2) * 0.14, 0);
  });

  const orbitMat = (
    <meshPhysicalMaterial
      color={palette.primary}
      emissive={palette.emissive}
      emissiveIntensity={isHovered ? 0.25 : 0}
      roughness={0.2}
      metalness={0.4}
      clearcoat={0.9}
    />
  );

  const electronMat = (
    <meshStandardMaterial
      color={palette.secondary}
      emissive={palette.emissive}
      emissiveIntensity={isHovered ? 0.45 : 0}
    />
  );

  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.072, 24, 24]} />
        <meshPhysicalMaterial
          color={palette.primary}
          emissive={palette.emissive}
          emissiveIntensity={palette.emissiveIntensity}
          roughness={0.18}
          metalness={0.35}
          clearcoat={0.95}
        />
      </mesh>

      <group rotation={[0.55, 0.25, 0]}>
        <mesh scale={[1.35, 0.56, 1]}>
          <torusGeometry args={[0.235, 0.018, 16, 64]} />
          {orbitMat}
        </mesh>
        <mesh ref={e1}>
          <sphereGeometry args={[0.028, 12, 12]} />
          {electronMat}
        </mesh>
      </group>

      <group rotation={[-0.45, 0.55, Math.PI / 3]}>
        <mesh scale={[1.35, 0.56, 1]}>
          <torusGeometry args={[0.235, 0.018, 16, 64]} />
          {orbitMat}
        </mesh>
        <mesh ref={e2}>
          <sphereGeometry args={[0.028, 12, 12]} />
          {electronMat}
        </mesh>
      </group>

      <group rotation={[0.3, -0.55, -Math.PI / 3]}>
        <mesh scale={[1.35, 0.56, 1]}>
          <torusGeometry args={[0.235, 0.018, 16, 64]} />
          {orbitMat}
        </mesh>
        <mesh ref={e3}>
          <sphereGeometry args={[0.028, 12, 12]} />
          {electronMat}
        </mesh>
      </group>
    </group>
  );
}

function BandageIcon({
  isDark,
  isHovered,
  rotation,
}: {
  isDark: boolean;
  isHovered: boolean;
  rotation: [number, number, number];
}) {
  const palette = getNodePalette(isHovered, isDark);
  const bodyGeo = useMemo(() => createRoundedRectGeometry(0.24, 0.64, 0.05, 0.11), []);
  const padGeo = useMemo(() => createRoundedRectGeometry(0.235, 0.18, 0.025, 0.135), []);

  const dots = useMemo(() => {
    const pts: Array<[number, number]> = [];
    for (const rowY of [0.15, 0.205, 0.26, -0.15, -0.205, -0.26]) {
      for (const colX of [-0.055, 0, 0.055]) {
        pts.push([colX, rowY]);
      }
    }
    return pts;
  }, []);

  return (
    <group rotation={rotation}>
      <mesh geometry={bodyGeo}>
        <meshPhysicalMaterial
          color={palette.primary}
          emissive={palette.emissive}
          emissiveIntensity={isHovered ? 0.25 : 0}
          roughness={0.22}
          metalness={0.35}
          clearcoat={0.9}
        />
      </mesh>
      <mesh geometry={padGeo}>
        <meshStandardMaterial color={palette.detail} roughness={0.28} />
      </mesh>
      {dots.map(([x, y], idx) => (
        <mesh key={idx} position={[x, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.148, 10]} />
          <meshStandardMaterial color={palette.detail} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

function ThermometerIcon({
  isDark,
  isHovered,
  rotation,
}: {
  isDark: boolean;
  isHovered: boolean;
  rotation: [number, number, number];
}) {
  const palette = getNodePalette(isHovered, isDark);
  const ticks = [0.02, 0.085, 0.15, 0.215];

  return (
    <group rotation={rotation}>
      {/* Volumetric 3D cylindrical glass stem */}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.068, 0.068, 0.44, 24]} />
        <meshPhysicalMaterial
          color={palette.primary}
          emissive={palette.emissive}
          emissiveIntensity={isHovered ? 0.22 : 0}
          transparent
          opacity={0.78}
          roughness={0.18}
          metalness={0.3}
          clearcoat={0.95}
        />
      </mesh>

      {/* Rounded cap top */}
      <mesh position={[0, 0.3, 0]}>
        <sphereGeometry args={[0.068, 20, 16]} />
        <meshPhysicalMaterial
          color={palette.primary}
          emissive={palette.emissive}
          emissiveIntensity={isHovered ? 0.22 : 0}
          roughness={0.2}
          metalness={0.35}
          clearcoat={0.9}
        />
      </mesh>

      {/* Inner mercury rod */}
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.028, 0.028, 0.36, 16]} />
        <meshStandardMaterial
          color={isHovered ? "#38BDF8" : palette.detail}
          emissive={palette.emissive}
          emissiveIntensity={isHovered ? 0.45 : 0}
        />
      </mesh>

      {/* Volumetric 3D bulb */}
      <mesh position={[0, -0.19, 0]}>
        <sphereGeometry args={[0.132, 28, 28]} />
        <meshPhysicalMaterial
          color={palette.primary}
          emissive={palette.emissive}
          emissiveIntensity={isHovered ? 0.28 : 0}
          roughness={0.18}
          metalness={0.35}
          clearcoat={0.95}
        />
      </mesh>

      {/* Full 360-degree graduation collar rings around the stem */}
      {ticks.map((y, idx) => (
        <mesh key={idx} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.074, 0.009, 10, 24]} />
          <meshStandardMaterial color={palette.secondary} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

function CapsulePill({
  position,
  rotation,
  radius,
  halfLen,
  isDark,
  isHovered,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  radius: number;
  halfLen: number;
  isDark: boolean;
  isHovered: boolean;
}) {
  const palette = getNodePalette(isHovered, isDark);

  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, halfLen * 0.5, 0]}>
        <cylinderGeometry args={[radius, radius, halfLen, 24]} />
        <meshPhysicalMaterial
          color={palette.primary}
          emissive={palette.emissive}
          emissiveIntensity={isHovered ? 0.28 : 0}
          roughness={0.2}
          metalness={0.35}
          clearcoat={0.95}
        />
      </mesh>
      <mesh position={[0, halfLen, 0]}>
        <sphereGeometry args={[radius, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial
          color={palette.primary}
          emissive={palette.emissive}
          emissiveIntensity={isHovered ? 0.28 : 0}
          roughness={0.2}
          metalness={0.35}
          clearcoat={0.95}
        />
      </mesh>

      <mesh>
        <cylinderGeometry args={[radius * 1.03, radius * 1.03, 0.018, 24]} />
        <meshStandardMaterial color={palette.detail} roughness={0.2} />
      </mesh>

      <mesh position={[0, -halfLen * 0.5, 0]}>
        <cylinderGeometry args={[radius, radius, halfLen, 24]} />
        <meshPhysicalMaterial
          color={palette.secondary}
          emissive={palette.emissive}
          emissiveIntensity={isHovered ? 0.18 : 0}
          roughness={0.22}
          metalness={0.3}
          clearcoat={0.9}
        />
      </mesh>
      <mesh position={[0, -halfLen, 0]} rotation={[Math.PI, 0, 0]}>
        <sphereGeometry args={[radius, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial
          color={palette.secondary}
          emissive={palette.emissive}
          emissiveIntensity={isHovered ? 0.18 : 0}
          roughness={0.22}
          metalness={0.3}
          clearcoat={0.9}
        />
      </mesh>
    </group>
  );
}

function SatelliteSphere({
  radius,
  isDark,
  isHovered,
}: {
  radius: number;
  isDark: boolean;
  isHovered: boolean;
}) {
  const palette = getNodePalette(isHovered, isDark);

  return (
    <mesh>
      <sphereGeometry args={[radius, 32, 32]} />
      <meshPhysicalMaterial
        color={palette.primary}
        emissive={palette.emissive}
        emissiveIntensity={palette.emissiveIntensity}
        roughness={0.18}
        metalness={0.35}
        clearcoat={0.95}
      />
    </mesh>
  );
}

function NetworkScene({
  isDark,
  controlsRef,
  hoverZoomRef,
}: {
  isDark: boolean;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  hoverZoomRef: React.MutableRefObject<number>;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const desiredTargetVec = useRef(new THREE.Vector3());
  const tmpOffsetVec = useRef(new THREE.Vector3());
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const handleEnterNode = useCallback((id: string) => setHoveredNode(id), []);
  const handleLeaveNode = useCallback((id: string) => {
    setHoveredNode((prev) => (prev === id ? null : prev));
  }, []);

  useEffect(() => {
    document.body.style.cursor = hoveredNode ? "pointer" : "auto";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hoveredNode]);

  const crossGeo = useMemo(() => createRoundedCrossGeometry(), []);
  const { glassGeo: flaskGlassGeo, liquidGeo: flaskLiquidGeo } = useMemo(
    () => createLathedFlaskGeometries(),
    []
  );

  useFrame(({ clock }) => {
    if (rootRef.current && !hoveredNode) {
      const t = clock.getElapsedTime();
      rootRef.current.rotation.x = Math.sin(t * 0.42) * 0.08;
    }

    const controls = controlsRef.current;
    if (!controls) return;

    const targetZoom = hoveredNode ? 0.9 : 1.0;
    const prevZoom = hoverZoomRef.current;
    const nextZoom = THREE.MathUtils.lerp(prevZoom, targetZoom, 0.09);
    hoverZoomRef.current = nextZoom;

    if (hoveredNode) {
      const [hx, hy, hz] = NODES[hoveredNode].position;
      desiredTargetVec.current.set(hx * 0.24, hy * 0.24, hz * 0.24);
    } else {
      desiredTargetVec.current.set(0, 0, 0);
    }

    if (controls.target.distanceToSquared(desiredTargetVec.current) > 1e-6) {
      controls.target.lerp(desiredTargetVec.current, 0.09);
    }

    if (Math.abs(nextZoom - prevZoom) > 1e-5) {
      const cam = controls.object;
      tmpOffsetVec.current.copy(cam.position).sub(controls.target);
      const nextDist = THREE.MathUtils.clamp(
        tmpOffsetVec.current.length() * (nextZoom / prevZoom),
        3.6,
        10.5
      );
      tmpOffsetVec.current.setLength(nextDist);
      cam.position.copy(controls.target).add(tmpOffsetVec.current);
    }
  });

  const centerHovered = hoveredNode === "center";
  const centerPalette = getNodePalette(centerHovered, isDark);
  const flaskHovered = hoveredNode === "flask";
  const flaskPalette = getNodePalette(flaskHovered, isDark);

  return (
    <>
      <ambientLight intensity={isDark ? 0.75 : 0.95} />
      <directionalLight position={[4, 6, 5]} intensity={1.55} color="#FFFFFF" />
      <directionalLight position={[-5, -3, 4]} intensity={0.75} color="#E2E8F0" />
      <pointLight position={[0, 1.5, 3.5]} intensity={0.85} color="#FFFFFF" />
      <pointLight position={[-2, -2, -3]} intensity={0.55} color="#CBD5E1" />

      <Environment resolution={256}>
        <group rotation={[-Math.PI / 4, 0, 0]}>
          <Lightformer form="rect" intensity={2.2} position={[0, 5, 2]} scale={[8, 3, 1]} color="#FFFFFF" />
          <Lightformer form="circle" intensity={1.6} position={[-5, 2, 2]} scale={4} color="#E2E8F0" />
          <Lightformer form="ring" intensity={1.2} position={[5, -2, -3]} scale={4} color="#CBD5E1" />
        </group>
      </Environment>

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        enableZoom={false}
        enableRotate
        enableDamping
        dampingFactor={0.06}
        autoRotate={!hoveredNode}
        autoRotateSpeed={0.95}
        minDistance={3.6}
        maxDistance={10.5}
      />

      <Float speed={!hoveredNode ? 1.4 : 0} rotationIntensity={0.06} floatIntensity={0.12}>
        <group ref={rootRef} scale={0.88}>
          {/* 3D Spatial Molecular Struts & Socket Joints */}
          {BONDS.map(([a, b]) => (
            <MolecularBond key={`${a}-${b}`} from={NODES[a]} to={NODES[b]} isDark={isDark} />
          ))}

          {/* 1. Center Hub: 3D Volumetric Medical Cross Orb */}
          <NodeOrbShell config={NODES.center} isHovered={centerHovered} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <group rotation={NODES.center.iconRotation}>
              <mesh geometry={crossGeo}>
                <meshPhysicalMaterial
                  color={centerPalette.primary}
                  emissive={centerPalette.emissive}
                  emissiveIntensity={centerPalette.emissiveIntensity}
                  roughness={0.18}
                  metalness={0.35}
                  clearcoat={0.95}
                  clearcoatRoughness={0.08}
                />
              </mesh>
              {/* Orthogonal depth-accent cross bar */}
              <mesh geometry={crossGeo} rotation={[0, Math.PI / 2, 0]} scale={[0.35, 0.35, 0.35]}>
                <meshPhysicalMaterial
                  color={centerPalette.secondary}
                  emissive={centerPalette.emissive}
                  emissiveIntensity={centerHovered ? 0.25 : 0}
                  roughness={0.2}
                  metalness={0.3}
                />
              </mesh>
            </group>
          </NodeOrbShell>

          {/* 2. Front-Top-Left (+Z): 3D Lathed Erlenmeyer Lab Flask */}
          <NodeOrbShell config={NODES.flask} isHovered={flaskHovered} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <group rotation={NODES.flask.iconRotation} position={[0, -0.02, 0]}>
              <mesh geometry={flaskGlassGeo}>
                <meshPhysicalMaterial
                  color={flaskPalette.primary}
                  emissive={flaskPalette.emissive}
                  emissiveIntensity={flaskHovered ? 0.25 : 0}
                  transparent
                  opacity={0.78}
                  roughness={0.16}
                  metalness={0.3}
                  clearcoat={0.95}
                />
              </mesh>
              <mesh geometry={flaskLiquidGeo}>
                <meshPhysicalMaterial
                  color={flaskPalette.secondary}
                  emissive={flaskPalette.emissive}
                  emissiveIntensity={flaskHovered ? 0.4 : 0}
                  roughness={0.18}
                  clearcoat={0.9}
                />
              </mesh>
            </group>
          </NodeOrbShell>

          {/* 3. Back-Top-Right (-Z): 3D Atom */}
          <NodeOrbShell config={NODES.atom} isHovered={hoveredNode === "atom"} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <AtomIcon isDark={isDark} isHovered={hoveredNode === "atom"} />
          </NodeOrbShell>

          {/* 4. Front-Mid-Right (+Z): 3D Bandage */}
          <NodeOrbShell config={NODES.bandage} isHovered={hoveredNode === "bandage"} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <BandageIcon isDark={isDark} isHovered={hoveredNode === "bandage"} rotation={NODES.bandage.iconRotation ?? [0, 0, 0.3]} />
          </NodeOrbShell>

          {/* 5. Back-Bottom-Right (-Z): 3D Cylindrical Thermometer */}
          <NodeOrbShell config={NODES.thermometer} isHovered={hoveredNode === "thermometer"} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <ThermometerIcon isDark={isDark} isHovered={hoveredNode === "thermometer"} rotation={NODES.thermometer.iconRotation ?? [0, 0, -Math.PI / 4]} />
          </NodeOrbShell>

          {/* 6. Back-Bottom-Left (-Z): Two 3D Two-Tone Capsules */}
          <NodeOrbShell config={NODES.pills} isHovered={hoveredNode === "pills"} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <group rotation={NODES.pills.iconRotation}>
              <CapsulePill position={[-0.2, 0.1, 0.04]} rotation={[0.15, 0.2, 0.08]} radius={0.098} halfLen={0.11} isDark={isDark} isHovered={hoveredNode === "pills"} />
              <CapsulePill position={[0.14, -0.06, -0.06]} rotation={[-0.18, -0.22, -0.44]} radius={0.138} halfLen={0.155} isDark={isDark} isHovered={hoveredNode === "pills"} />
            </group>
          </NodeOrbShell>

          {/* 7-12. 3D Satellite Spheres across X, Y, and Z branches */}
          <NodeOrbShell config={NODES.satTopLeft} isHovered={hoveredNode === "satTopLeft"} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <SatelliteSphere radius={0.22} isDark={isDark} isHovered={hoveredNode === "satTopLeft"} />
          </NodeOrbShell>

          <NodeOrbShell config={NODES.satTopRight} isHovered={hoveredNode === "satTopRight"} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <SatelliteSphere radius={0.18} isDark={isDark} isHovered={hoveredNode === "satTopRight"} />
          </NodeOrbShell>

          <NodeOrbShell config={NODES.satBottom} isHovered={hoveredNode === "satBottom"} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <SatelliteSphere radius={0.25} isDark={isDark} isHovered={hoveredNode === "satBottom"} />
          </NodeOrbShell>

          <NodeOrbShell config={NODES.satFrontZ} isHovered={hoveredNode === "satFrontZ"} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <SatelliteSphere radius={0.22} isDark={isDark} isHovered={hoveredNode === "satFrontZ"} />
          </NodeOrbShell>

          <NodeOrbShell config={NODES.satBackZ} isHovered={hoveredNode === "satBackZ"} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <SatelliteSphere radius={0.22} isDark={isDark} isHovered={hoveredNode === "satBackZ"} />
          </NodeOrbShell>

          <NodeOrbShell config={NODES.satBackRight} isHovered={hoveredNode === "satBackRight"} onEnter={handleEnterNode} onLeave={handleLeaveNode} isDark={isDark}>
            <SatelliteSphere radius={0.18} isDark={isDark} isHovered={hoveredNode === "satBackRight"} />
          </NodeOrbShell>
        </group>
      </Float>
    </>
  );
}

export default function MedicalNetwork3D({ isDark = false }: MedicalNetwork3DProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const hoverZoomRef = useRef(1);

  return (
    <div className="relative w-full h-full select-none overflow-visible">
      {/* Expanded unclipped canvas stage centered cleanly on the hero column */}
      <div className="absolute -inset-x-10 -inset-y-8 sm:-inset-x-28 sm:-inset-y-14 pointer-events-auto">
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [1.35, 0.65, 7.6], fov: 42 }}
          gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
          className="w-full h-full cursor-grab active:cursor-grabbing"
        >
          <Suspense fallback={null}>
            <NetworkScene
              isDark={isDark}
              controlsRef={controlsRef}
              hoverZoomRef={hoverZoomRef}
            />
          </Suspense>
        </Canvas>
      </div>
    </div>
  );
}
