// NEXUS WORLD - Yaizu City visual prototype
// Coordinates are local gameplay coordinates, not survey-grade GIS geometry.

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

function addRoad(scene, THREE, x1, z1, x2, z2, width, material, y = 0.22) {
  const dx = x2 - x1, dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.18, length), material);
  mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  mesh.rotation.y = Math.atan2(dx, dz);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function addOcean(scene, THREE) {
  // Explicit horizontal triangle strip: the water cannot accidentally become a vertical plane.
  const positions = [];
  const indices = [];
  const startX = -2800;
  const endX = 2800;
  const step = 40;
  let row = 0;
  for (let x = startX; x <= endX; x += step) {
    const shore = coastlineZ(x);
    positions.push(x, -4.25, shore - 8);
    positions.push(x, -4.25, -6500);
    if (row > 0) {
      const a = (row - 1) * 2;
      const b = row * 2;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
    row++;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const water = new THREE.Mesh(
    geometry,
    mat(THREE, "#167b91", 0.24, { metalness: 0.12, side: THREE.DoubleSide })
  );
  water.receiveShadow = true;
  scene.add(water);
}

function addCoast(scene, THREE) {
  const sand = mat(THREE, "#d9c18e");
  // A continuous-looking beach ribbon, without the repeated vertical seawall slabs.
  for (let x = -2780; x < 2780; x += 60) {
    const shore = coastlineZ(x);
    addBox(scene, THREE, x + 30, 0.025, shore + 30, 62, 0.12, 60, sand);
  }
}

function addTreeBelt(scene, THREE, seed = 90210) {
  let s = seed >>> 0;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.38, 4.2, 6);
  trunkGeo.translate(0, 2.1, 0);
  const crownGeo = new THREE.ConeGeometry(2.0, 5.8, 7);
  crownGeo.translate(0, 6.2, 0);
  const trunkMat = mat(THREE, "#72513a");
  const crownMat = mat(THREE, "#3c7653");
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 180);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, 180);
  const dummy = new THREE.Object3D();
  let count = 0;
  for (let i = 0; i < 180; i++) {
    const x = (rand() - 0.5) * 5200;
    const z = 1450 + rand() * 1150;
    const y = yaizuTerrainHeight(x, z);
    const scale = 0.7 + rand() * 0.55;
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
    mat(THREE, "#e0ddd3"), mat(THREE, "#d1d9d4"),
    mat(THREE, "#e4d7c4"), mat(THREE, "#c5d0ca"),
    mat(THREE, "#d8dfe0")
  ];
  const roofMats = [
    mat(THREE, "#59666b"), mat(THREE, "#756c60"),
    mat(THREE, "#4f6065"), mat(THREE, "#777b78")
  ];
  const mainRoadX = [-1900, -1250, -600, 0, 600, 1250, 1900];
  const mainRoadZ = [-650, -250, 150, 850, 1250];
  const localRoadX = [];
  const localRoadZ = [];
  for (let x = -2400; x <= 2400; x += 300) localRoadX.push(x);
  for (let z = -850; z <= 1150; z += 300) localRoadZ.push(z);

  let seed = 44017;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const buildings = [];

  for (let x = -2250; x <= 2250; x += 92) {
    for (let z = -430; z <= 1080; z += 92) {
      if (rand() < 0.27) continue;
      if (Math.abs(x) < 175 && z > 230 && z < 650) continue; // station and forecourt
      if (z < coastlineZ(x) + 135) continue; // port / shore buffer
      const nearMainRoad = mainRoadX.some(rx => Math.abs(x - rx) < 34) ||
        mainRoadZ.some(rz => Math.abs(z - rz) < 34);
      const nearLocalRoad = localRoadX.some(rx => Math.abs(x - rx) < 24) ||
        localRoadZ.some(rz => Math.abs(z - rz) < 24);
      if (nearMainRoad || nearLocalRoad || Math.abs(z - 505) < 28) continue; // keep clear of rail corridor

      // Small residential-scale buildings, not 40-60 metre blocks.
      const w = 9 + rand() * 10;
      const d = 8 + rand() * 9;
      const h = 5.5 + rand() * 5.5;
      buildings.push({
        x: x + (rand() - 0.5) * 22,
        z: z + (rand() - 0.5) * 22,
        w, d, h,
        wall: Math.floor(rand() * wallMats.length),
        roof: Math.floor(rand() * roofMats.length),
        rot: (rand() - 0.5) * 0.08
      });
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
      dummy.position.set(b.x, yaizuTerrainHeight(b.x, b.z) + b.h + 0.5, b.z);
      dummy.scale.set(b.w + 0.7, 0.9, b.d + 0.7);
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
  addBox(scene, THREE, -34, 0, 350, 68, 7.5, 22, wall);
  addBox(scene, THREE, -36, 7.5, 350, 72, 1.4, 25, roof);
  addBox(scene, THREE, -25, 1.2, 372, 50, 4.8, 0.8, glass);
  const platform = mat(THREE, "#aaa99e");
  addBox(scene, THREE, -150, 0.02, 415, 300, 0.16, 7, platform);
  addBox(scene, THREE, -150, 0.02, 445, 300, 0.16, 7, platform);
  const track = mat(THREE, "#454c4d");
  addRoad(scene, THREE, -2600, 495, 2600, 495, 2.4, track, 0.22);
  addRoad(scene, THREE, -2600, 515, 2600, 515, 2.4, track, 0.22);
  const sleeper = mat(THREE, "#7d817b");
  for (let x = -2500; x <= 2500; x += 24) {
    addBox(scene, THREE, x, 0.12, 505, 1.2, 0.12, 26, sleeper);
  }
}

function addPort(scene, THREE) {
  const concrete = mat(THREE, "#777f7d");
  const warehouse = mat(THREE, "#c8cec8");
  const roof = mat(THREE, "#59676a");
  // Port structures are kept close to the shoreline and below normal building scale.
  addBox(scene, THREE, -330, -1.0, -1115, 660, 2.2, 34, concrete);
  addBox(scene, THREE, 400, -4.0, -1260, 18, 1.2, 300, concrete);
  addBox(scene, THREE, -470, -4.0, -1260, 18, 1.2, 300, concrete);
  for (const x of [-210, -55, 100, 255]) {
    addBox(scene, THREE, x, -4.0, -1280, 10, 1.2, 300, concrete);
  }
  addBox(scene, THREE, 210, 0, -760, 54, 7, 36, warehouse);
  addBox(scene, THREE, 210, 7, -760, 56, 1.1, 38, roof);
  addBox(scene, THREE, -180, 0, -735, 42, 6, 30, warehouse);
  addBox(scene, THREE, -180, 6, -735, 44, 1, 32, roof);
  const hull = mat(THREE, "#263f4a");
  const deck = mat(THREE, "#e1e1d7");
  for (const x of [-210, -55, 100, 255]) {
    addBox(scene, THREE, x + 20, -4.2, -1430, 7, 1.5, 32, hull, 0.06);
    addBox(scene, THREE, x + 20, -2.8, -1430, 5, 2.2, 8, deck);
  }
}

export function buildYaizuWorld(scene, THREE) {
  const geometry = new THREE.PlaneGeometry(YAIZU_MAP.width, YAIZU_MAP.depth, 180, 180);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const colors = [];
  const color = new THREE.Color();

  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const y = yaizuTerrainHeight(x, z);
    positions.setY(i, y);
    if (z < coastlineZ(x) - 12) color.set("#174b58");
    else if (z < coastlineZ(x) + 70) color.set("#d4c18f");
    else if (z > 1550) color.set("#718a68");
    else color.set("#71866c");
    const variation = 0.985 + 0.015 * Math.sin(x * 0.014 + z * 0.009);
    colors.push(color.r * variation, color.g * variation, color.b * variation);
  }

  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const ground = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  addOcean(scene, THREE);
  addCoast(scene, THREE);
  addPort(scene, THREE);

  const road = mat(THREE, "#454d4c");
  const localRoad = mat(THREE, "#656b67");
  const line = mat(THREE, "#e7dfc7");
  const mainRoadX = [-1900, -1250, -600, 0, 600, 1250, 1900];
  const mainRoadZ = [-650, -250, 150, 850, 1250];
  const localRoadX = [];
  const localRoadZ = [];
  for (let x = -2400; x <= 2400; x += 300) localRoadX.push(x);
  for (let z = -850; z <= 1150; z += 300) localRoadZ.push(z);

  for (const x of mainRoadX) addRoad(scene, THREE, x, -850, x, 1450, 10, road);
  for (const z of mainRoadZ) addRoad(scene, THREE, -2450, z, 2450, z, 10, road);
  for (const x of localRoadX) {
    if (mainRoadX.includes(x)) continue;
    addRoad(scene, THREE, x, -850, x, 1250, 5.2, localRoad);
  }
  for (const z of localRoadZ) {
    if (mainRoadZ.includes(z)) continue;
    addRoad(scene, THREE, -2450, z, 2450, z, 5.2, localRoad);
  }

  for (let z = -820; z < 1430; z += 42) {
    addBox(scene, THREE, 0, 0.32, z, 0.45, 0.035, 15, line);
  }

  addStation(scene, THREE);
  addCityBlocks(scene, THREE);
  addTreeBelt(scene, THREE);

  const plaza = mat(THREE, "#b8b5a9");
  addBox(scene, THREE, -95, 0.03, 250, 190, 0.14, 48, plaza);

  return { terrainHeight: yaizuTerrainHeight, spawn: YAIZU_MAP.spawn };
}
