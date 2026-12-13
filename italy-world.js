import * as THREE from "three";

const DATA_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json";
const COUNTRY_ID = "380"; // ISO 3166-1 numeric code: Italy
const CENTER_LON = 12.5;
const CENTER_LAT = 42.5;
const KM_PER_LON = 82.0;
const KM_PER_LAT = 111.0;
const $ = (id) => document.getElementById(id);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#9bbdc5");
scene.fog = new THREE.FogExp2("#b7c9c2", 0.00011);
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
let player, yaw = 0.35, pitch = -0.38, locked = false, running = false;
let cameraDistance = 0.055;
let mapReady = false;
let minimapCanvas, minimapCtx, minimapBounds, minimapBaseImage;

function project(lon, lat) {
  return {
    x: (lon - CENTER_LON) * KM_PER_LON,
    z: -(lat - CENTER_LAT) * KM_PER_LAT
  };
}

// Placeholder relief only. A real Italy DEM/elevation pipeline is a separate next milestone.
function relief(x, z) {
  const alpineArc = Math.exp(-Math.pow((z + 260 - 0.10 * x) / 75, 2)) * 0.82;
  const apennines = Math.exp(-Math.pow((x - 18 + 0.30 * z) / 43, 2)) * 0.72;
  const sicilyRidge = Math.exp(-Math.pow((z - 675 + 0.10 * x) / 42, 2)) * 0.25;
  const texture = (Math.sin(x * 0.018) * Math.cos(z * 0.016)) * 0.035;
  return Math.max(0, alpineArc + apennines + sicilyRidge + texture);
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
  const country = data.objects?.countries?.geometries?.find((g) =>
    String(g.id) === COUNTRY_ID || g.properties?.name === "Italy"
  );
  if (!country) throw new Error("Italy polygon (ISO: 380) was not found in the map dataset.");
  const polygons = country.type === "Polygon" ? [country.arcs] : country.arcs;
  const features = [];
  for (const polygon of polygons) {
    const rings = polygon.map((ring) => {
      const points = [];
      for (const arcIndex of ring) {
        const arc = getArc(arcIndex);
        points.push(...(points.length ? arc.slice(1) : arc));
      }
      return points;
    });
    features.push({ name: "Italia", rings });
  }
  return features;
}

function createLand(features) {
  const landMaterial = new THREE.MeshStandardMaterial({ color: "#8c9a72", roughness: 1, metalness: 0 });
  const borderMaterial = new THREE.LineBasicMaterial({ color: "#d8d1b7", transparent: true, opacity: 0.48 });
  const outlineMaterial = new THREE.LineBasicMaterial({ color: "#f1e4c2", transparent: true, opacity: 0.92 });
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
      positions.setY(i, 0.012 + relief(x, z));
    }
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, landMaterial);
    scene.add(mesh);

    for (let r = 0; r < feature.rings.length; r++) {
      const ring = feature.rings[r];
      const points = ring.map(([lon, lat]) => {
        const p = project(lon, lat);
        return new THREE.Vector3(p.x, 0.018 + relief(p.x, p.z), p.z);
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
    new THREE.PlaneGeometry(4200, 4200),
    new THREE.MeshStandardMaterial({ color: "#347e8b", roughness: 0.42, metalness: 0.08 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.025;
  scene.add(sea);
}

function addLabel(text, lon, lat, color = "#fff4d8") {
  const p = project(lon, lat);
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.font = "bold 46px Inter, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.lineWidth = 8; ctx.strokeStyle = "rgba(8,24,29,.8)";
  ctx.strokeText(text, 256, 64);
  ctx.fillStyle = color; ctx.fillText(text, 256, 64);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.position.set(p.x, relief(p.x, p.z) + 0.025, p.z);
  sprite.scale.set(0.075, 0.019, 1);
  scene.add(sprite);
}

function addCityDot(name, lon, lat, major = false) {
  const p = project(lon, lat);
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(major ? 0.0020 : 0.0013, 8, 6),
    new THREE.MeshBasicMaterial({ color: major ? "#f4d79a" : "#e7eee0" })
  );
  dot.position.set(p.x, relief(p.x, p.z) + 0.004, p.z);
  scene.add(dot);
  addLabel(name, lon, lat, major ? "#ffe5aa" : "#edf2e6");
}

const cities = [
  ["Roma",12.4964,41.9028,true],["Milano",9.1900,45.4642,true],["Venezia",12.3155,45.4408,true],
  ["Firenze",11.2558,43.7696,true],["Napoli",14.2681,40.8518,true],["Torino",7.6869,45.0703],
  ["Genova",8.9463,44.4056],["Bologna",11.3426,44.4949],["Verona",10.9916,45.4384],
  ["Pisa",10.4017,43.7228],["Bari",16.8719,41.1171],["Palermo",13.3615,38.1157,true],
  ["Cagliari",9.1217,39.2238],["Catania",15.0873,37.5027],["Trieste",13.7768,45.6495]
];

function makeCities() {
  cities.forEach(([name, lon, lat, major]) => addCityDot(name, lon, lat, !!major));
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

  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
  for (const feature of features) for (const ring of feature.rings) for (const [lon, lat] of ring) {
    minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
    minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
  }
  const pad = 9;
  const scale = Math.min((cssWidth - pad * 2) / (maxLon - minLon), (cssHeight - pad * 2) / (maxLat - minLat));
  const mapWidth = (maxLon - minLon) * scale, mapHeight = (maxLat - minLat) * scale;
  minimapBounds = { minLon, maxLat, scale, offsetX: (cssWidth - mapWidth) / 2, offsetY: (cssHeight - mapHeight) / 2 };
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
    minimapCtx.fillStyle = "#879875";
    minimapCtx.fill("evenodd");
    minimapCtx.strokeStyle = "rgba(224, 226, 195, .52)";
    minimapCtx.lineWidth = .6;
    minimapCtx.stroke();
  }
  for (const [, lon, lat] of cities) {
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
  minimapBaseImage = minimapCtx.getImageData(0, 0, minimapCanvas.width, minimapCanvas.height);
  drawMinimapPlayer();
}

function drawMinimapBase() {
  if (minimapCtx && minimapBaseImage) minimapCtx.putImageData(minimapBaseImage, 0, 0);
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
  drawMinimapBase();
  minimapCtx.save();
  minimapCtx.translate(x, y);
  minimapCtx.rotate(-yaw);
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

function makePlayer() {
  player = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.00032, 0.00065, 3, 6), new THREE.MeshStandardMaterial({ color: "#263f48" }));
  body.position.y = 0.00075;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.00022, 8, 6), new THREE.MeshStandardMaterial({ color: "#e0b997" }));
  head.position.y = 0.00135;
  const marker = new THREE.Mesh(new THREE.ConeGeometry(0.00018, 0.00042, 6), new THREE.MeshBasicMaterial({ color: "#8ee9df" }));
  marker.position.set(0, 0.0018, 0);
  player.add(body, head, marker);
  const p = project(12.4964, 41.9028);
  player.position.set(p.x, relief(p.x, p.z), p.z);
  scene.add(player);
}

function setupLights() {
  scene.add(new THREE.HemisphereLight("#e5f4f2", "#51634d", 1.7));
  const sun = new THREE.DirectionalLight("#fff0d0", 2.1);
  sun.position.set(-600, 1000, -500);
  scene.add(sun);
}

function updateCamera() {
  if (!player) return;
  const horizontal = Math.cos(pitch) * cameraDistance;
  const offset = new THREE.Vector3(
    Math.sin(yaw) * horizontal,
    Math.sin(-pitch) * cameraDistance + 0.004,
    Math.cos(yaw) * horizontal
  );
  camera.position.copy(player.position).add(offset);
  camera.lookAt(player.position.x, player.position.y + 0.001, player.position.z);
}

function nearestRegion(lon, lat) {
  const regions = [
    ["Valle d'Aosta",7.3,45.7],["Piemonte",7.9,45.0],["Lombardia",9.8,45.6],
    ["Trentino-Alto Adige",11.3,46.4],["Veneto",11.8,45.5],["Friuli-Venezia Giulia",13.1,46.1],
    ["Liguria",8.7,44.3],["Emilia-Romagna",11.0,44.5],["Toscana",11.0,43.2],
    ["Umbria",12.5,43.0],["Marche",13.2,43.4],["Lazio",12.8,42.0],
    ["Abruzzo",13.8,42.2],["Molise",14.6,41.7],["Campania",14.8,40.8],
    ["Puglia",16.5,41.0],["Basilicata",16.0,40.5],["Calabria",16.4,39.0],
    ["Sicilia",14.0,37.5],["Sardegna",9.0,40.0]
  ];
  let best = regions[0], distance = Infinity;
  for (const region of regions) {
    const d = Math.hypot((lon - region[1]) * Math.cos(lat * Math.PI / 180), lat - region[2]);
    if (d < distance) { distance = d; best = region; }
  }
  return best[0];
}

function tick() {
  requestAnimationFrame(tick);
  const delta = Math.min(clock.getDelta(), 0.04);
  if (running && player) {
    const forward = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);
    const side = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
    const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    dir.multiplyScalar(forward).addScaledVector(right, side);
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

async function loadWorld() {
  $("loadingText").textContent = "ITALY GEOGRAPHY DATA";
  const response = await fetch(DATA_URL);
  if (!response.ok) throw new Error("Country map data could not be loaded (" + response.status + ").");
  const topology = await response.json();
  const features = decodeTopology(topology);
  setupMinimap(features);
  makeSea();
  createLand(features);
  makeCities();
  makePlayer();
  drawMinimapPlayer();
  camera.position.set(0, 1200, 1800);
  camera.lookAt(0, 0, 0);
  mapReady = true;
  $("startButton").disabled = false;
  $("loadStatus").textContent = "Italy outline loaded · 20 regions indexed";
  $("loading").classList.add("done");
  setTimeout(() => $("loading").remove(), 500);
}

function enterWorld() {
  if (!mapReady) return;
  running = true;
  cameraDistance = 0.055;
  updateCamera();
  $("startScreen").classList.add("hidden");
  $("pauseScreen").classList.add("hidden");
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
  $("loadStatus").textContent = "Load failed: " + error.message;
  $("loadingText").textContent = "ITALY DATA LOAD FAILED";
});
tick();
