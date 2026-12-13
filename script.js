import * as THREE from "three";
import { buildYaizuWorldFromDM, yaizuTerrainHeight, coastlineZ } from "./yaizu-world.js";

(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const game = $("game");
  const loading = $("loading");
  const startScreen = $("startScreen");
  const pauseScreen = $("pauseScreen");
  const startButton = $("startButton");
  const resumeButton = $("resumeButton");
  const viewButton = $("viewButton");
  const regionName = $("regionName");
  const coordinates = $("coordinates");
  const worldTime = $("worldTime");
  const compassNeedle = $("compassNeedle");
  const toast = $("toast");
  const dmFileInput = $("dmFileInput");
  const dmStatus = $("dmStatus");
  let useDMGround = false;
  let dmLoaded = false;

  let scene, camera, renderer, clock;
  let player, playerVisual;
  let isRunning = false;
  let isLocked = false;
  let firstPerson = false;
  let yaw = 0;
  let pitch = -0.12;
  let verticalVelocity = 0;
  let onGround = true;
  let worldClock = 10.5;
  let toastTimer = 0;
  const keys = new Set();
  const worldSize = 5600;
  const playerHeight = 1.7;
  const moveDirection = new THREE.Vector3();
  const cameraTarget = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const clamp = THREE.MathUtils.clamp;
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const seeded = (seed) => {
    let value = seed >>> 0;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  };
  const random = seeded(20261213);

  function terrainHeight(x, z) { return useDMGround ? 0 : yaizuTerrainHeight(x, z); }

  function material(color, roughness = 1, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  }

  function makeTreeAssets() {
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 3.3, 6);
    trunkGeo.translate(0, 1.55, 0);
    const crownGeo = new THREE.ConeGeometry(1.65, 5.1, 7);
    crownGeo.translate(0, 5.1, 0);
    const trunk = new THREE.InstancedMesh(trunkGeo, material("#73513a"), 900);
    const crown = new THREE.InstancedMesh(crownGeo, material("#326b50", 1), 900);
    trunk.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    crown.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const dummy = new THREE.Object3D();
    let count = 0;
    for (let i = 0; i < 900; i++) {
      const x = (random() - 0.5) * 1750;
      const z = (random() - 0.5) * 1750;
      const y = terrainHeight(x, z);
      const distance = Math.hypot(x, z);
      if (y < -1 || y > 37 || distance < 85 || (x > 60 && x < 300 && z > -180 && z < 170)) continue;
      if (random() < 0.19) continue;
      const scale = 0.72 + random() * 0.72;
      dummy.position.set(x, y, z);
      dummy.rotation.y = random() * Math.PI * 2;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunk.setMatrixAt(count, dummy.matrix);
      dummy.position.y = y;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      crown.setMatrixAt(count, dummy.matrix);
      const tint = new THREE.Color().setHSL(0.31 + random() * 0.055, 0.28 + random() * 0.2, 0.27 + random() * 0.12);
      crown.setColorAt(count, tint);
      count++;
    }
    trunk.count = count;
    crown.count = count;
    scene.add(trunk, crown);
  }

  function makeTerrain() {
    const segments = 220;
    const geometry = new THREE.PlaneGeometry(worldSize, worldSize, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    const colors = [];
    const color = new THREE.Color();
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      const y = terrainHeight(x, z);
      positions.setY(i, y);
      if (y < -5) color.set("#927f61");
      else if (y < 0) color.set("#b9ad83");
      else if (y < 17) color.set("#477b52");
      else if (y < 37) color.set("#527b55");
      else color.set("#87928a");
      const variation = 0.94 + 0.06 * Math.sin(x * 0.08 + z * 0.05);
      colors.push(color.r * variation, color.g * variation, color.b * variation);
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    ground.receiveShadow = true;
    scene.add(ground);

    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(9000, 9000),
      new THREE.MeshStandardMaterial({ color: "#1c6570", roughness: 0.32, metalness: 0.08, transparent: true, opacity: 0.94 })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -10.2;
    scene.add(sea);

    const beach = new THREE.Mesh(
      new THREE.PlaneGeometry(5000, 5000),
      new THREE.MeshBasicMaterial({ color: "#d5c394", transparent: true, opacity: 0.04 })
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.y = -9.9;
    scene.add(beach);
  }

  function makeRock(x, z, scale) {
    const y = terrainHeight(x, z);
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(scale, 0),
      material("#68766f", 1)
    );
    rock.position.set(x, y + scale * 0.45, z);
    rock.rotation.set(random(), random() * Math.PI, random());
    rock.scale.set(1.3, 0.7 + random() * 0.5, 1);
    scene.add(rock);
  }

  function makeHouse(x, z, scale = 1, color = "#d9d1b9") {
    const y = terrainHeight(x, z);
    const group = new THREE.Group();
    const walls = material(color);
    const roofMat = material("#53645c");
    const dark = material("#263b3c");
    const base = new THREE.Mesh(new THREE.BoxGeometry(10 * scale, 0.8 * scale, 8 * scale), dark);
    base.position.y = 0.4 * scale;
    group.add(base);
    const body = new THREE.Mesh(new THREE.BoxGeometry(9 * scale, 5.5 * scale, 7 * scale), walls);
    body.position.y = 3.45 * scale;
    group.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.1 * scale, 3.4 * scale, 4), roofMat);
    roof.position.y = 7.9 * scale;
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.35 * scale, 3 * scale, 0.16 * scale), dark);
    door.position.set(0, 1.9 * scale, 3.58 * scale);
    group.add(door);
    for (const side of [-1, 1]) {
      const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(1.45 * scale, 1.4 * scale, 0.18 * scale), material("#86bfc0", 0.35, { emissive: "#183a3b", emissiveIntensity: 0.18 }));
      windowMesh.position.set(side * 2.65 * scale, 4 * scale, 3.58 * scale);
      group.add(windowMesh);
    }
    group.position.set(x, y, z);
    group.rotation.y = random() * 0.12 - 0.06;
    group.traverse((obj) => { if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; } });
    scene.add(group);
  }

  function makeVillage() {
    const roadMat = material("#9b927c");
    const points = [
      new THREE.Vector3(12, terrainHeight(12, 0) + 0.25, 0),
      new THREE.Vector3(65, terrainHeight(65, 20) + 0.25, 20),
      new THREE.Vector3(115, terrainHeight(115, 35) + 0.25, 35),
      new THREE.Vector3(180, terrainHeight(180, 45) + 0.25, 45)
    ];
    const road = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, 4.2, 7, false), roadMat);
    scene.add(road);
    makeHouse(150, 70, 1.15, "#d6c9a8");
    makeHouse(185, 10, 0.9, "#c6d0c0");
    makeHouse(115, 105, 0.82, "#d8d4bd");
    makeHouse(225, 100, 1.0, "#c5c8b5");
    makeHouse(85, -25, 0.88, "#d6c3a5");
    makeHouse(250, -25, 0.92, "#c7d0c5");
    makeHouse(185, 155, 0.8, "#d5d0bd");
    makeHouse(70, 150, 0.86, "#c9cbb9");
  }

  function makeFloatingIsland(x, y, z, scale, seedOffset) {
    const group = new THREE.Group();
    const rockMat = material("#657b70");
    const grassMat = material("#477d59");
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(12 * scale, 8 * scale, 2.6 * scale, 9), grassMat);
    upper.position.y = 0;
    group.add(upper);
    const underside = new THREE.Mesh(new THREE.ConeGeometry(10 * scale, 16 * scale, 9), rockMat);
    underside.position.y = -8 * scale;
    underside.rotation.y = 0.2;
    group.add(underside);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(11.5 * scale, 11.5 * scale, 0.35 * scale, 9), material("#679365"));
    top.position.y = 1.35 * scale;
    group.add(top);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + seedOffset;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.25 * scale, .38 * scale, 3.2 * scale, 6), material("#74533a"));
      trunk.position.y = 2.8 * scale;
      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.65 * scale, 4.8 * scale, 7), material("#2f7653"));
      crown.position.y = 5.7 * scale;
      tree.add(trunk, crown);
      tree.position.set(Math.cos(a) * 5 * scale, 1.3 * scale, Math.sin(a) * 5 * scale);
      group.add(tree);
    }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.7 * scale), new THREE.MeshStandardMaterial({ color: "#a2e8dc", emissive: "#3b8f87", emissiveIntensity: 0.55, roughness: 0.25 }));
    crystal.position.set(0, 3.2 * scale, 0);
    group.add(crystal);
    group.position.set(x, y, z);
    group.rotation.y = seedOffset;
    scene.add(group);
    return group;
  }

  function makeSky() {
    scene.background = new THREE.Color("#8eb9c1");
    scene.fog = new THREE.FogExp2("#a5c9c6", 0.00048);
    const starGeo = new THREE.BufferGeometry();
    const starPositions = [];
    for (let i = 0; i < 900; i++) {
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      const radius = 1800;
      starPositions.push(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi) + 400,
        radius * Math.sin(phi) * Math.sin(theta)
      );
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: "#e9f6f4", size: 2.1, transparent: true, opacity: 0.0 }));
    scene.add(stars);
  }

  function makePlayer() {
    player = new THREE.Group();
    const skin = material("#d4ad8d");
    const clothes = material("#263f48");
    const accent = material("#9be4d4");
    const legs = material("#1c3038");
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.43, 0.72, 4, 8), clothes);
    torso.position.y = 1.08;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), skin);
    head.position.y = 1.93;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), material("#263033"));
    hair.position.y = 2.03;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.075, 6, 12), accent);
    scarf.position.y = 1.53;
    scarf.rotation.x = Math.PI / 2;
    const legGeo = new THREE.CapsuleGeometry(0.15, 0.48, 3, 6);
    const leftLeg = new THREE.Mesh(legGeo, legs);
    leftLeg.position.set(-0.2, 0.38, 0);
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.2;
    const armGeo = new THREE.CapsuleGeometry(0.12, 0.5, 3, 6);
    const leftArm = new THREE.Mesh(armGeo, clothes);
    leftArm.position.set(-0.52, 1.12, 0);
    leftArm.rotation.z = -0.15;
    const rightArm = leftArm.clone();
    rightArm.position.x = 0.52;
    rightArm.rotation.z = 0.15;
    player.add(torso, head, hair, scarf, leftLeg, rightLeg, leftArm, rightArm);
    player.position.set(0, terrainHeight(0, 360), 360);
    playerVisual = player;
    scene.add(player);
  }

  function setupLighting() {
    const hemi = new THREE.HemisphereLight("#d9f2f0", "#52644c", 1.55);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight("#fff1d2", 2.25);
    sun.position.set(-420, 650, -280);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -260;
    sun.shadow.camera.right = 260;
    sun.shadow.camera.top = 260;
    sun.shadow.camera.bottom = -260;
    sun.shadow.bias = -0.0002;
    scene.add(sun);
    const fill = new THREE.DirectionalLight("#91c9d3", 0.45);
    fill.position.set(400, 150, 300);
    scene.add(fill);
  }

  function init() {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 9000);
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    game.appendChild(renderer.domElement);
    clock = new THREE.Clock();

    makeSky();
    setupLighting();
    makePlayer();

    camera.position.set(0, 365, 368);
    camera.lookAt(0, 361, 360);
    window.addEventListener("resize", onResize);
    renderer.domElement.addEventListener("click", () => {
      if (!isLocked && isRunning && !pauseScreen.classList.contains("hidden")) return;
      if (!isLocked && isRunning) renderer.domElement.requestPointerLock?.();
    });
    document.addEventListener("pointerlockchange", onPointerLockChange);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", (event) => keys.delete(event.code));
    startButton.addEventListener("click", enterWorld);
    dmFileInput.addEventListener("change", async () => {
      const file = dmFileInput.files && dmFileInput.files[0];
      if (!file) return;
      dmStatus.textContent = "DMデータを解析中...";
      startButton.disabled = true;
      try {
        const result = buildYaizuWorldFromDM(scene, THREE, await file.arrayBuffer());
        useDMGround = true;
        dmLoaded = true;
        player.position.set(0, 0, 0);
        camera.position.set(0, 22, 34);
        camera.lookAt(0, 0, 0);
        startButton.disabled = false;
        dmStatus.textContent = `読み込み完了：建物 ${result.buildings.toLocaleString()}棟 / 道路線 ${result.roads.toLocaleString()} / 鉄道 ${result.rails.toLocaleString()}`;
      } catch (error) {
        console.error(error);
        dmStatus.textContent = "読み込み失敗：" + (error?.message || "DM形式を確認してください");
        startButton.disabled = true;
      }
    });
    resumeButton.addEventListener("click", enterWorld);
    viewButton.addEventListener("click", toggleView);
    animate();
    setTimeout(() => {
      loading.classList.add("done");
      setTimeout(() => loading.remove(), 450);
    }, 450);
  }

  function enterWorld() {
    if (!dmLoaded) { showToast("先に焼津市のDMファイルを読み込んでください。"); return; }
    isRunning = true;
    startScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    renderer.domElement.requestPointerLock?.();
    showToast("NEXUS WORLDへようこそ。自由に探索しよう。");
  }

  function onPointerLockChange() {
    isLocked = document.pointerLockElement === renderer.domElement;
    if (isLocked) {
      isRunning = true;
      startScreen.classList.add("hidden");
      pauseScreen.classList.add("hidden");
    } else if (isRunning) {
      isRunning = false;
      pauseScreen.classList.remove("hidden");
      keys.clear();
    }
  }

  function onMouseMove(event) {
    if (!isLocked) return;
    yaw -= event.movementX * 0.0022;
    pitch = clamp(pitch - event.movementY * 0.0018, -0.75, 0.48);
  }

  function onKeyDown(event) {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) event.preventDefault();
    keys.add(event.code);
    if (event.code === "KeyV" && !event.repeat) toggleView();
    if (event.code === "Escape" && isLocked) document.exitPointerLock?.();
    if (event.code === "Space" && onGround && isRunning) {
      verticalVelocity = 8.5;
      onGround = false;
    }
  }

  function toggleView() {
    firstPerson = !firstPerson;
    if (playerVisual) playerVisual.visible = !firstPerson;
    viewButton.textContent = firstPerson ? "VIEW: FIRST PERSON" : "VIEW: THIRD PERSON";
    showToast(firstPerson ? "一人称視点" : "三人称視点");
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  function updatePlayer(delta) {
    if (!isRunning) return;
    const forward = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
    const sideways = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
    moveDirection.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const direction = new THREE.Vector3().addScaledVector(moveDirection, forward).addScaledVector(right, sideways);
    if (direction.lengthSq() > 0) {
      direction.normalize();
      const sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
      const speed = sprint ? 19 : 9.5;
      player.position.addScaledVector(direction, speed * delta);
      player.rotation.y = Math.atan2(direction.x, direction.z) + Math.PI;
    }
    verticalVelocity -= 22 * delta;
    player.position.y += verticalVelocity * delta;
    const ground = terrainHeight(player.position.x, player.position.z);
    if (player.position.y <= ground) {
      player.position.y = ground;
      verticalVelocity = 0;
      onGround = true;
    }
    player.position.x = THREE.MathUtils.clamp(player.position.x, -2750, 2750);
    player.position.z = THREE.MathUtils.clamp(player.position.z, -2750, 2750);
    if (!useDMGround) {
      const shoreline = coastlineZ(player.position.x);
      if (player.position.z < shoreline + 4) player.position.z = shoreline + 4;
    }
  }

  function updateCamera() {
    if (!player) return;
    const eye = player.position.clone().add(new THREE.Vector3(0, firstPerson ? 1.62 : 1.45, 0));
    if (firstPerson) {
      camera.position.copy(eye);
      const look = new THREE.Vector3(
        -Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch)
      );
      camera.lookAt(eye.clone().add(look));
    } else {
      const distance = 7.5;
      const horizontal = distance * Math.cos(pitch);
      camera.position.set(
        eye.x + Math.sin(yaw) * horizontal,
        eye.y + 3.0 - Math.sin(pitch) * distance,
        eye.z + Math.cos(yaw) * horizontal
      );
      camera.lookAt(eye.clone().add(new THREE.Vector3(-Math.sin(yaw) * 2, 0.25, -Math.cos(yaw) * 2)));
    }
    compassNeedle.style.transform = `rotate(${-yaw}rad)`;
  }

  function updateWorld(delta) {
    worldClock = (worldClock + delta * 0.018) % 24;
    const hour = Math.floor(worldClock);
    const minute = Math.floor((worldClock - hour) * 60);
    worldTime.textContent = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
    const x = Math.round(player.position.x);
    const z = Math.round(player.position.z);
    coordinates.textContent = `X ${x} · Z ${z}`;
    const height = terrainHeight(x, z);
    if (z < -720) regionName.textContent = "YAIZU PORT & COAST";
    else if (z > 1500) regionName.textContent = "NORTH YAIZU HILLS";
    else if (Math.abs(x) < 260 && z > 240 && z < 620) regionName.textContent = "YAIZU STATION";
    else if (z > -720 && z < 260) regionName.textContent = "YAIZU CITY";
    else regionName.textContent = "YAIZU URBAN AREA";
  }

  function onResize() {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  }

  function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.04);
    updatePlayer(delta);
    if (player) {
      updateCamera();
      updateWorld(delta);
    }
    renderer.render(scene, camera);
  }

  try {
    init();
  } catch (error) {
    console.error(error);
    loading.innerHTML = "<strong>WORLD INITIALIZATION FAILED</strong><span>WebGLまたはThree.js CDNを確認してください。</span>";
  }
})();
