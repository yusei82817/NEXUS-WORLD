import * as THREE from "three";

const DATA_URL = "https://raw.githubusercontent.com/winterwang/japan-map/master/japan_s8.topojson";
const CENTER_LON = 138;
const CENTER_LAT = 36.2;
const KM_PER_LON = 90.2;
const KM_PER_LAT = 111.0;
const $ = (id) => document.getElementById(id);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#91b9c6");
scene.fog = new THREE.FogExp2("#a9c8c8", 0.00011);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 12000);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
$("game").appendChild(renderer.domElement);

const clock = new THREE.Clock();
const keys = new Set();
let topology, player, yaw = 0.35, pitch = -0.38, locked = false, running = false;
let cameraDistance = 0.055;
let mapReady = false;
let minimapCanvas, minimapCtx, minimapBounds, minimapFeatures;

function project(lon, lat) {
  return {
    x: (lon - CENTER_LON) * KM_PER_LON,
    z: -(lat - CENTER_LAT) * KM_PER_LAT
  };
}

function relief(x, z) {
  // Provisional broad-scale relief. Replace with GSI/DEM elevation tiles in the terrain pass.
  const spine = Math.exp(-Math.pow((x + 75 + z * 0.12) / 95, 2));
  const central = Math.exp(-Math.pow((x + 15 + z * 0.05) / 52, 2));
  const west = Math.exp(-Math.pow((x - 180 - z * 0.08) / 75, 2));
  const grain = Math.sin(x * 0.021) * Math.cos(z * 0.018) * 0.12;
  return Math.max(0, (spine * 0.8 + central * 1.25 + west * 0.55) * 1.15 + grain);
}

function decodeTopology(data) {
  const { scale, translate } = data.transform;
  const decoded = data.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => {
      x += dx; y += dy;
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
    });
  });
  const getArc = (index) => {
    const arc = decoded[index < 0 ? ~index : index];
    return index < 0 ? [...arc].reverse() : arc;
  };
  const geometries = data.objects.japan.geometries;
  const features = [];
  for (const geometry of geometries) {
    const polygons = geometry.type === "Polygon" ? [geometry.arcs] : geometry.arcs;
    for (const polygon of polygons) {
      const rings = polygon.map((ring) => {
        const points = [];
        for (const arcIndex of ring) {
          const arc = getArc(arcIndex);
          points.push(...(points.length ? arc.slice(1) : arc));
        }
        return points;
      });
      features.push({ name: geometry.properties.name_local || geometry.properties.name, rings, properties: geometry.properties });
    }
  }
  return features;
}

function createLand(features) {
  const landMaterial = new THREE.MeshStandardMaterial({ color: "#72916e", roughness: 1, metalness: 0 });
  const borderMaterial = new THREE.LineBasicMaterial({ color: "#d8d1b7", transparent: true, opacity: 0.56 });
  const outlineMaterial = new THREE.LineBasicMaterial({ color: "#f1e4c2", transparent: true, opacity: 0.9 });
  for (const feature of features) {
    const outer = feature.rings[0];
    if (!outer || outer.length < 4) continue;
    const toShapePoint = ([lon, lat]) => {
      const p = project(lon, lat);
      return new THREE.Vector2(p.x, -p.z);
    };
    const shape = new THREE.Shape(outer.map(toShapePoint));
    for (const hole of feature.rings.slice(1)) {
      if (hole.length > 3) shape.holes.push(new THREE.Path(hole.map(toShapePoint)));
    }
    const geometry = new THREE.ShapeGeometry(shape, 1);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i), z = positions.getZ(i);
      positions.setY(i, 0.01 + relief(x, z));
    }
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, landMaterial);
    mesh.receiveShadow = true;
    scene.add(mesh);

    for (let r = 0; r < feature.rings.length; r++) {
      const ring = feature.rings[r];
      const points = ring.map(([lon, lat]) => {
        const p = project(lon, lat);
        return new THREE.Vector3(p.x, 0.015 + relief(p.x, p.z), p.z);
      });
      if (points.length > 2) {
        points.push(points[0].clone());
        scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), r === 0 ? outlineMaterial : borderMaterial));
      }
    }
  }
}

function makeSea() {
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(5200, 5200, 1, 1),
    new THREE.MeshStandardMaterial({ color: "#2b7889", roughness: 0.38, metalness: 0.12 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.02;
  scene.add(sea);
}

function addLabel(text, lon, lat, color = "#fff4d8") {
  const p = project(lon, lat);
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.font = "bold 46px 'Noto Sans JP', sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 8; ctx.strokeStyle = "rgba(8,24,29,.78)";
  ctx.strokeText(text, 256, 64);
  ctx.fillStyle = color; ctx.fillText(text, 256, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.position.set(p.x, relief(p.x, p.z) + 0.016, p.z);
  sprite.scale.set(0.055, 0.014, 1);
  scene.add(sprite);
}

function addCityDot(name, lon, lat, major = false) {
  const p = project(lon, lat);
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(major ? 0.0015 : 0.0009, 8, 6),
    new THREE.MeshBasicMaterial({ color: major ? "#f4d79a" : "#d8f2df" })
  );
  dot.position.set(p.x, relief(p.x, p.z) + 0.002, p.z);
  scene.add(dot);
  addLabel(name, lon, lat, major ? "#ffe5aa" : "#e5f2e8");
}

function makeCities() {
  [
    ["札幌",141.3545,43.0618,true],["青森",140.7406,40.8244],["仙台",140.8719,38.2682,true],
    ["東京",139.6917,35.6895,true],["横浜",139.6380,35.4437],["新潟",139.0232,37.9026],
    ["長野",138.1810,36.6513],["金沢",136.6562,36.5613],["静岡",138.3831,34.9756,true],
    ["焼津",138.3230,34.8669],["名古屋",136.9066,35.1815,true],["京都",135.7681,35.0116],
    ["大阪",135.5023,34.6937,true],["広島",132.4553,34.3853],["高松",134.0434,34.3428],
    ["福岡",130.4017,33.5902,true],["熊本",130.7079,32.8031],["鹿児島",130.5571,31.5966],
    ["那覇",127.6809,26.2124,true]
  ].forEach(([name, lon, lat, major]) => addCityDot(name, lon, lat, !!major));
}


function setupMinimap(features) {
  minimapCanvas = $("minimapCanvas");
  if (!minimapCanvas) return;
  const cssWidth = 220, cssHeight = 166, dpr = Math.min(window.devicePixelRatio || 1, 2);
  minimapCanvas.width = Math.round(cssWidth * dpr);
  minimapCanvas.height = Math.round(cssHeight * dpr);
  minimapCanvas.style.width = cssWidth + "px";
  minimapCanvas.style.height = cssHeight + "px";
  minimapCtx = minimapCanvas.getContext("2d");
  minimapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  minimapFeatures = features;

  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const feature of features) for (const ring of feature.rings) for (const [lon, lat] of ring) {
    minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
    minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
  }
  const pad = 9;
  const scale = Math.min((cssWidth - pad * 2) / (maxLon - minLon), (cssHeight - pad * 2) / (maxLat - minLat));
  const mapWidth = (maxLon - minLon) * scale, mapHeight = (maxLat - minLat) * scale;
  minimapBounds = {
    minLon, maxLat, scale,
    offsetX: (cssWidth - mapWidth) / 2,
    offsetY: (cssHeight - mapHeight) / 2
  };
  const point = (lon, lat) => [
    minimapBounds.offsetX + (lon - minLon) * scale,
    minimapBounds.offsetY + (maxLat - lat) * scale
  ];

  minimapCtx.clearRect(0, 0, cssWidth, cssHeight);
  minimapCtx.fillStyle = "rgba(4, 19, 25, .96)";
  minimapCtx.fillRect(0, 0, cssWidth, cssHeight);
  minimapCtx.save();
  minimapCtx.beginPath();
  minimapCtx.rect(5, 5, cssWidth - 10, cssHeight - 10);
  minimapCtx.clip();
  for (const feature of features) {
    minimapCtx.beginPath();
    for (const ring of feature.rings) {
      if (ring.length < 3) continue;
      const [sx, sy] = point(ring[0][0], ring[0][1]);
      minimapCtx.moveTo(sx, sy);
      for (let i = 1; i < ring.length; i++) {
        const [x, y] = point(ring[i][0], ring[i][1]);
        minimapCtx.lineTo(x, y);
      }
      minimapCtx.closePath();
    }
    minimapCtx.fillStyle = "#718d70";
    minimapCtx.fill("evenodd");
    minimapCtx.strokeStyle = "rgba(224, 226, 195, .48)";
    minimapCtx.lineWidth = .55;
    minimapCtx.stroke();
  }
  const cities = [
    [141.3545,43.0618],[140.7406,40.8244],[140.8719,38.2682],[139.6917,35.6895],
    [139.638,35.4437],[139.0232,37.9026],[138.181,36.6513],[136.6562,36.5613],
    [138.3831,34.9756],[138.323,34.8669],[136.9066,35.1815],[135.7681,35.0116],
    [135.5023,34.6937],[132.4553,34.3853],[134.0434,34.3428],[130.4017,33.5902],
    [130.7079,32.8031],[130.5571,31.5966],[127.6809,26.2124]
  ];
  for (const [lon, lat] of cities) {
    const [x, y] = point(lon, lat);
    minimapCtx.beginPath();
    minimapCtx.arc(x, y, 1.25, 0, Math.PI * 2);
    minimapCtx.fillStyle = "#e8d5a2";
    minimapCtx.fill();
  }
  minimapCtx.restore();
  minimapCtx.strokeStyle = "rgba(145, 221, 204, .4)";
  minimapCtx.lineWidth = 1;
  minimapCtx.strokeRect(.5, .5, cssWidth - 1, cssHeight - 1);
  drawMinimapPlayer();
}

function drawMinimapPlayer() {
  if (!minimapCtx || !player || !minimapBounds) return;
  const width = 220, height = 166;
  const lon = player.position.x / KM_PER_LON + CENTER_LON;
  const lat = CENTER_LAT - player.position.z / KM_PER_LAT;
  const x = minimapBounds.offsetX + (lon - minimapBounds.minLon) * minimapBounds.scale;
  const y = minimapBounds.offsetY + (minimapBounds.maxLat - lat) * minimapBounds.scale;
  minimapCtx.clearRect(0, 0, width, height);
  minimapCtx.fillStyle = "rgba(4, 19, 25, .96)";
  minimapCtx.fillRect(0, 0, width, height);
  // Repaint the cached geographic layer only when the player marker is updated.
  drawMinimapBase();
  const angle = Math.atan2(Math.cos(yaw), -Math.sin(yaw));
  minimapCtx.save();
  minimapCtx.translate(x, y);
  minimapCtx.rotate(angle);
  minimapCtx.beginPath();
  minimapCtx.moveTo(0, -5.5);
  minimapCtx.lineTo(4.2, 4.2);
  minimapCtx.lineTo(0, 2.5);
  minimapCtx.lineTo(-4.2, 4.2);
  minimapCtx.closePath();
  minimapCtx.fillStyle = "#8ff0df";
  minimapCtx.shadowColor = "#8ff0df";
  minimapCtx.shadowBlur = 8;
  minimapCtx.fill();
  minimapCtx.restore();
}

function drawMinimapBase() {
  if (!minimapCtx || !minimapFeatures || !minimapBounds) return;
  const point = (lon, lat) => [
    minimapBounds.offsetX + (lon - minimapBounds.minLon) * minimapBounds.scale,
    minimapBounds.offsetY + (minimapBounds.maxLat - lat) * minimapBounds.scale
  ];
  minimapCtx.save();
  minimapCtx.beginPath();
  minimapCtx.rect(5, 5, 210, 156);
  minimapCtx.clip();
  for (const feature of minimapFeatures) {
    minimapCtx.beginPath();
    for (const ring of feature.rings) {
      if (ring.length < 3) continue;
      const [sx, sy] = point(ring[0][0], ring[0][1]);
      minimapCtx.moveTo(sx, sy);
      for (let i = 1; i < ring.length; i++) {
        const [px, py] = point(ring[i][0], ring[i][1]);
        minimapCtx.lineTo(px, py);
      }
      minimapCtx.closePath();
    }
    minimapCtx.fillStyle = "#718d70";
    minimapCtx.fill("evenodd");
    minimapCtx.strokeStyle = "rgba(224, 226, 195, .48)";
    minimapCtx.lineWidth = .55;
    minimapCtx.stroke();
  }
  const cities = [[141.3545,43.0618],[140.7406,40.8244],[140.8719,38.2682],[139.6917,35.6895],[139.638,35.4437],[139.0232,37.9026],[138.181,36.6513],[136.6562,36.5613],[138.3831,34.9756],[138.323,34.8669],[136.9066,35.1815],[135.7681,35.0116],[135.5023,34.6937],[132.4553,34.3853],[134.0434,34.3428],[130.4017,33.5902],[130.7079,32.8031],[130.5571,31.5966],[127.6809,26.2124]];
  for (const [lon, lat] of cities) {
    const [cx, cy] = point(lon, lat);
    minimapCtx.beginPath();
    minimapCtx.arc(cx, cy, 1.25, 0, Math.PI * 2);
    minimapCtx.fillStyle = "#e8d5a2";
    minimapCtx.fill();
  }
  minimapCtx.restore();
  minimapCtx.strokeStyle = "rgba(145, 221, 204, .4)";
  minimapCtx.lineWidth = 1;
  minimapCtx.strokeRect(.5, .5, 219, 165);
}

function makePlayer() {
  player = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.00032, 0.00065, 3, 6), new THREE.MeshStandardMaterial({ color: "#263f48" }));
  body.position.y = 0.00075;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.00022, 8, 6), new THREE.MeshStandardMaterial({ color: "#e0b997" }));
  head.position.y = 0.00135;
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.00018, 0.00042, 6), new THREE.MeshBasicMaterial({ color: "#8ee9df" }));
  marker.position.set(0, 0.0018, 0);
  player.add(body, head, marker);
  const p = project(138.323, 34.8669);
  player.position.set(p.x, relief(p.x, p.z), p.z);
  scene.add(player);
}

function setupLights() {
  scene.add(new THREE.HemisphereLight("#e5f4f2", "#51634d", 1.7));
  const sun = new THREE.DirectionalLight("#fff0d0", 2.1);
  sun.position.set(-600, 1000, -500);
  sun.castShadow = false;
  scene.add(sun);
}

function updateCamera() {
  const horizontal = Math.cos(pitch) * cameraDistance;
  const offset = new THREE.Vector3(
    Math.sin(yaw) * horizontal,
    Math.sin(-pitch) * cameraDistance + 0.004,
    Math.cos(yaw) * horizontal
  );
  camera.position.copy(player.position).add(offset);
  camera.lookAt(player.position.x, player.position.y + 0.001, player.position.z);
}

function tick() {
  requestAnimationFrame(tick);
  const delta = Math.min(clock.getDelta(), 0.04);
  if (running && player) {
    const forward = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
    const side = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
    const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    dir.addScaledVector(right, side).addScaledVector(dir.clone(), forward - 1);
    if (dir.lengthSq() > 0) {
      dir.normalize();
      const speed = keys.has("ShiftLeft") ? 0.0032 : 0.00145;
      player.position.addScaledVector(dir, speed * delta);
      player.position.y = relief(player.position.x, player.position.z);
      player.rotation.y = Math.atan2(dir.x, dir.z);
    }
    updateCamera();
    const lon = player.position.x / KM_PER_LON + CENTER_LON;
    const lat = CENTER_LAT - player.position.z / KM_PER_LAT;
    $("coordinates").textContent = lon.toFixed(3) + "°E · " + lat.toFixed(3) + "°N";
    $("regionName").textContent = nearestRegion(lon, lat);
    drawMinimapPlayer();
  }
  renderer.render(scene, camera);
}

function nearestRegion(lon, lat) {
  const regions = [
    ["北海道",43.37,142.8],["東北",39.2,140.5],["関東",36.2,139.8],["中部",36.0,137.8],
    ["近畿",34.8,135.5],["中国",34.9,132.8],["四国",33.7,133.5],["九州",32.3,130.7],["沖縄",26.2,127.7]
  ];
  let best = regions[0], d = Infinity;
  for (const r of regions) {
    const dist = Math.hypot((lon-r[2])*Math.cos(lat*Math.PI/180), lat-r[1]);
    if (dist < d) { d = dist; best = r; }
  }
  return best[0] + "エリア";
}

async function loadWorld() {
  $("loadingText").textContent = "日本列島の地形データを取得中";
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error("地図データを取得できませんでした (" + response.status + ")");
  topology = await response.json();
  const features = decodeTopology(topology);
  setupMinimap(features);
  makeSea();
  createLand(features);
  makeCities();
  makePlayer();
  camera.position.set(0, 1200, 1800);
  camera.lookAt(0, 0, 0);
  mapReady = true;
  $("startButton").disabled = false;
  $("loadStatus").textContent = "日本列島データ読み込み完了 · 47都道府県";
  $("loading").classList.add("done");
  setTimeout(() => $("loading").remove(), 500);
}

function enterWorld() {
  if (!mapReady) return;
  running = true;
  cameraDistance = 0.055;
  updateCamera();
  $("startScreen").classList.add("hidden");
  renderer.domElement.requestPointerLock?.();
}

document.addEventListener("pointerlockchange", () => {
  locked = document.pointerLockElement === renderer.domElement;
  if (!locked && running) {
    running = false;
    $("pauseScreen").classList.remove("hidden");
  }
});
document.addEventListener("mousemove", (event) => {
  if (!locked) return;
  yaw -= event.movementX * 0.002;
  pitch = THREE.MathUtils.clamp(pitch - event.movementY * 0.0015, -1.0, 0.18);
});
document.addEventListener("keydown", (event) => {
  keys.add(event.code);
  if (event.code === "Escape" && locked) document.exitPointerLock();
  if (event.code === "KeyV" && !event.repeat) {
    cameraDistance = cameraDistance > 0.1 ? 0.055 : 0.14;
    updateCamera();
  }
});
document.addEventListener("keyup", (event) => keys.delete(event.code));
renderer.domElement.addEventListener("wheel", (event) => {
  cameraDistance = THREE.MathUtils.clamp(cameraDistance + event.deltaY * 0.00008, 0.012, 0.22);
  updateCamera();
}, { passive: true });
$("startButton").addEventListener("click", enterWorld);
$("resumeButton").addEventListener("click", enterWorld);
$("viewButton").addEventListener("click", () => {
  cameraDistance = cameraDistance > 0.1 ? 0.055 : 0.14;
  updateCamera();
  $("viewButton").textContent = cameraDistance < 0.1 ? "VIEW: CLOSE" : "VIEW: FOLLOW";
});
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
setupLights();
camera.position.set(0, 1200, 1800);
camera.lookAt(0, 0, 0);
loadWorld().catch((error) => {
  console.error(error);
  $("loadStatus").textContent = "読み込み失敗：" + error.message;
  $("loadingText").textContent = "地図データの読み込みに失敗しました";
});
tick();
