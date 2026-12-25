/**
 * The 3D shelf in the home page's hero. The page works without it: the frame
 * shows the same story as text and a bar until this file has loaded, and keeps
 * doing so where WebGL isn't available.
 */
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DynamicDrawUsage,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { CAPACITY, DAYS, REORDER_POINT, describe, simulate, type Mode } from "./shelf-sim";

const COLUMNS = 6;
const DEPTH = 2;
const LEVELS = CAPACITY / (COLUMNS * DEPTH);
const BOX = { w: 0.6, h: 0.52, d: 0.56 };
const GAP = 0.09;
const LEVEL_H = 0.86;
const RACK_W = COLUMNS * (BOX.w + GAP) + GAP;
const RACK_D = DEPTH * (BOX.d + 0.05) + 0.1;

/** Where unit `i` stands: shelves fill from the bottom, back row first. */
function slot(i: number): Vector3 {
  const level = Math.floor(i / (COLUMNS * DEPTH));
  const onLevel = i % (COLUMNS * DEPTH);
  const row = Math.floor(onLevel / COLUMNS);
  const column = onLevel % COLUMNS;
  return new Vector3(
    -RACK_W / 2 + GAP + BOX.w / 2 + column * (BOX.w + GAP),
    0.24 + level * LEVEL_H + BOX.h / 2,
    -RACK_D / 2 + 0.05 + BOX.d / 2 + row * (BOX.d + 0.05),
  );
}

/** Cardboard with a tape strip and a label, drawn once. */
function boxTexture(): CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#c79a63";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i += 1) {
    g.fillStyle = i % 2 ? "rgba(120,80,40,.05)" : "rgba(255,235,200,.06)";
    g.fillRect(0, (i * 53) % size, size, 2);
  }
  g.fillStyle = "rgba(240,222,190,.75)";
  g.fillRect(size * 0.42, 0, size * 0.16, size);
  g.fillStyle = "#fbf9f3";
  g.fillRect(size * 0.54, size * 0.52, size * 0.36, size * 0.34);
  g.fillStyle = "#1d2a21";
  for (let i = 0; i < 9; i += 1) g.fillRect(size * (0.58 + i * 0.032), size * 0.57, i % 3 ? 3 : 6, size * 0.15);
  g.fillStyle = "#0f5c43";
  g.fillRect(size * 0.58, size * 0.77, size * 0.2, size * 0.04);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function rack(): Group {
  const group = new Group();
  const steel = new MeshStandardMaterial({ color: "#0f5c43", roughness: 0.55, metalness: 0.25 });
  const board = new MeshStandardMaterial({ color: "#d9c9a6", roughness: 0.85 });
  const height = LEVELS * LEVEL_H + 0.3;
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const post = new Mesh(new BoxGeometry(0.09, height, 0.09), steel);
      post.position.set(x * (RACK_W / 2 + 0.05), height / 2, z * (RACK_D / 2));
      post.castShadow = true;
      group.add(post);
    }
    for (let i = 0; i < 3; i += 1) {
      const brace = new Mesh(new BoxGeometry(0.04, 0.04, RACK_D * 1.28), steel);
      brace.position.set(x * (RACK_W / 2 + 0.05), 0.75 + i * 1.05, 0);
      brace.rotation.x = i % 2 ? 0.7 : -0.7;
      group.add(brace);
    }
  }
  for (let level = 0; level < LEVELS; level += 1) {
    const y = 0.2 + level * LEVEL_H;
    const shelf = new Mesh(new BoxGeometry(RACK_W + 0.02, 0.07, RACK_D + 0.04), board);
    shelf.position.y = y;
    shelf.castShadow = shelf.receiveShadow = true;
    const beam = new Mesh(new BoxGeometry(RACK_W + 0.1, 0.12, 0.05), steel);
    beam.position.set(0, y, RACK_D / 2 + 0.04);
    beam.castShadow = true;
    group.add(shelf, beam);
  }
  return group;
}

function truck(): { group: Group; wheels: Mesh[] } {
  const group = new Group();
  const paint = new MeshStandardMaterial({ color: "#0f5c43", roughness: 0.4, metalness: 0.1 });
  const body = new MeshStandardMaterial({ color: "#fbf9f3", roughness: 0.7 });
  const dark = new MeshStandardMaterial({ color: "#1d2a21", roughness: 0.6 });
  const glass = new MeshStandardMaterial({ color: "#a9c7bd", roughness: 0.15, metalness: 0.2 });
  const add = (geometry: BoxGeometry | RoundedBoxGeometry, material: MeshStandardMaterial, x: number, y: number, z = 0) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
  };
  add(new RoundedBoxGeometry(1.5, 0.86, 0.8, 3, 0.05), body, -0.32, 0.68);
  add(new BoxGeometry(1.5, 0.1, 0.81), paint, -0.32, 0.42);
  add(new RoundedBoxGeometry(0.62, 0.68, 0.76, 3, 0.1), paint, 0.78, 0.56);
  add(new BoxGeometry(0.04, 0.26, 0.6), glass, 1.08, 0.7);
  add(new BoxGeometry(2.1, 0.1, 0.6), dark, 0.02, 0.23);
  const wheels: Mesh[] = [];
  const tyre = new CylinderGeometry(0.19, 0.19, 0.12, 20).rotateX(Math.PI / 2);
  for (const x of [-0.75, 0.72]) {
    for (const z of [-0.36, 0.36]) {
      const wheel = new Mesh(tyre, dark);
      wheel.position.set(x, 0.19, z);
      wheel.castShadow = true;
      wheels.push(wheel);
      group.add(wheel);
    }
  }
  return { group, wheels };
}

interface Unit {
  /** 0 = gone, 1 = on the shelf. */
  shown: number;
  target: number;
  delay: number;
  arriving: boolean;
}

const ease = (t: number) => 1 - (1 - t) ** 3;
const bounce = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

function createScene(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  const world = new Group();
  scene.add(world);

  const sky = new HemisphereLight("#fffaf0", "#b8ab8e", 1.5);
  const sun = new DirectionalLight("#fff1d6", 2.6);
  sun.position.set(4.5, 8, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4, near: 1, far: 24 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  scene.add(sky, sun);

  const floor = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.2 }));
  floor.receiveShadow = true;
  world.add(floor, rack());

  const boxes = new InstancedMesh(new RoundedBoxGeometry(BOX.w, BOX.h, BOX.d, 2, 0.025), new MeshStandardMaterial({ map: boxTexture(), roughness: 0.9 }), CAPACITY);
  boxes.instanceMatrix.setUsage(DynamicDrawUsage);
  boxes.castShadow = boxes.receiveShadow = true;
  for (let i = 0; i < CAPACITY; i += 1) {
    // No two boxes are quite the same shade.
    boxes.setColorAt(i, new Color().setHSL(0.09, 0.25, 0.86 + ((i * 37) % 13) / 100));
  }
  world.add(boxes);

  // The reorder point: 24 units fill the two lower shelves, so the line sits on top of them.
  const lineMaterial = new MeshStandardMaterial({ color: "#d2691e", emissive: "#a2521a", emissiveIntensity: 0.5, roughness: 0.4 });
  const line = new Mesh(new BoxGeometry(RACK_W + 0.7, 0.045, 0.045), lineMaterial);
  line.position.set(0, 0.2 + (REORDER_POINT / (COLUMNS * DEPTH)) * LEVEL_H - 0.12, RACK_D / 2 + 0.12);
  world.add(line);

  const van = truck();
  van.group.position.set(-20, 0, RACK_D / 2 + 1.35);
  world.add(van.group);

  const units: Unit[] = Array.from({ length: CAPACITY }, () => ({ shown: 0, target: 0, delay: 0, arriving: false }));
  const slots = units.map((_, i) => slot(i));
  let vanX = -20;
  let vanTarget = -20;
  let alarm = 0;
  let alarmTarget = 0;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };

  const matrix = new Matrix4();
  const position = new Vector3();
  const scale = new Vector3();
  const quaternion = new Quaternion();
  const up = new Vector3(0, 1, 0);

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole rack and the road in view, however narrow the frame is.
    const distance = Math.max(9.4, 12.6 / Math.max(0.6, camera.aspect));
    camera.position.set(distance * 0.42, distance * 0.36, distance * 0.86);
    camera.lookAt(-0.05, 1.6, 0.35);
    camera.updateProjectionMatrix();
  }

  /** Move everything `dt` seconds on. Returns false once nothing moves any more. */
  function step(dt: number): boolean {
    let moving = false;
    units.forEach((unit, i) => {
      if (unit.shown !== unit.target) {
        moving = true;
        if (unit.delay > 0) unit.delay -= dt;
        else {
          const change = dt * (unit.arriving ? 2.2 : 3);
          unit.shown = unit.target > unit.shown ? Math.min(1, unit.shown + change) : Math.max(0, unit.shown - change);
        }
      }
      const t = unit.shown;
      position.copy(slots[i]);
      quaternion.identity();
      if (t <= 0) scale.setScalar(0.0001);
      else if (t >= 1) scale.setScalar(1);
      else if (unit.arriving) {
        position.y += (1 - ease(t)) * 0.9;
        position.z += (1 - ease(t)) * 0.8;
        scale.setScalar(Math.max(0.0001, bounce(t)));
      } else {
        // Sold: it slides off the front and shrinks away.
        const gone = 1 - t;
        position.z += gone * 1.1;
        position.y -= gone * gone * 0.5;
        quaternion.setFromAxisAngle(up, gone * 0.7);
        scale.setScalar(Math.max(0.0001, 1 - gone * gone));
      }
      boxes.setMatrixAt(i, matrix.compose(position, quaternion, scale));
    });
    boxes.instanceMatrix.needsUpdate = true;

    const drive = (vanTarget - vanX) * Math.min(1, dt * 4);
    if (Math.abs(vanTarget - vanX) > 0.004) {
      moving = true;
      vanX += drive;
      van.group.position.x = vanX;
      van.wheels.forEach((wheel) => (wheel.rotation.z -= drive / 0.19));
    }
    alarm += (alarmTarget - alarm) * Math.min(1, dt * 5);
    lineMaterial.emissiveIntensity = 0.5 + alarm * 1.6;
    if (Math.abs(alarmTarget - alarm) > 0.01) moving = true;

    look.x += (look.tx - look.x) * Math.min(1, dt * 5);
    look.y += (look.ty - look.y) * Math.min(1, dt * 5);
    if (Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) > 0.002) moving = true;
    world.rotation.set(look.y * 0.06, look.x * 0.22, 0);
    renderer.render(scene, camera);
    return moving;
  }

  return {
    resize,
    step,
    look(x: number, y: number) {
      look.tx = x;
      look.ty = y;
    },
    show(stock: number, delivery: number | null, options: { arrived: boolean; ordered: boolean; instant: boolean }) {
      units.forEach((unit, i) => {
        const target = i < stock ? 1 : 0;
        if (target === unit.target && !options.instant) return;
        unit.arriving = target === 1;
        unit.target = target;
        unit.delay = options.instant ? 0 : target === 1 ? ((i % 12) + Math.floor(i / 12) * 4) * 0.03 : ((CAPACITY - i) % 6) * 0.05;
        if (options.instant) unit.shown = target;
      });
      // The van drives in from the left and leaves to the right once it is unloaded.
      vanTarget = options.arrived ? 0.6 : delivery === null ? (vanX > -1 ? 14 : -20) : -9 + delivery * 8.6;
      if (delivery !== null && vanX > 6) vanX = -20;
      if (options.instant) vanX = vanTarget;
      if (options.instant) van.group.position.x = vanX;
      alarmTarget = options.ordered || (stock <= REORDER_POINT && delivery === null && !options.arrived) ? 1 : 0;
    },
  };
}

function start(root: HTMLElement) {
  const canvas = root.querySelector("canvas")!;
  const slider = root.querySelector<HTMLInputElement>("[data-shelf=day]")!;
  const text = root.querySelector<HTMLElement>("[data-shelf=text]")!;
  const dayLabel = root.querySelector<HTMLElement>("[data-shelf=label]")!;
  const play = root.querySelector<HTMLButtonElement>("[data-shelf=play]")!;
  const modes = [...root.querySelectorAll<HTMLButtonElement>("[data-mode]")];
  const stillPlease = window.matchMedia("(prefers-reduced-motion: reduce)");

  let mode: Mode = "forelark";
  let days = simulate(mode);
  let index = 0;
  let playing = false;
  let visible = true;
  let scene: ReturnType<typeof createScene> | null = null;
  try {
    scene = createScene(canvas);
    root.classList.add("has-3d");
  } catch {
    // No WebGL: the bar and the sentence tell the same story.
  }

  const draw = (instant = false) => {
    const day = days[index];
    slider.value = String(index);
    slider.setAttribute("aria-valuetext", `Day ${index}, ${day.stock} left`);
    dayLabel.textContent = `Day ${index}`;
    text.textContent = describe(days, index, mode);
    root.style.setProperty("--stock", String(day.stock / CAPACITY));
    root.classList.toggle("is-out", day.stock === 0);
    scene?.show(day.stock, day.delivery, { arrived: day.arrived, ordered: day.ordered, instant: instant || stillPlease.matches });
    wake();
  };

  let frame = 0;
  let last = 0;
  let sinceDay = 0;
  function wake() {
    if (!frame && visible) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame = 0;
    if (playing) {
      sinceDay += dt;
      // Days worth reading stay longer.
      const day = days[index];
      const wait = index === DAYS ? 2.6 : day.ordered || day.arrived ? 2.4 : day.stock === 0 ? 0.9 : 0.5;
      if (sinceDay >= wait) {
        sinceDay = 0;
        index = index === DAYS ? 0 : index + 1;
        draw(index === 0);
      }
    }
    const moving = scene?.step(dt) ?? false;
    if (visible && (moving || playing)) frame = requestAnimationFrame(tick);
  }

  const setPlaying = (next: boolean) => {
    playing = next;
    play.setAttribute("aria-label", next ? "Pause" : "Play the 30 days");
    play.dataset.state = next ? "playing" : "paused";
    // While it plays by itself, a screen reader shouldn't announce every day.
    text.setAttribute("aria-live", next ? "off" : "polite");
    wake();
  };
  play.addEventListener("click", () => {
    if (!playing && index === DAYS) index = 0;
    setPlaying(!playing);
    draw();
  });
  slider.addEventListener("input", () => {
    setPlaying(false);
    index = Number(slider.value);
    draw();
  });
  for (const button of modes) {
    button.addEventListener("click", () => {
      mode = button.dataset.mode as Mode;
      days = simulate(mode);
      modes.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
      index = 0;
      sinceDay = 0;
      draw(true);
      setPlaying(!stillPlease.matches);
    });
  }
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || stillPlease.matches) return;
    const box = canvas.getBoundingClientRect();
    scene?.look(((event.clientX - box.left) / box.width) * 2 - 1, ((event.clientY - box.top) / box.height) * 2 - 1);
    wake();
  });
  canvas.addEventListener("pointerleave", () => {
    scene?.look(0, 0);
    wake();
  });
  new ResizeObserver(() => {
    scene?.resize();
    wake();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    wake();
  }).observe(root);

  root.classList.add("is-ready");
  scene?.resize();
  draw(true);
  setPlaying(!stillPlease.matches);
}

const root = document.getElementById("shelf");
if (root) start(root);
