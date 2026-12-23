"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MEALS, TARGET } from "@/lib/sample-day";

type Props = { progress: RefObject<number>; running: boolean; onReady: () => void; onFail: () => void };

const CORAL = new THREE.Color("#ff4256");
const RING_OFF = new THREE.Color("#2b2b31");
const THALI_ANGLE = 2.42; // how far the plate turns so the thali on its back faces the viewer

const smooth = (p: number, from: number, to: number) => {
  const t = THREE.MathUtils.clamp((p - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
const lathe = (points: [number, number][], segments = 96) =>
  new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);

/** Raised lettering for the weight plate, drawn on a flat texture. */
function useLettering() {
  return useMemo(() => {
    const size = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 82px ${getComputedStyle(document.body).fontFamily}`;
    if ("fontStretch" in ctx) ctx.fontStretch = "expanded";
    const write = (text: string, centre: number) => {
      const radius = (size / 2) * 0.885;
      const spacing = 14;
      const widths = [...text].map((ch) => ctx.measureText(ch).width + spacing);
      let angle = centre - widths.reduce((a, b) => a + b, 0) / radius / 2;
      [...text].forEach((ch, i) => {
        angle += widths[i] / radius / 2;
        ctx.save();
        ctx.translate(size / 2, size / 2);
        ctx.rotate(angle);
        ctx.fillText(ch, 0, -radius);
        ctx.restore();
        angle += widths[i] / radius / 2;
      });
    };
    write("REPNEST", 0);
    write("25 KG", Math.PI);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, []);
}

function WeightPlate() {
  const lettering = useLettering();
  const [rubber, hub] = useMemo(() => [
    lathe([[0.6, 0.19], [0.74, 0.19], [0.82, 0.1], [1.52, 0.1], [1.62, 0.23], [2.13, 0.23], [2.22, 0.2], [2.25, 0.12], [2.25, -0.12], [2.18, -0.2], [0.3, -0.2]]),
    lathe([[0.25, -0.18], [0.25, 0.25], [0.29, 0.28], [0.52, 0.28], [0.6, 0.24], [0.6, 0.1]]),
  ], []);
  return (
    <group rotation-x={Math.PI / 2}>
      <mesh geometry={rubber}><meshStandardMaterial color="#f5283f" roughness={0.42} metalness={0.05} side={THREE.DoubleSide} /></mesh>
      <mesh geometry={hub}><meshStandardMaterial color="#d9dce2" roughness={0.24} metalness={1} side={THREE.DoubleSide} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.1}><circleGeometry args={[0.3, 32]} /><meshBasicMaterial color="#000" /></mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.236}><ringGeometry args={[1.62, 2.2, 96]} /><meshBasicMaterial map={lettering} transparent toneMapped={false} /></mesh>
      {[0, 1, 2].map((i) => (
        <group key={i} rotation-y={(i * Math.PI * 2) / 3 + Math.PI / 2} position-y={0.1} scale-y={0.12}>
          <mesh rotation-x={-Math.PI / 2} rotation-z={-0.42}><torusGeometry args={[1.17, 0.15, 20, 40, 0.84]} /><meshStandardMaterial color="#0a0a0b" roughness={0.6} /></mesh>
          {[-0.42, 0.42].map((a) => <mesh key={a} position={[1.17 * Math.cos(a), 0, 1.17 * Math.sin(a)]}><sphereGeometry args={[0.15, 20, 16]} /><meshStandardMaterial color="#0a0a0b" roughness={0.6} /></mesh>)}
        </group>
      ))}
    </group>
  );
}

type Shape = "herb" | "bean" | "cube" | "grain" | "spot";
const SHAPES: Record<Shape, () => THREE.BufferGeometry> = {
  herb: () => new THREE.SphereGeometry(0.028, 8, 6).scale(1.5, 0.35, 0.8),
  bean: () => new THREE.CapsuleGeometry(0.042, 0.06, 6, 12).rotateZ(Math.PI / 2),
  cube: () => new THREE.BoxGeometry(0.12, 0.1, 0.12),
  grain: () => new THREE.CapsuleGeometry(0.013, 0.05, 4, 8).rotateZ(Math.PI / 2),
  spot: () => new THREE.CylinderGeometry(0.05, 0.05, 0.004, 14).scale(1.2, 1, 0.8),
};

/** Scatters small pieces of food over a round surface, the same way every time. */
function Bits({ shape, count, color, radius, y, dome = 0.05, seed = 1 }: { shape: Shape; count: number; color: string; radius: number; y: number; dome?: number; seed?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => SHAPES[shape](), [shape]);
  useLayoutEffect(() => {
    let state = seed * 7919;
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
    random();
    const item = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const angle = i * 2.39996 + random() * 0.7;
      const far = Math.sqrt((i + 0.4) / count);
      item.position.set(Math.cos(angle) * far * radius, y + dome * Math.sqrt(1 - (far * 0.82) ** 2), Math.sin(angle) * far * radius);
      item.rotation.set(0, random() * Math.PI, shape === "spot" ? 0 : (random() - 0.5) * 0.5);
      item.scale.setScalar(0.8 + random() * 0.4);
      item.updateMatrix();
      ref.current!.setMatrixAt(i, item.matrix);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [count, dome, radius, seed, shape, y]);
  return <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false} castShadow><meshStandardMaterial color={color} roughness={0.55} /></instancedMesh>;
}

const FOODS: { color: string; dome: number; bits: { shape: Shape; count: number; color: string }[] }[] = [
  { color: "#e39a12", dome: 0.05, bits: [{ shape: "herb", count: 20, color: "#3f9a34" }] },
  { color: "#7a1d0d", dome: 0.05, bits: [{ shape: "bean", count: 24, color: "#4d0f08" }, { shape: "herb", count: 7, color: "#4ea83f" }] },
  { color: "#f6f0e0", dome: 0.04, bits: [{ shape: "herb", count: 8, color: "#4ea83f" }] },
  { color: "#f3ead2", dome: 0.13, bits: [{ shape: "grain", count: 150, color: "#fffdf5" }] },
  { color: "#28601f", dome: 0.05, bits: [{ shape: "cube", count: 10, color: "#fff3d6" }] },
];

function Thali({ progress }: { progress: RefObject<number> }) {
  const bowls = useRef<(THREE.Group | null)[]>([]);
  const arcs = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const rotis = useRef<THREE.Group>(null);
  const [tray, bowl] = useMemo(() => [
    lathe([[0, 0], [1.98, 0], [2.06, 0.06], [2.12, 0.2], [2.17, 0.22], [2.2, 0.19], [2.13, 0.02], [2.02, -0.06], [0, -0.06]]),
    lathe([[0, 0], [0.29, 0], [0.4, 0.14], [0.45, 0.33], [0.485, 0.35], [0.47, 0.37], [0.43, 0.34], [0.38, 0.16], [0.27, 0.04], [0, 0.04]], 56),
  ], []);
  const layout = useMemo(() => {
    let at = -Math.PI / 2;
    return MEALS.map((meal) => {
      const length = (meal.kcal / TARGET.kcal) * Math.PI * 2;
      const start = at;
      at += length;
      const middle = start + length / 2;
      return { start, length, x: Math.cos(middle) * 1.3, z: Math.sin(middle) * 1.3 };
    });
  }, []);

  useFrame(() => {
    const p = progress.current;
    layout.forEach((spot, i) => {
      const t = THREE.MathUtils.clamp((p - (0.5 + i * 0.075)) / 0.13, 0, 1);
      const ease = 1 - (1 - t) ** 3;
      const group = bowls.current[i];
      if (group) {
        group.visible = t > 0;
        group.position.set(spot.x, (1 - ease) * 2.4, spot.z);
        group.scale.setScalar(Math.min(1, t * 3.5) || 0.001);
        group.rotation.y = (1 - ease) * 1.6;
      }
      arcs.current[i]?.color.lerpColors(RING_OFF, CORAL, smooth(t, 0.7, 1));
    });
    if (rotis.current) {
      const t = smooth(p, 0.42, 0.56);
      rotis.current.visible = t > 0;
      rotis.current.position.y = (1 - t) * 1.4;
      rotis.current.scale.setScalar(Math.max(0.001, t));
    }
  });

  return (
    <group rotation-x={-Math.PI / 2} position-z={-0.24}>
      <mesh geometry={tray} receiveShadow><meshStandardMaterial color="#c9ccd3" roughness={0.3} metalness={1} side={THREE.DoubleSide} /></mesh>
      {layout.map((spot, i) => (
        <mesh key={i} rotation-x={Math.PI / 2} rotation-z={spot.start + 0.045} position-y={0.05}>
          <torusGeometry args={[1.9, 0.055, 14, 64, spot.length - 0.09]} />
          <meshStandardMaterial ref={(m) => { arcs.current[i] = m; }} color={RING_OFF} roughness={0.4} />
        </mesh>
      ))}
      <group ref={rotis}>
        {[[0.03, 0.02, 0.7], [-0.05, 0.06, 0.68]].map(([x, y, r], i) => (
          <group key={i} position={[x, y, -x]}>
            <mesh castShadow receiveShadow position-y={0.02}><cylinderGeometry args={[r, r, 0.03, 56]} /><meshStandardMaterial color="#dda75f" roughness={0.85} /></mesh>
            {i === 1 && <Bits shape="spot" count={26} color="#b5773a" radius={0.6} y={0.036} dome={0} seed={5} />}
          </group>
        ))}
      </group>
      {FOODS.map((food, i) => (
        <group key={i} ref={(g) => { bowls.current[i] = g; }} visible={false}>
          <mesh geometry={bowl} castShadow receiveShadow><meshStandardMaterial color="#dfe2e8" roughness={0.2} metalness={1} side={THREE.DoubleSide} /></mesh>
          <mesh position-y={0.27} scale={[0.425, food.dome, 0.425]} receiveShadow><sphereGeometry args={[1, 36, 18]} /><meshStandardMaterial color={food.color} roughness={0.38} /></mesh>
          {food.bits.map((bit, n) => <Bits key={n} {...bit} radius={0.35} y={0.275} dome={food.dome} seed={i * 3 + n + 1} />)}
        </group>
      ))}
    </group>
  );
}

function Stage({ progress, onReady }: { progress: RefObject<number>; onReady: () => void }) {
  const { gl, scene, camera, size } = useThree();
  const whole = useRef<THREE.Group>(null);
  const plate = useRef<THREE.Group>(null);
  const eased = useRef(progress.current);
  const frames = useRef(0);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.55;
    return () => { scene.environment = null; target.dispose(); pmrem.dispose(); };
  }, [gl, scene]);

  useEffect(() => {
    camera.position.set(0, 0, 9.2 * Math.max(1, size.height / size.width));
    camera.updateProjectionMatrix();
  }, [camera, size]);

  useFrame(({ clock }, delta) => {
    eased.current = THREE.MathUtils.damp(eased.current, progress.current, 9, Math.min(delta, 0.1));
    const p = eased.current;
    const turn = smooth(p, 0.06, 0.56);
    const time = clock.elapsedTime;
    if (whole.current) {
      whole.current.rotation.x = -0.16 + turn * (THALI_ANGLE + 0.16);
      whole.current.rotation.y = (-0.5 + Math.sin(time * 0.6) * 0.14) * (1 - turn);
    }
    if (plate.current) {
      plate.current.rotation.z = -time * 0.12;
      plate.current.scale.setScalar(1 - 0.12 * smooth(p, 0.24, 0.32));
    }
    if (++frames.current === 2) onReady();
  });

  return (
    <>
      <directionalLight position={[-3, 7, 6]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} shadow-normalBias={0.03} />
      <directionalLight position={[5, -1, 4]} intensity={0.7} color="#ffd9c9" />
      <group ref={whole}>
        <group ref={plate}><WeightPlate /></group>
        <Thali progress={eased} />
      </group>
    </>
  );
}

export default function PlateScene({ progress, running, onReady, onFail }: Props) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.75]}
      frameloop={running ? "always" : "never"}
      camera={{ fov: 32, position: [0, 0, 9.2] }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping }}
      onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", onFail, { once: true })}
    >
      <Stage progress={progress} onReady={onReady} />
    </Canvas>
  );
}
