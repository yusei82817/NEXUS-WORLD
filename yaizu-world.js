// NEXUS WORLD - Yaizu City prototype map
// Local coordinates: X = east/west, Z = north/south. 1 world unit ~= 1 metre.
// This is a stylized first-pass layout, not survey-grade GIS geometry.

export const YAIZU_MAP = {
  width: 5600,
  depth: 5600,
  spawn: { x: 0, z: 360 },
  landmarks: {
    station: { x: 0, z: 410 },
    port: { x: 160, z: -760 },
    coast: { x: 0, z: -1190 }
  }
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const coast = [
  [-2800, -1010], [-2300, -1080], [-1800, -1140], [-1300, -1160],
  [-850, -1110], [-400, -1160], [0, -1210], [420, -1180],
  [900, -1115], [1400, -1070], [1900, -1030], [2400, -990], [2800, -950]
];

export function coastlineZ(x) {
  const px = clamp(x, coast[0][0], coast[coast.length - 1][0]);
  for (let i = 0; i < coast.length - 1; i++) {
    const a = coast[i], b = coast[i + 1];
    if (px >= a[0] && px <= b[0]) {
      const t = (px - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return -1100;
}

export function yaizuTerrainHeight(x, z) {
  const shore = coastlineZ(x);
  if (z < shore - 12) return -4.8;
  const beach = 1 - smooth(shore - 18, shore + 75, z);
  const north = Math.max(0, (z - 900) / 1700);
  const hills =
    34 * Math.exp(-(((x + 1900) ** 2) / 900000 + ((z - 2200) ** 2) / 700000)) +
    22 * Math.exp(-(((x - 1800) ** 2) / 700000 + ((z - 2050) ** 2) / 900000));
  const gentle = Math.sin(x * 0.0018) * 1.1 + Math.cos(z * 0.0015) * 0.8;
  return Math.max(0, beach * (0.8 + gentle + north * 2.4 + hills));
}

function mat(THREE, color, roughness = 1, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}

function addBox(scene, THREE, x, y, z, sx, sy, sz, material, rotation = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y + sy / 2, z);
  mesh.rotation.y = rotation;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function addRoad(scene, THREE, x1, z1, x2, z2, width, material, y = 0.13) {
  const dx = x2 - x1, dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.12, length), material);
  mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  mesh.rotation.y = Math.atan2(dx, dz);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function addTreeBelt(scene, THREE, seed = 90210) {
  let s = seed >>> 0;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.48, 5.2, 6);
  trunkGeo.translate(0, 2.6, 0);
  const crownGeo = new THREE.ConeGeometry(2.6, 7.5, 7);
  crownGeo.translate(0, 7.5, 0);
  const trunkMat = mat(THREE, "#75543a");
  const crownMat = mat(THREE, "#39765b");
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 240);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, 240);
  const dummy = new THREE.Object3D();
  let count = 0;
  for (let i = 0; i < 240; i++) {
    const x = (rand() - 0.5) * 5200;
    const z = 1150 + rand() * 1250;
    if (Math.abs(x) < 1250 && z < 1700) continue;
    const y = yaizuTerrainHeight(x, z);
    const scale = 0.65 + rand() * 0.65;
    dummy.position.set(x, y, z);
    dummy.rotation.y = rand() * Math.PI * 2;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(count, dummy.matrix);
    crowns.setMatrixAt(count, dummy.matrix);
    count++;
  }
  trunks.count = count;
  crowns.count = count;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  scene.add(trunks, crowns);
}

function addCityBlocks(scene, THREE) {
  const wallMats = [
    mat(THREE, "#d8d4c8"), mat(THREE, "#c8d2d0"),
    mat(THREE, "#e0d5c1"), mat(THREE, "#b9c7c2"),
    mat(THREE, "#d6dce0")
  ];
  const roofMats = [
    mat(THREE, "#53636a"), mat(THREE, "#6a6258"),
    mat(THREE, "#4e5b61"), mat(THREE, "#77736b")
  ];
  let seed = 44017;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const buildings = [];
  for (let x = -2050; x <= 2050; x += 145) {
    for (let z = -450; z <= 1050; z += 145) {
      if (rand() < 0.19) continue;
      if (Math.abs(x) < 145 && z > 260 && z < 610) continue; // station plaza
      if (z < coastlineZ(x) + 120) continue;
      const bx = x + (rand() - 0.5) * 48;
      const bz = z + (rand() - 0.5) * 48;
      const w = 24 + rand() * 38;
      const d = 22 + rand() * 34;
      const h = 7 + rand() * 21;
      buildings.push({ x: bx, z: bz, w, d, h, wall: Math.floor(rand() * wallMats.length), roof: Math.floor(rand() * roofMats.length), rot: (rand() - 0.5) * 0.12 });
    }
  }
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  for (let m = 0; m < wallMats.length; m++) {
    const group = buildings.filter(b => b.wall === m);
    if (!group.length) continue;
    const mesh = new THREE.InstancedMesh(boxGeo, wallMats[m], group.length);
    const dummy = new THREE.Object3D();
    group.forEach((b, i) => {
      dummy.position.set(b.x, yaizuTerrainHeight(b.x, b.z) + b.h / 2, b.z);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.rotation.y = b.rot;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  for (let m = 0; m < roofMats.length; m++) {
    const group = buildings.filter(b => b.roof === m);
    if (!group.length) continue;
    const mesh = new THREE.InstancedMesh(boxGeo, roofMats[m], group.length);
    const dummy = new THREE.Object3D();
    group.forEach((b, i) => {
      dummy.position.set(b.x, yaizuTerrainHeight(b.x, b.z) + b.h + 0.8, b.z);
      dummy.scale.set(b.w + 1.5, 1.6, b.d + 1.5);
      dummy.rotation.y = b.rot;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  }
}

function addStation(scene, THREE) {
  const wall = mat(THREE, "#e3e3dc");
  const glass = mat(THREE, "#6d9da1", 0.35, { metalness: 0.15 });
  const roof = mat(THREE, "#47565c");
  addBox(scene, THREE, -72, 0, 350, 144, 12, 30, wall);
  addBox(scene, THREE, -72, 12, 350, 144, 2.2, 30, roof);
  addBox(scene, THREE, -45, 2, 379, 90, 8, 1.2, glass);
  addBox(scene, THREE, -160, 0, 415, 320, 0.8, 8, mat(THREE, "#b7b6ad"));
  addBox(scene, THREE, -160, 0, 455, 320, 0.8, 8, mat(THREE, "#b7b6ad"));
  const track = mat(THREE, "#40484a");
  addRoad(scene, THREE, -2600, 495, 2600, 495, 5, track, 0.16);
  addRoad(scene, THREE, -2600, 515, 2600, 515, 5, track, 0.16);
  for (let x = -2500; x <= 2500; x += 65) {
    addBox(scene, THREE, x, 0.2, 505, 2, 0.18, 32, mat(THREE, "#9da5a2"));
  }
}

function addPort(scene, THREE) {
  const concrete = mat(THREE, "#777e7b");
  const warehouse = mat(THREE, "#c4c8c2");
  const roof = mat(THREE, "#59676a");
  // quay and breakwater blocks
  addBox(scene, THREE, -360, -1.0, -1115, 760, 4, 44, concrete);
  addBox(scene, THREE, 420, -1.0, -1245, 46, 4, 330, concrete);
  addBox(scene, THREE, -520, -1.0, -1245, 46, 4, 260, concrete);
  // piers
  for (const x of [-220, -40, 140, 320]) addBox(scene, THREE, x, -1.0, -1200, 22, 3.5, 320, concrete);
  // fishery market and low warehouses
  addBox(scene, THREE, 250, 0, -650, 125, 10, 72, warehouse);
  addBox(scene, THREE, 250, 10, -650, 130, 2, 76, roof);
  addBox(scene, THREE, -170, 0, -670, 95, 8, 62, warehouse);
  addBox(scene, THREE, -170, 8, -670, 100, 1.8, 66, roof);
  // small fishing vessels, simplified silhouettes
  const hull = mat(THREE, "#263f4a");
  const deck = mat(THREE, "#e1e1d7");
  for (const x of [-220, -40, 140, 320]) {
    addBox(scene, THREE, x + 38, -4.0, -1320, 11, 2.4, 52, hull, 0.08);
    addBox(scene, THREE, x + 38, -1.6, -1320, 8, 3.2, 12, deck);
  }
}

function addCoast(scene, THREE) {
  const sand = mat(THREE, "#cdbb91");
  const seawall = mat(THREE, "#777e7a");
  for (let x = -2700; x < 2700; x += 90) {
    const z = coastlineZ(x);
    addBox(scene, THREE, x, 0.01, z + 22, 92, 0.18, 52, sand);
    if (Math.abs(x) > 620) addBox(scene, THREE, x, 0.18, z - 1, 92, 1.0, 3.2, seawall);
  }
  // coastal promenade
  addRoad(scene, THREE, -2700, -950, 2700, -950, 7, mat(THREE, "#a39a84"), 0.2);
}

export function buildYaizuWorld(scene, THREE) {
  const width = YAIZU_MAP.width;
  const depth = YAIZU_MAP.depth;
  const geometry = new THREE.PlaneGeometry(width, depth, 180, 180);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const y = yaizuTerrainHeight(x, z);
    positions.setY(i, y);
    if (z < coastlineZ(x) - 12) color.set("#1d5261");
    else if (z < coastlineZ(x) + 65) color.set("#cbb98d");
    else if (z > 1550) color.set("#6b8064");
    else color.set("#a0a18a");
    const variation = 0.97 + 0.03 * Math.sin(x * 0.014 + z * 0.009);
    colors.push(color.r * variation, color.g * variation, color.b * variation);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  scene.add(ground);

  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(12000, 9000),
    mat(THREE, "#17677b", 0.28, { metalness: 0.08, transparent: true, opacity: 0.96 })
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -4.25, -5900);
  scene.add(sea);

  addCoast(scene, THREE);
  addPort(scene, THREE);

  const road = mat(THREE, "#555c5b");
  const line = mat(THREE, "#d9d1ad");
  // Primary north-south and east-west road grid.
  for (const x of [-1900, -1250, -600, 0, 600, 1250, 1900]) {
    addRoad(scene, THREE, x, -850, x, 1450, x === 0 ? 18 : 12, road);
  }
  for (const z of [-650, -250, 150, 850, 1250]) {
    addRoad(scene, THREE, -2450, z, 2450, z, z === 150 ? 18 : 12, road);
  }
  // road centre markings on the main avenue
  for (let z = -600; z < 1250; z += 42) addBox(scene, THREE, 0, 0.22, z, 0.55, 0.035, 18, line);

  addStation(scene, THREE);
  addCityBlocks(scene, THREE);
  addTreeBelt(scene, THREE);

  // Small public plaza near the station.
  const plaza = mat(THREE, "#b8b5a9");
  addBox(scene, THREE, -210, 0.02, 250, 420, 0.18, 70, plaza);

  return { terrainHeight: yaizuTerrainHeight, spawn: YAIZU_MAP.spawn };
}
