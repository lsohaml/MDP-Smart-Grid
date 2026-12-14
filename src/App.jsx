import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Sky } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import "./App.css";
import { useGridSimulation } from "./simulation/useGridSimulation";
import EnergyDashboard from "./dashboard/EnergyDashboard";
import OptimizationPanel from "./dashboard/OptimizationPanel";

const roadLines = [-64, -48, -32, -16, 0, 16, 32, 48, 64];
const buildingColors = ["#cdb59f", "#9fb7c0", "#b97c67", "#aebca5", "#d4c2a2", "#859dad", "#c7b6a4", "#b88362"];

function makeBuildings() {
  const blocks = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      // Reserve several complete blocks for parks and energy infrastructure.
      if ([[0, 0], [0, 5], [0, 7], [2, 2], [3, 7], [5, 0], [5, 1], [5, 7], [7, 2]].some(([r, c]) => r === row && c === col)) continue;
      const centerX = -56 + col * 16;
      const centerZ = -56 + row * 16;
      const downtown = Math.abs(centerX) < 33 && Math.abs(centerZ) < 33;
      const count = downtown ? 4 : 3;
      for (let i = 0; i < count; i += 1) {
        const xOffset = count === 4 ? (i % 2 ? 3.1 : -3.1) : (i - 1) * 4.3;
        const zOffset = count === 4 ? (i > 1 ? 3.1 : -3.1) : (i % 2 ? 2.2 : -2.2);
        const seed = row * 13 + col * 7 + i * 5;
        const w = 3.5 + (seed % 3) * 0.45;
        const d = 3.2 + ((seed + 1) % 3) * 0.4;
        let h = 5 + ((seed * 3) % 9);
        if (downtown && i === 0) h = 22 + ((row + col) % 4) * 4;
        const kind = h > 18 ? "tower" : seed % 4 === 0 ? "office" : "home";
        const baseDemandKw = kind === "tower"
          ? 25 + (seed % 4) * 4
          : kind === "office"
            ? 9 + (seed % 5) * 1.4
            : 4.5 + (seed % 4) * 0.55;
        blocks.push({
          id: `${row}-${col}-${i}`,
          x: centerX + xOffset,
          z: centerZ + zOffset,
          w,
          d,
          h,
          color: buildingColors[seed % buildingColors.length],
          kind,
          baseDemandKw: Number(baseDemandKw.toFixed(1)),
          rooftopSolarMaxKw: h < 11 ? 2.5 + (seed % 3) * 0.6 : 0,
        });
      }
    }
  }
  return blocks;
}

const buildings = makeBuildings();

function BuildingWindows({ w, d, h, tint }) {
  const mesh = useRef();
  const transforms = useMemo(() => {
    const points = [];
    const rows = Math.max(2, Math.floor(h / 2.2));
    const cols = Math.max(2, Math.floor(w / 1.05));
    const sideCols = Math.max(2, Math.floor(d / 1.05));
    const add = (x, y, z, rotation = 0) => points.push({ x, y, z, rotation });
    for (let row = 0; row < rows; row += 1) {
      const y = 1.25 + row * ((h - 1.8) / rows);
      for (let col = 0; col < cols; col += 1) {
        const x = -w / 2 + ((col + 0.5) * w) / cols;
        add(x, y, d / 2 + 0.045);
        add(x, y, -d / 2 - 0.045, Math.PI);
      }
      for (let col = 0; col < sideCols; col += 1) {
        const z = -d / 2 + ((col + 0.5) * d) / sideCols;
        add(w / 2 + 0.045, y, z, Math.PI / 2);
        add(-w / 2 - 0.045, y, z, -Math.PI / 2);
      }
    }
    return points;
  }, [w, d, h]);

  useLayoutEffect(() => {
    if (!mesh.current) return;
    const item = new THREE.Object3D();
    transforms.forEach(({ x, y, z, rotation }, index) => {
      item.position.set(x, y, z);
      item.rotation.set(0, rotation, 0);
      item.updateMatrix();
      mesh.current.setMatrixAt(index, item.matrix);
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  }, [transforms]);

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, transforms.length]} castShadow>
      <boxGeometry args={[0.48, 0.72, 0.07]} />
      <meshStandardMaterial color={tint} emissive={tint} emissiveIntensity={0.16} roughness={0.4} />
    </instancedMesh>
  );
}

function Building({ x, z, w, d, h, color, kind, loadKw = 0, baseDemandKw = 1 }) {
  const isHighLoad = loadKw > baseDemandKw * 1.03;
  const windowTint = isHighLoad ? "#ffd38a" : h > 18 ? "#a4d8df" : "#f4d9a0";
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.28, 0]} receiveShadow>
        <boxGeometry args={[w + 0.45, 0.56, d + 0.45]} />
        <meshStandardMaterial color="#b9bdb2" roughness={0.9} />
      </mesh>
      <mesh position={[0, h / 2 + 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial
          color={color}
          roughness={0.82}
          emissive={isHighLoad ? "#9f5122" : "#000000"}
          emissiveIntensity={isHighLoad ? 0.12 : 0}
        />
      </mesh>
      <BuildingWindows w={w} d={d} h={h} tint={windowTint} />
      <mesh position={[0, h + 0.62, 0]} castShadow>
        <boxGeometry args={[w + 0.18, 0.2, d + 0.18]} />
        <meshStandardMaterial color={kind === "tower" ? "#8799a1" : "#a3a99e"} />
      </mesh>
      <mesh position={[0.35, h + 1, -0.25]} castShadow>
        <boxGeometry args={[0.9, 0.65, 0.85]} />
        <meshStandardMaterial color="#8b9992" />
      </mesh>
      {kind === "tower" && <mesh position={[0, h + 1.65, 0]}>
        <coneGeometry args={[0.42, 1.25, 4]} />
        <meshStandardMaterial color="#78939b" metalness={0.25} roughness={0.5} />
      </mesh>}
      {h < 11 && [-0.8, 0.8].map((offset) => (
        <mesh key={offset} position={[offset, h + 0.77, 0.1]} rotation={[-0.28, 0, 0]}>
          <boxGeometry args={[0.9, 0.08, 0.65]} />
          <meshStandardMaterial color="#277b92" metalness={0.3} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function Tree({ x, z, scale = 1 }) {
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.22, 1.5, 7]} />
        <meshStandardMaterial color="#80644c" />
      </mesh>
      <mesh position={[0, 1.85, 0]} castShadow>
        <icosahedronGeometry args={[0.95, 1]} />
        <meshStandardMaterial color="#56836b" roughness={0.95} />
      </mesh>
      <mesh position={[0.28, 1.55, 0.18]} castShadow>
        <icosahedronGeometry args={[0.52, 1]} />
        <meshStandardMaterial color="#6a9877" roughness={0.95} />
      </mesh>
    </group>
  );
}

function Park({ x, z, size = 12, pond = false }) {
  const trees = [[-4, -3], [4, -3], [-4, 3], [4, 3], [0, -4.5], [0, 4.5]];
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[size, 0.12, size]} />
        <meshStandardMaterial color="#668a69" roughness={1} />
      </mesh>
      <mesh position={[0, 0.11, 0]}>
        <boxGeometry args={[size - 1.1, 0.04, 1.2]} />
        <meshStandardMaterial color="#cbbd9e" />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[1.2, 0.04, size - 1.1]} />
        <meshStandardMaterial color="#cbbd9e" />
      </mesh>
      {pond && <mesh position={[1.3, 0.16, 1.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.3, 32]} />
        <meshStandardMaterial color="#58a6b4" metalness={0.18} roughness={0.25} />
      </mesh>}
      {trees.map(([tx, tz], index) => <Tree key={index} x={tx} z={tz} scale={0.75 + (index % 3) * 0.12} />)}
    </group>
  );
}

function Roads() {
  const dashes = [];
  for (const line of roadLines) {
    for (let p = -68; p <= 68; p += 6) {
      dashes.push({ x: p, z: line, vertical: false, key: `h-${line}-${p}` });
      dashes.push({ x: line, z: p, vertical: true, key: `v-${line}-${p}` });
    }
  }
  return (
    <group>
      {roadLines.map((line) => <group key={line}>
        <mesh position={[0, 0.04, line]} receiveShadow>
          <boxGeometry args={[142, 0.14, line === 0 ? 5.4 : 4.2]} />
          <meshStandardMaterial color={line === 0 ? "#414a50" : "#50585c"} roughness={0.93} />
        </mesh>
        <mesh position={[line, 0.045, 0]} receiveShadow>
          <boxGeometry args={[line === 0 ? 5.4 : 4.2, 0.15, 142]} />
          <meshStandardMaterial color={line === 0 ? "#414a50" : "#50585c"} roughness={0.93} />
        </mesh>
      </group>)}
      {dashes.map(({ x, z, vertical, key }) => <mesh key={key} position={[x, 0.125, z]}>
        <boxGeometry args={vertical ? [0.12, 0.025, 2.1] : [2.1, 0.025, 0.12]} />
        <meshStandardMaterial color="#e6d8ae" />
      </mesh>)}
      {roadLines.map((line) => <group key={`crosswalk-${line}`}>
        {[-48, -32, -16, 0, 16, 32, 48].map((cross) => [
          <mesh key={`x-${cross}`} position={[line + 2.5, 0.14, cross]}>
            <boxGeometry args={[0.4, 0.025, 3.4]} />
            <meshStandardMaterial color="#d8d9d4" />
          </mesh>,
          <mesh key={`z-${cross}`} position={[cross, 0.14, line + 2.5]}>
            <boxGeometry args={[3.4, 0.025, 0.4]} />
            <meshStandardMaterial color="#d8d9d4" />
          </mesh>,
        ])}</group>)}
    </group>
  );
}

function SmartGridOverlay({ importing }) {
  return (
    <group>
      {roadLines.map((line) => <group key={`feed-${line}`}>
        <mesh position={[0, 0.15, line + 1.35]}>
          <boxGeometry args={[142, 0.055, 0.075]} />
          <meshStandardMaterial color="#71f0c7" emissive="#20c497" emissiveIntensity={0.8} roughness={0.25} />
        </mesh>
        <mesh position={[line + 1.35, 0.15, 0]}>
          <boxGeometry args={[0.075, 0.055, 142]} />
          <meshStandardMaterial color="#71f0c7" emissive="#20c497" emissiveIntensity={0.8} roughness={0.25} />
        </mesh>
      </group>)}
      {roadLines.map((x) => roadLines.map((z) => <mesh key={`node-${x}-${z}`} position={[x + 1.35, 0.22, z + 1.35]}>
        <sphereGeometry args={[0.2, 10, 8]} />
        <meshStandardMaterial color="#a9ffe6" emissive="#2ed5a6" emissiveIntensity={1.1} />
      </mesh>))}
      <GridFlow importing={importing} />
    </group>
  );
}

const gridRoute = [[24, 0.44, -56], [24, 0.44, -48], [32, 0.44, -48], [32, 0.44, 16], [-48, 0.44, 16], [-48, 0.44, 24], [-56, 0.44, 24]];

function GridFlow({ importing }) {
  const particles = useRef([]);
  const elapsed = useRef(0);
  const segments = useMemo(() => gridRoute.slice(0, -1).map((from, index) => {
    const to = gridRoute[index + 1];
    return { from: new THREE.Vector3(...from), to: new THREE.Vector3(...to), length: new THREE.Vector3(...from).distanceTo(new THREE.Vector3(...to)) };
  }), []);
  const total = segments.reduce((sum, segment) => sum + segment.length, 0);

  useFrame((_, delta) => {
    elapsed.current = (elapsed.current + delta * 7) % total;
    particles.current.forEach((particle, index) => {
      if (!particle) return;
      let distance = (elapsed.current + (index * total) / 7) % total;
      if (importing) distance = total - distance;
      let segment = segments[0];
      for (const candidate of segments) {
        if (distance <= candidate.length) { segment = candidate; break; }
        distance -= candidate.length;
      }
      particle.position.lerpVectors(segment.from, segment.to, distance / segment.length);
    });
  });

  return <>{Array.from({ length: 7 }, (_, index) => <mesh key={index} ref={(node) => { particles.current[index] = node; }}>
    <sphereGeometry args={[0.34, 12, 10]} />
    <meshBasicMaterial color={importing ? "#ffe0a1" : index % 2 ? "#d5fff1" : "#71ffce"} />
  </mesh>)}</>;
}

function Sun() {
  const halo = useRef();
  useFrame((_, delta) => {
    if (halo.current) halo.current.rotation.z += delta * 0.035;
  });
  return <group position={[-57, 61, -88]}>
    <mesh>
      <sphereGeometry args={[5.2, 32, 24]} />
      <meshBasicMaterial color="#fff0ad" />
    </mesh>
    <mesh scale={1.7}>
      <sphereGeometry args={[5.2, 32, 24]} />
      <meshBasicMaterial color="#ffd766" transparent opacity={0.12} depthWrite={false} />
    </mesh>
    <group ref={halo}>
      <mesh rotation={[0.35, 0.2, 0.1]}>
        <torusGeometry args={[8.8, 0.09, 8, 64]} />
        <meshBasicMaterial color="#ffe49a" transparent opacity={0.75} />
      </mesh>
    </group>
    <pointLight color="#ffd995" intensity={90} distance={210} decay={2} />
  </group>;
}

function VehicleModel({ color = "#dd735c" }) {
  return <group>
    <mesh position={[0, 0.48, 0]} castShadow>
      <boxGeometry args={[1.18, 0.42, 2.05]} />
      <meshStandardMaterial color={color} metalness={0.22} roughness={0.32} />
    </mesh>
    <mesh position={[0, 0.82, -0.12]} castShadow>
      <boxGeometry args={[0.9, 0.47, 1.02]} />
      <meshStandardMaterial color="#b9d9df" metalness={0.25} roughness={0.2} />
    </mesh>
    <mesh position={[0, 0.5, 0.8]}>
      <boxGeometry args={[0.58, 0.13, 0.08]} />
      <meshStandardMaterial color="#fff5cf" emissive="#f9e7a6" emissiveIntensity={0.65} />
    </mesh>
    <mesh position={[0, 0.5, -0.99]}>
      <boxGeometry args={[0.62, 0.13, 0.08]} />
      <meshStandardMaterial color="#d8463e" emissive="#8c1713" emissiveIntensity={0.35} />
    </mesh>
    {[-1, 1].flatMap((side) => [-0.65, 0.66].map((z) => <group key={`${side}-${z}`} position={[side * 0.58, 0.27, z]}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.23, 0.23, 0.16, 12]} />
        <meshStandardMaterial color="#263238" roughness={0.88} />
      </mesh>
      <mesh position={[side * 0.09, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.1, 0.1, 0.17, 10]} />
        <meshStandardMaterial color="#b6c6c2" metalness={0.5} roughness={0.35} />
      </mesh>
    </group>))}
  </group>;
}

const trafficRoutes = [
  [[-64, -48], [64, -48], [64, 48], [-64, 48], [-64, -48]],
  [[-48, 64], [-48, -64], [48, -64], [48, 64], [-48, 64]],
  [[-16, -64], [-16, 64], [32, 64], [32, -64], [-16, -64]],
  [[0, 48], [0, -48], [16, -48], [16, 48], [0, 48]],
  [[-32, 64], [-32, -32], [0, -32], [0, 32], [-32, 32], [-32, 64]],
  [[64, -16], [-64, -16], [-64, 16], [64, 16], [64, -16]],
];

function TrafficCar({ route, color, speed, offset = 0 }) {
  const vehicle = useRef();
  const elapsed = useRef(offset);
  const segments = useMemo(() => route.slice(0, -1).map(([x1, z1], index) => {
    const [x2, z2] = route[index + 1];
    return { x1, z1, x2, z2, length: Math.hypot(x2 - x1, z2 - z1) };
  }), [route]);
  const total = segments.reduce((sum, segment) => sum + segment.length, 0);

  useFrame((_, delta) => {
    if (!vehicle.current) return;
    elapsed.current = (elapsed.current + delta * speed) % total;
    let distance = elapsed.current;
    let current = segments[0];
    for (const segment of segments) {
      if (distance <= segment.length) { current = segment; break; }
      distance -= segment.length;
    }
    const progress = distance / current.length;
    vehicle.current.position.set(
      THREE.MathUtils.lerp(current.x1, current.x2, progress),
      0.13,
      THREE.MathUtils.lerp(current.z1, current.z2, progress),
    );
    vehicle.current.rotation.y = Math.atan2(current.x2 - current.x1, current.z2 - current.z1);
  });

  return <group ref={vehicle}><VehicleModel color={color} /></group>;
}

function Traffic() {
  const cars = [
    { route: 0, color: "#b94e45", speed: 8.5, offset: 2 },
    { route: 1, color: "#c5cdd0", speed: 7.2, offset: 36 },
    { route: 2, color: "#345b7b", speed: 9.2, offset: 72 },
    { route: 3, color: "#e8e9e3", speed: 6.4, offset: 11 },
    { route: 4, color: "#48525a", speed: 7.8, offset: 54 },
    { route: 5, color: "#668671", speed: 8.8, offset: 19 },
  ];
  return <>{cars.map((car, index) => <TrafficCar key={index} {...car} route={trafficRoutes[car.route]} />)}</>;
}

function ChargingCable({ x }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(x, 1.35, 3.8),
    new THREE.Vector3(x, 1.05, 3.1),
    new THREE.Vector3(x, 0.72, 2.55),
  ]), [x]);
  return <mesh>
    <tubeGeometry args={[curve, 12, 0.045, 6, false]} />
    <meshBasicMaterial color="#57f2c1" />
  </mesh>;
}

function SolarField() {
  return (
    <group position={[24, 0, -56]}>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[13, 0.16, 13]} />
        <meshStandardMaterial color="#829174" />
      </mesh>
      {[-4, 0, 4].map((z) => [-4, 0, 4].map((x) => <group key={`${x}-${z}`} position={[x, 0, z]}>
        <mesh position={[0, 1, 0]} rotation={[-0.22, 0, 0]} castShadow>
          <boxGeometry args={[2.8, 0.13, 1.8]} />
          <meshStandardMaterial color="#21678e" metalness={0.32} roughness={0.36} />
        </mesh>
        <mesh position={[0, 0.52, 0]}>
          <boxGeometry args={[0.12, 0.85, 0.12]} />
          <meshStandardMaterial color="#858b87" metalness={0.35} />
        </mesh>
      </group>))}
      <mesh position={[0, 0.46, 7]}>
        <boxGeometry args={[4, 0.8, 1.2]} />
        <meshStandardMaterial color="#d6d9c8" />
      </mesh>
    </group>
  );
}

function WindTurbine({ x, z, scale = 1 }) {
  const rotor = useRef();
  useFrame((_, delta) => {
    if (rotor.current) rotor.current.rotation.z += delta * 0.42;
  });
  return (
    <group position={[x, 0, z]} scale={scale}>
      <mesh position={[0, 5, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.34, 10, 10]} />
        <meshStandardMaterial color="#e1e5df" metalness={0.25} roughness={0.4} />
      </mesh>
      <group ref={rotor} position={[0, 10.1, 0]}>
        <mesh>
          <sphereGeometry args={[0.38, 12, 12]} />
          <meshStandardMaterial color="#f2f1e8" />
        </mesh>
        {[0, 1, 2].map((blade) => {
          const angle = (blade * Math.PI * 2) / 3;
          return <mesh key={blade} position={[Math.sin(angle) * 1.45, Math.cos(angle) * 1.45, 0]} rotation={[0, 0, angle]}>
            <boxGeometry args={[0.22, 2.9, 0.12]} />
            <meshStandardMaterial color="#e3e9e4" />
          </mesh>;
        })}
      </group>
    </group>
  );
}

function Substation() {
  return (
    <group position={[-56, 0, 24]}>
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[12.5, 0.36, 12.5]} />
        <meshStandardMaterial color="#858d87" />
      </mesh>
      {[[-3, -3], [0, -3], [3, -3], [-3, 1], [0, 1], [3, 1]].map(([x, z], index) => <group key={index} position={[x, 0, z]}>
        <mesh position={[0, 1.2, 0]} castShadow>
          <boxGeometry args={[1.55, 2.4, 1.55]} />
          <meshStandardMaterial color={index % 2 ? "#c6a85d" : "#73878d"} metalness={0.22} />
        </mesh>
        <mesh position={[0, 2.55, 0]}>
          <boxGeometry args={[2, 0.14, 2]} />
          <meshStandardMaterial color="#d7d7c8" />
        </mesh>
      </group>)}
      {[-4, 0, 4].map((x) => <mesh key={x} position={[x, 3.3, 4.5]}>
        <boxGeometry args={[0.13, 5, 0.13]} />
        <meshStandardMaterial color="#59666a" metalness={0.45} />
      </mesh>)}
      <mesh position={[0, 0.45, 6.2]}>
        <boxGeometry args={[4.8, 0.5, 0.3]} />
        <meshStandardMaterial color="#efe8c7" />
      </mesh>
    </group>
  );
}

function ChargingHub({ evAssets = [] }) {
  return (
    <group position={[56, 0, 24]}>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[12.5, 0.16, 12.5]} />
        <meshStandardMaterial color="#abb2a7" />
      </mesh>
      <mesh position={[0, 3.2, 0]} castShadow>
        <boxGeometry args={[11, 0.3, 4.5]} />
        <meshStandardMaterial color="#edf0e7" />
      </mesh>
      {[-4, 4].map((x) => [-2, 2].map((z) => <mesh key={`${x}-${z}`} position={[x, 1.6, z]}>
        <boxGeometry args={[0.22, 3.2, 0.22]} />
        <meshStandardMaterial color="#778781" />
      </mesh>))}
      {[-3.8, -1.3, 1.3, 3.8].map((x, index) => {
        const vehicle = evAssets[index] ?? {};
        const carColors = ["#b94e45", "#c5cdd0", "#345b7b", "#e8e9e3"];
        return <group key={x} position={[x, 0, 0]}>
        <mesh position={[0, 0.3, 1.55]}>
          <boxGeometry args={[1.4, 0.1, 2.2]} />
          <meshStandardMaterial color="#d9d4c3" />
        </mesh>
        <mesh position={[0, 0.8, 3.8]}>
          <boxGeometry args={[0.48, 1.5, 0.4]} />
          <meshStandardMaterial
            color={vehicle.chargingKw ? "#188d91" : "#537b8b"}
            emissive={vehicle.chargingKw ? "#18b98e" : "#173b45"}
            emissiveIntensity={vehicle.chargingKw ? 0.85 : 0.1}
          />
        </mesh>
        <group position={[0, 0.31, 1.55]}><VehicleModel color={carColors[index]} /></group>
        {vehicle.chargingKw > 0 && <ChargingCable x={0} />}
        {vehicle.chargingKw > 0 && <pointLight position={[0, 1.2, 3.8]} color="#5af4c2" intensity={4} distance={4} />}
      </group>;
      })}
      <mesh position={[0, 4.2, -1.1]}>
        <boxGeometry args={[6.2, 0.65, 0.22]} />
        <meshStandardMaterial color="#eaf2e8" emissive="#8ed7c0" emissiveIntensity={0.22} />
      </mesh>
      <mesh position={[0, 4.2, -0.96]}>
        <boxGeometry args={[4.8, 0.12, 0.08]} />
        <meshBasicMaterial color="#258f7a" />
      </mesh>
    </group>
  );
}

function StreetTrees() {
  const trees = [];
  roadLines.forEach((line) => {
    if (line === 0) return;
    for (let along = -60; along <= 60; along += 12) {
      if (roadLines.some((cross) => Math.abs(along - cross) < 4.5)) continue;
      trees.push({ x: along, z: line + 3.2, id: `h-a-${line}-${along}` });
      trees.push({ x: along, z: line - 3.2, id: `h-b-${line}-${along}` });
      trees.push({ x: line + 3.2, z: along, id: `v-a-${line}-${along}` });
      trees.push({ x: line - 3.2, z: along, id: `v-b-${line}-${along}` });
    }
  });
  return <>{trees.map((tree) => <Tree key={tree.id} {...tree} scale={0.55} />)}</>;
}

function BatteryYard({ batteries = [] }) {
  return <group position={[-40, 0, 24]}>
    <mesh position={[0, 0.14, 0]} receiveShadow>
      <boxGeometry args={[12.5, 0.28, 12.5]} />
      <meshStandardMaterial color="#9da89d" />
    </mesh>
    {batteries.map((battery, index) => <group key={battery.id} position={[index ? 2.5 : -2.5, 0, 0]}>
      <mesh position={[0, 1.5, 0]} castShadow>
        <boxGeometry args={[3.4, 3, 4.5]} />
        <meshStandardMaterial color="#d6ded5" roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.5, 2.28]}>
        <boxGeometry args={[2.3, 2.1, 0.08]} />
        <meshStandardMaterial color="#314c4a" emissive="#173b36" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0, 0.52 + battery.soc * 1.9, 2.34]}>
        <boxGeometry args={[1.65, 0.12, 0.1]} />
        <meshStandardMaterial color={battery.powerKw >= 0 ? "#65dfa8" : "#f4ca70"} emissive={battery.powerKw >= 0 ? "#29b978" : "#d99d37"} emissiveIntensity={0.75} />
      </mesh>
    </group>)}
  </group>;
}

function City({ simulation }) {
  const parks = [{ x: -24, z: -24, pond: true }, { x: -24, z: 56 }, { x: 56, z: -8 }];
  return (
    <>
      <Sky distance={5000} sunPosition={[-0.5, 0.44, -0.77]} turbidity={8} rayleigh={2.2} mieCoefficient={0.005} mieDirectionalG={0.82} />
      <fog attach="fog" args={["#c3e1e5", 155, 260]} />
      <hemisphereLight args={["#edf6ff", "#84977d", 1.7]} />
      <directionalLight position={[-70, 90, -100]} intensity={2.4} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
      <Sun />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.16, 0]} receiveShadow>
        <planeGeometry args={[170, 170]} />
        <meshStandardMaterial color="#88a878" roughness={1} />
      </mesh>
      <Roads />
      <SmartGridOverlay importing={simulation.gridExchangeKw >= 0} />
      {buildings.map((building) => <Building key={building.id} {...building} loadKw={simulation.buildingLoads[building.id]} />)}
      {parks.map((park) => <Park key={`${park.x}-${park.z}`} {...park} />)}
      <SolarField />
      <Substation />
      <ChargingHub evAssets={simulation.evAssets} />
      <BatteryYard batteries={simulation.batteries} />
      <WindTurbine x={-56} z={-56} scale={0.8} />
      <WindTurbine x={56} z={-56} scale={0.9} />
      <StreetTrees />
      <Traffic />
    </>
  );
}

function CityLegend() {
  return <aside className="city-legend" aria-label="City map legend">
    <div className="legend-title">CITY LAYERS <span>SIMULATED CITY</span></div>
    <div className="legend-items">
      <span><i className="legend-dot homes" /> Buildings</span>
      <span><i className="legend-dot green" /> Parks</span>
      <span><i className="legend-dot solar" /> Solar</span>
      <span><i className="legend-dot grid" /> Smart grid</span>
      <span><i className="legend-dot cars" /> EV traffic</span>
    </div>
    <p>Drag to orbit <b>·</b> Scroll to zoom</p>
  </aside>;
}

export default function App() {
  const metrics = useGridSimulation(buildings);
  useEffect(() => { document.title = "Smart Grid Twin — City View"; }, []);

  return (
    <main className="app-shell">
      <Canvas shadows dpr={[1, 1.5]} camera={{ position: [96, 99, 122], fov: 44 }}>
        <City simulation={metrics} />
        <OrbitControls makeDefault target={[0, 5, 0]} minDistance={42} maxDistance={195} maxPolarAngle={Math.PI / 2.12} />
      </Canvas>
      <header className="brand-panel">
        <div className="brand-mark">SG</div>
        <div><div className="eyebrow">DIGITAL TWIN <span className="status-dot" /> SIMULATION</div><h1>Smart Grid City</h1><p>Urban energy network · District model</p></div>
      </header>
      <div className="city-badge"><span /> 3D SMART GRID · POWER FLOW</div>
      <div className="sun-caption"><span>☀</span> SUNNY SIMULATION</div>
      <EnergyDashboard metrics={metrics} />
      <OptimizationPanel
        result={metrics.optimization}
        evAssets={metrics.evAssets}
        slots={metrics.availableSlots}
        timeLabel={metrics.timeLabel}
      />
      <CityLegend />
      <div className="district-count"><strong>{buildings.length}</strong><span>buildings<br />across 64 blocks</span></div>
    </main>
  );
}
