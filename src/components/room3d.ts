import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Placement } from "../core/types";
import { furnitureParts } from "./furnitureParts";

/**
 * 메인 방의 3D 그림 (009). three.js는 이 파일에서만 쓰고, RoomCanvas가 필요할 때 불러온다.
 * 좌표는 격자 x → x, 격자 y → z, 높이 → y. 화면이 바뀔 때만 다시 그린다
 */
export type View = { x: number; y: number; w: number; h: number }; // SVG viewBox
export type RoomScene = {
  view: View;
  floor: { w: number; h: number };
  furniture: (Placement & { slots: number })[]; // slots는 나눈 단 수
  grid: boolean; // 꾸미기 중에만 바닥 격자
};

export const WALL = 3.9; // 벽 높이 (칸)
const THICK = 0.24; // 벽 두께

/** SVG viewBox와 정확히 겹치는 카메라. core/iso.ts의 project와 같은 각도다 */
export function cameraFor({ x, y, w, h }: View) {
  const k = Math.sqrt(2 / 3); // project의 1칸이 카메라에서 차지하는 길이
  const camera = new THREE.OrthographicCamera(
    x * k,
    (x + w) * k,
    -y * k,
    -(y + h) * k,
    0.1,
    200,
  );
  camera.position.set(50, 50, 50);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}

// ponytail: 모양과 재질을 지우지 않고 다시 쓴다. 크기 조합이 많아져 메모리가 늘면 오래된 것부터 지운다
const geometries = new Map<string, THREE.BufferGeometry>();
const materials = new Map<string, THREE.Material>();
function cached<T>(map: Map<string, T>, key: string, make: () => T): T {
  let value = map.get(key);
  if (!value) map.set(key, (value = make()));
  return value;
}
const paint = (color: string) =>
  cached(
    materials,
    color,
    () => new THREE.MeshStandardMaterial({ color, roughness: 0.75 }),
  );

/** 모서리가 살짝 둥근 상자. x·y·z는 가장 작은 모서리 */
type Box = (
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r?: number,
) => void;
const boxIn =
  (parent: THREE.Object3D): Box =>
  (color, x, y, z, w, h, d, r = 0.035) => {
    const geometry = cached(
      geometries,
      [w, h, d, r].map((n) => n.toFixed(3)).join(),
      () =>
        new RoundedBoxGeometry(
          w,
          h,
          d,
          2,
          Math.min(r, w / 2.1, h / 2.1, d / 2.1),
        ),
    );
    const mesh = new THREE.Mesh(geometry, paint(color));
    mesh.position.set(x + w / 2, y + h / 2, z + d / 2);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  };

/** 마루. 널빤지마다 밝기를 조금씩 달리하고 하나로 합쳐 한 번에 그린다 */
const planks = (w: number, h: number) =>
  cached(geometries, `floor ${w},${h}`, () => {
    const parts: THREE.BufferGeometry[] = [];
    for (let row = 0; row < h * 2; row++) {
      let x = 0;
      for (let i = 0; x < w; i++) {
        const rest = w - x;
        const wanted = [1.3, 2.7, 2, 2.4][(row * 3 + i) % 4];
        const len = rest - wanted < 0.6 ? rest : wanted; // 짧은 조각을 남기지 않는다
        const g = new RoundedBoxGeometry(len - 0.016, 0.1, 0.484, 1, 0.018);
        g.translate(x + len / 2, -0.05, row / 2 + 0.25);
        const c = new THREE.Color("#b58a68").offsetHSL(
          0,
          0,
          (((row * 7 + i * 5) % 6) - 2.5) * 0.011,
        );
        const n = g.attributes.position.count;
        g.setAttribute(
          "color",
          new THREE.Float32BufferAttribute(
            Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(),
            3,
          ),
        );
        parts.push(g);
        x += len;
      }
    }
    return mergeGeometries(parts);
  });

function addRoom(scene: THREE.Object3D, w: number, h: number, grid: boolean) {
  const box = boxIn(scene);
  const [left, right, beam] = ["#f6eee0", "#9dab87", "#cfa57c"];
  box("#e6dac4", -THICK, -0.36, -THICK, w + THICK, 0.27, h + THICK);
  box(left, -THICK, -0.1, -THICK, THICK, WALL + 0.1, h + THICK, 0.02);
  box(right, 0, -0.1, -THICK, w, WALL + 0.1, THICK, 0.02);
  box(
    beam,
    -THICK - 0.05,
    WALL,
    -THICK - 0.05,
    THICK + 0.1,
    0.18,
    h + THICK + 0.1,
  );
  box(
    beam,
    -THICK - 0.05,
    WALL,
    -THICK - 0.05,
    w + THICK + 0.1,
    0.18,
    THICK + 0.1,
  );
  box(beam, 0, 0, 0, 0.05, 0.18, h, 0.02); // 걸레받이
  box(beam, 0, 0, 0, w, 0.18, 0.05, 0.02);

  const floor = new THREE.Mesh(
    planks(w, h),
    cached(
      materials,
      "floor",
      () =>
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }),
    ),
  );
  floor.receiveShadow = true;
  scene.add(floor);

  if (!grid) return;
  const line = cached(
    materials,
    "grid",
    () =>
      new THREE.MeshBasicMaterial({
        color: "#fff",
        transparent: true,
        opacity: 0.55,
      }),
  );
  const addLine = (x: number, z: number, lw: number, ld: number) => {
    const mesh = new THREE.Mesh(
      cached(
        geometries,
        `line ${lw},${ld}`,
        () => new THREE.BoxGeometry(lw, 0.004, ld),
      ),
      line,
    );
    mesh.position.set(x, 0.004, z);
    scene.add(mesh);
  };
  for (let x = 1; x < w; x++) addLine(x, h / 2, 0.03, h);
  for (let z = 1; z < h; z++) addLine(w / 2, z, w, 0.03);
}

const isDark = () => {
  const { theme } = document.documentElement.dataset;
  return theme
    ? theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
};

/** 한 방향 조명. 다크 모드는 방만 눈부시지 않게 어둡게 한다 */
function addLight(scene: THREE.Object3D, w: number, h: number) {
  const dim = isDark() ? 0.62 : 1;
  scene.add(new THREE.HemisphereLight("#fffaf0", "#c4ab90", 1.85 * dim));
  const sun = new THREE.DirectionalLight("#fff3e0", 2.1 * dim);
  sun.target.position.set(w / 2, 0, h / 2);
  sun.position.set(w / 2 + 12.4, 22, h / 2 + 15);
  const r = Math.hypot(w, h, WALL) / 2 + 1;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r });
  sun.shadow.camera.far = 60;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.castShadow = true;
  scene.add(sun, sun.target);
  return () => sun.dispose();
}

// 브라우저가 만들 수 있는 WebGL 화면 수가 적고 만들 때 느려서, 하나를 만들어 방을 바꿔도 계속 쓴다
let shared: THREE.WebGLRenderer | null = null;
function getRenderer() {
  if (shared) return shared;
  shared = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  shared.shadowMap.enabled = true;
  shared.shadowMap.type = THREE.PCFShadowMap;
  shared.domElement.className = "size-full object-contain";
  return shared;
}

/** host 안에 방을 그린다. 크기·다크 모드가 바뀌면 다시 그린다. 돌려준 함수로 멈춘다 */
export function showRoom(host: HTMLElement, room: RoomScene) {
  const renderer = getRenderer(); // WebGL을 쓸 수 없으면 여기서 오류가 난다
  const canvas = renderer.domElement;
  const camera = cameraFor(room.view);

  function draw() {
    // 칸이 차지하는 실제 크기에 맞춘다. 화소 배율은 느려지지 않게 2까지만
    const style = getComputedStyle(host);
    const fit = Math.min(
      (host.clientWidth - 2 * parseFloat(style.paddingLeft)) / room.view.w,
      (host.clientHeight - 2 * parseFloat(style.paddingTop)) / room.view.h,
    );
    if (!(fit > 0)) return;
    const scale = fit * Math.min(devicePixelRatio, 2);
    renderer.setSize(
      Math.round(room.view.w * scale),
      Math.round(room.view.h * scale),
      false,
    );
    const scene = new THREE.Scene();
    addRoom(scene, room.floor.w, room.floor.h, room.grid);
    const box = boxIn(scene);
    for (const p of room.furniture)
      for (const { color, x, y, z, w, h, d, r } of furnitureParts(p, p.slots))
        box(color, x, y, z, w, h, d, r);
    const disposeLight = addLight(scene, room.floor.w, room.floor.h);
    renderer.render(scene, camera);
    disposeLight();
  }

  if (canvas.parentElement !== host) host.replaceChildren(canvas);
  const resize = new ResizeObserver(draw); // 시작할 때도 한 번 불린다
  resize.observe(host);
  const dark = matchMedia("(prefers-color-scheme: dark)");
  dark.addEventListener("change", draw);
  canvas.addEventListener("webglcontextrestored", draw); // 앱이 뒤에 있다 돌아왔을 때
  return () => {
    resize.disconnect();
    dark.removeEventListener("change", draw);
    canvas.removeEventListener("webglcontextrestored", draw);
  };
}
