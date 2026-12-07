import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useGridSimulation } from "./simulation/useGridSimulation";
import EnergyDashboard from "./dashboard/EnergyDashboard";

const buildings = [
  { x: -8, z: -7, w: 4, d: 4, h: 5, color: "#e9cba5" },
  { x: -13, z: -7, w: 3, d: 4, h: 8, color: "#d7e2e8" },
  { x: 8, z: -7, w: 4, d: 4, h: 7, color: "#e7b8a1" },
  { x: 13, z: -7, w: 3, d: 4, h: 5, color: "#d9d1b7" },
  { x: -8, z: 7, w: 4, d: 4, h: 6, color: "#c7d9c0" },
  { x: -13, z: 7, w: 3, d: 4, h: 4, color: "#ead8a8" },
  { x: 8, z: 7, w: 4, d: 4, h: 5, color: "#d2c4e5" },
  { x: 13, z: 7, w: 3, d: 4, h: 8, color: "#c4dbe2" },
];

function Building({ x, z, w, d, h, color }) {
  return (
    <mesh position={[x, h / 2, z]} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function SolarFarm() {
  return (
    <group position={[-12, 0, 13]}>
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((col) => (
          <group key={`${row}-${col}`} position={[col * 1.8, 0, row * 1.5]}>
            <mesh position={[0, 0.8, 0]} rotation={[-0.25, 0, 0]}>
              <boxGeometry args={[1.5, 0.12, 1.1]} />
              <meshStandardMaterial color="#1768aa" metalness={0.25} />
            </mesh>
            <mesh position={[0, 0.4, 0]}>
              <boxGeometry args={[0.1, 0.7, 0.1]} />
              <meshStandardMaterial color="#777777" />
            </mesh>
          </group>
        ))
      )}
    </group>
  );
}

function Substation() {
  return (
    <group position={[10, 0, -13]}>
      <mesh position={[0, 0.15, 0]} receiveShadow>
        <boxGeometry args={[7, 0.3, 5]} />
        <meshStandardMaterial color="#777777" />
      </mesh>
      {[[-2, -1], [0, -1], [2, -1], [-2, 1], [0, 1], [2, 1]].map(
        ([x, z], i) => (
          <mesh key={i} position={[x, 0.8, z]} castShadow>
            <boxGeometry args={[0.8, 1, 0.8]} />
            <meshStandardMaterial color={i % 2 ? "#d6a84f" : "#657c91"} />
          </mesh>
        )
      )}
    </group>
  );
}

function Chargers() {
  return (
    <group position={[10, 0, 10]}>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[i * 1.8, 0, 0]}>
          <mesh position={[0, 0.7, 0]} castShadow>
            <boxGeometry args={[0.45, 1.4, 0.35]} />
            <meshStandardMaterial color="#1976d2" />
          </mesh>
          <mesh position={[0, 1, 0.19]}>
            <boxGeometry args={[0.22, 0.18, 0.03]} />
            <meshStandardMaterial color="#a8f0d0" emissive="#22664b" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function City() {
  return (
    <>
      <ambientLight intensity={1.2} />
      <directionalLight
        position={[12, 20, 8]}
        intensity={2}
        castShadow
      />

      {/* Green ground and two crossing roads */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.12, 0]}>
        <planeGeometry args={[36, 36]} />
        <meshStandardMaterial color="#829b72" />
      </mesh>
      <mesh position={[0, -0.03, 0]}>
        <boxGeometry args={[36, 0.12, 3]} />
        <meshStandardMaterial color="#41464d" />
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[3, 0.14, 36]} />
        <meshStandardMaterial color="#41464d" />
      </mesh>

      {/* Road markings */}
      {[-15, -11, -7, -3, 3, 7, 11, 15].map((n) => (
        <mesh key={`h${n}`} position={[n, 0.05, 0]}>
          <boxGeometry args={[1.5, 0.02, 0.12]} />
          <meshStandardMaterial color="#f4f0d5" />
        </mesh>
      ))}
      {[-15, -11, -7, -3, 3, 7, 11, 15].map((n) => (
        <mesh key={`v${n}`} position={[0, 0.05, n]}>
          <boxGeometry args={[0.12, 0.02, 1.5]} />
          <meshStandardMaterial color="#f4f0d5" />
        </mesh>
      ))}

      {buildings.map((building, i) => (
        <Building key={i} {...building} />
      ))}

      <SolarFarm />
      <Substation />
      <Chargers />
    </>
  );
}

export default function App() {
  const metrics = useGridSimulation();

  return (
    <main style={{ position: "fixed", inset: 0, background: "#dce8e8" }}>
      <Canvas
        shadows
        camera={{ position: [27, 25, 27], fov: 45 }}
      >
        <City />
        <OrbitControls makeDefault />
      </Canvas>

      <div
        style={{
          position: "absolute",
          top: 20,
          left: 20,
          padding: "12px 16px",
          borderRadius: 10,
          background: "rgba(255,255,255,0.9)",
          color: "#18312b",
          fontFamily: "Arial, sans-serif",
          pointerEvents: "none",
        }}
      >
        <strong>Smart Grid Twin</strong>
        <div style={{ marginTop: 4, fontSize: 13 }}>
          Local city simulation
        </div>
      </div>

      <EnergyDashboard metrics={metrics} />
    </main>
  );
}