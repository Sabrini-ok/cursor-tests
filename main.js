/* global THREE, gsap, ScrollTrigger */

const PALETTE = {
  deepBlue: "#0B1F6B",
  blue: "#2C5BFF",
  sky: "#8FD3FF",
  pink: "#F5B7C6",
  sun: "#F9E24C",
  peach: "#F7C799",
  cream: "#FFF4E8",
  teal: "#5BC6B3"
};

const canvas = document.getElementById("three-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(new THREE.Color(PALETTE.deepBlue), 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  40,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 0, 8);

const clock = new THREE.Clock();

const sceneGroups = Array.from({ length: 7 }, () => {
  const group = new THREE.Group();
  group.userData.materials = [];
  scene.add(group);
  return group;
});

const sceneStates = sceneGroups.map(() => ({ opacity: 0 }));
sceneStates[0].opacity = 1;

const cursor = document.getElementById("cursor-aura");
const mouse = { x: 0, y: 0 };
const cursorTarget = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
const cursorPos = { x: cursorTarget.x, y: cursorTarget.y };

window.addEventListener("mousemove", (event) => {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = (event.clientY / window.innerHeight) * 2 - 1;
  cursorTarget.x = event.clientX;
  cursorTarget.y = event.clientY;
});

function trackMaterial(group, material) {
  material.transparent = true;
  if (!material.userData) {
    material.userData = {};
  }
  if (material.userData.baseOpacity === undefined) {
    material.userData.baseOpacity = material.opacity ?? 1;
  }
  group.userData.materials.push(material);
}

function addMesh(group, mesh) {
  group.add(mesh);
  if (mesh.material) {
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((mat) => trackMaterial(group, mat));
    } else {
      trackMaterial(group, mesh.material);
    }
  }
  return mesh;
}

function createCanvasTexture(size, drawFn) {
  const canvasTex = document.createElement("canvas");
  canvasTex.width = size;
  canvasTex.height = size;
  const ctx = canvasTex.getContext("2d");
  drawFn(ctx, size, size);
  const texture = new THREE.CanvasTexture(canvasTex);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createHalftoneTexture(size, bgColor, dotColor, spacing, radius) {
  return createCanvasTexture(size, (ctx, w, h) => {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = dotColor;
    for (let y = 0; y <= h; y += spacing) {
      const rowOffset = (y / spacing) % 2 === 0 ? 0 : spacing / 2;
      for (let x = 0; x <= w; x += spacing) {
        ctx.beginPath();
        ctx.arc(x + rowOffset, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

function createWaveTexture(size, colors, amplitude, frequency) {
  return createCanvasTexture(size, (ctx, w, h) => {
    ctx.fillStyle = colors[0];
    ctx.fillRect(0, 0, w, h);
    const stripeHeight = h / (colors.length - 1);
    colors.slice(1).forEach((color, index) => {
      const baseY = stripeHeight * (index + 1);
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= w; x += 10) {
        const wave =
          Math.sin((x / w) * Math.PI * 2 * frequency + index) * amplitude;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    });
  });
}

function createRadialTexture(size, inner, mid, outer, edge) {
  return createCanvasTexture(size, (ctx, w, h) => {
    const gradient = ctx.createRadialGradient(
      w / 2,
      h / 2,
      w * 0.1,
      w / 2,
      h / 2,
      w * 0.5
    );
    gradient.addColorStop(0, inner);
    gradient.addColorStop(0.5, mid);
    gradient.addColorStop(0.8, outer);
    gradient.addColorStop(1, edge);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(255,255,255,0.15)";
    for (let i = 0; i < 250; i += 1) {
      ctx.beginPath();
      ctx.arc(
        Math.random() * w,
        Math.random() * h,
        Math.random() * 2 + 0.5,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  });
}

function createDotTexture(size, color) {
  return createCanvasTexture(size, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.28, 0, Math.PI * 2);
    ctx.fill();
  });
}

function addPlane(group, width, height, material, z) {
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  plane.position.z = z;
  return addMesh(group, plane);
}

function setGroupOpacity(group, opacity) {
  group.visible = opacity > 0.01;
  group.userData.materials.forEach((mat) => {
    const baseOpacity = mat.userData.baseOpacity ?? 1;
    mat.opacity = baseOpacity * opacity;
  });
}

function buildScene1(group) {
  const baseMat = new THREE.MeshBasicMaterial({ color: PALETTE.deepBlue });
  addPlane(group, 16, 9, baseMat, 0);

  const dotsTex = createHalftoneTexture(
    512,
    PALETTE.deepBlue,
    PALETTE.blue,
    12,
    2
  );
  const dotsMat = new THREE.MeshBasicMaterial({
    map: dotsTex,
    opacity: 0.6
  });
  addPlane(group, 16.2, 9.2, dotsMat, 0.01);

  const hazeTex = createHalftoneTexture(
    512,
    PALETTE.deepBlue,
    PALETTE.sky,
    26,
    1
  );
  const hazeMat = new THREE.MeshBasicMaterial({
    map: hazeTex,
    opacity: 0.18
  });
  addPlane(group, 16.4, 9.4, hazeMat, 0.02);
}

function buildScene2(group) {
  const burstTex = createRadialTexture(
    512,
    PALETTE.sun,
    PALETTE.peach,
    PALETTE.pink,
    PALETTE.deepBlue
  );
  const burstMat = new THREE.MeshBasicMaterial({
    map: burstTex,
    opacity: 0.9
  });
  addPlane(group, 12, 12, burstMat, 0);

  const ringMat = new THREE.MeshBasicMaterial({
    color: PALETTE.sun,
    opacity: 0.8
  });
  const ring = addMesh(
    group,
    new THREE.Mesh(new THREE.RingGeometry(1.4, 1.7, 64), ringMat)
  );

  const ringTwoMat = new THREE.MeshBasicMaterial({
    color: PALETTE.pink,
    opacity: 0.6
  });
  const ringTwo = addMesh(
    group,
    new THREE.Mesh(new THREE.RingGeometry(2.1, 2.25, 64), ringTwoMat)
  );

  const particleTexture = createDotTexture(64, PALETTE.cream);
  const particleMat = new THREE.PointsMaterial({
    color: PALETTE.cream,
    size: 0.08,
    map: particleTexture,
    transparent: true,
    opacity: 0.8,
    depthWrite: false
  });
  const particleCount = 700;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i += 1) {
    const radius = 0.6 + Math.random() * 3.8;
    const theta = Math.random() * Math.PI * 2;
    const phi = (Math.random() - 0.5) * Math.PI;
    positions[i * 3] = Math.cos(theta) * Math.cos(phi) * radius;
    positions[i * 3 + 1] = Math.sin(phi) * radius;
    positions[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * radius * 0.6;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const particles = addMesh(group, new THREE.Points(particleGeo, particleMat));

  group.userData.bang = { ring, ringTwo, particles };
}

function buildScene3(group) {
  const galaxyTexture = createDotTexture(64, PALETTE.cream);
  const galaxyMat = new THREE.PointsMaterial({
    color: PALETTE.cream,
    size: 0.06,
    map: galaxyTexture,
    transparent: true,
    opacity: 0.8,
    depthWrite: false
  });
  const count = 1400;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const angle = i * 0.35;
    const radius = 0.2 + i * 0.0025;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = Math.sin(angle) * radius;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
  }
  const galaxyGeo = new THREE.BufferGeometry();
  galaxyGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const galaxy = addMesh(group, new THREE.Points(galaxyGeo, galaxyMat));

  const orbitMat = new THREE.MeshBasicMaterial({
    color: PALETTE.sky,
    opacity: 0.5
  });
  const orbitOne = addMesh(
    group,
    new THREE.Mesh(new THREE.RingGeometry(2.2, 2.24, 64), orbitMat)
  );
  const orbitTwo = addMesh(
    group,
    new THREE.Mesh(new THREE.RingGeometry(2.9, 2.94, 64), orbitMat)
  );

  const earthTex = createWaveTexture(
    512,
    [PALETTE.blue, PALETTE.sky, PALETTE.pink, PALETTE.cream],
    18,
    2
  );
  const earthMat = new THREE.MeshBasicMaterial({
    map: earthTex,
    opacity: 0.95
  });
  const earth = addMesh(
    group,
    new THREE.Mesh(new THREE.CircleGeometry(0.8, 64), earthMat)
  );
  earth.position.set(2.4, -0.5, 0.1);

  group.userData.galaxy = { galaxy, orbitOne, orbitTwo, earth };
}

function buildScene4(group) {
  const waterTex = createWaveTexture(
    512,
    [PALETTE.deepBlue, PALETTE.blue, PALETTE.sky],
    24,
    2
  );
  const waterMat = new THREE.MeshBasicMaterial({
    map: waterTex,
    opacity: 0.95
  });
  addPlane(group, 16, 9, waterMat, 0);

  const mistTex = createHalftoneTexture(
    512,
    "rgba(0,0,0,0)",
    PALETTE.sky,
    14,
    1.6
  );
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    opacity: 0.4
  });
  addPlane(group, 16.1, 9.1, mistMat, 0.02);

  const bubbleTexture = createDotTexture(64, PALETTE.cream);
  const bubbleMat = new THREE.PointsMaterial({
    color: PALETTE.cream,
    size: 0.06,
    map: bubbleTexture,
    transparent: true,
    opacity: 0.6,
    depthWrite: false
  });
  const bubbleCount = 220;
  const positions = new Float32Array(bubbleCount * 3);
  const speeds = new Float32Array(bubbleCount);
  for (let i = 0; i < bubbleCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 6;
    positions[i * 3 + 2] = Math.random() * 0.6;
    speeds[i] = 0.15 + Math.random() * 0.3;
  }
  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const bubbles = addMesh(group, new THREE.Points(bubbleGeo, bubbleMat));

  group.userData.bubbles = { bubbles, positions, speeds };
}

function buildScene5(group) {
  const waterTex = createWaveTexture(
    512,
    [PALETTE.blue, PALETTE.sky, PALETTE.cream],
    16,
    1.6
  );
  const landTex = createWaveTexture(
    512,
    [PALETTE.teal, PALETTE.peach, PALETTE.pink],
    14,
    1.2
  );
  const airTex = createHalftoneTexture(512, PALETTE.cream, PALETTE.sky, 20, 1.4);

  addPlane(
    group,
    16,
    6,
    new THREE.MeshBasicMaterial({ map: waterTex, opacity: 0.9 }),
    0
  ).position.y = -1.2;

  addPlane(
    group,
    16,
    5,
    new THREE.MeshBasicMaterial({ map: landTex, opacity: 0.9 }),
    0.02
  ).position.y = 0.8;

  addPlane(
    group,
    16,
    5,
    new THREE.MeshBasicMaterial({ map: airTex, opacity: 0.6 }),
    0.04
  ).position.y = 3;

  const floaters = [];
  const floaterMat = new THREE.MeshBasicMaterial({ color: PALETTE.sun, opacity: 0.8 });
  for (let i = 0; i < 30; i += 1) {
    const circle = new THREE.Mesh(new THREE.CircleGeometry(0.08, 32), floaterMat);
    circle.position.set(
      (Math.random() - 0.5) * 10,
      -1 + Math.random() * 3,
      0.2
    );
    circle.userData.baseY = circle.position.y;
    circle.userData.speed = 0.5 + Math.random();
    addMesh(group, circle);
    floaters.push(circle);
  }

  group.userData.floaters = floaters;
}

function buildScene6(group) {
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(1.2, 0.6, 2.4, 0);
  wingShape.quadraticCurveTo(1.4, -0.6, 0, 0);

  const wingGeo = new THREE.ShapeGeometry(wingShape);
  const wingMat = new THREE.MeshBasicMaterial({ color: PALETTE.blue, opacity: 0.9 });
  const leftWing = addMesh(group, new THREE.Mesh(wingGeo, wingMat));
  leftWing.position.set(-0.2, 0.1, 0);
  leftWing.rotation.z = 0.2;

  const rightWing = addMesh(group, new THREE.Mesh(wingGeo, wingMat));
  rightWing.position.set(0.2, 0.1, 0);
  rightWing.scale.x = -1;
  rightWing.rotation.z = -0.2;

  const bodyMat = new THREE.MeshBasicMaterial({ color: PALETTE.pink, opacity: 0.9 });
  const body = addMesh(group, new THREE.Mesh(new THREE.CircleGeometry(0.25, 32), bodyMat));
  body.position.set(0, 0, 0.1);

  const cellTex = createDotTexture(64, PALETTE.cream);
  const cellMat = new THREE.PointsMaterial({
    color: PALETTE.cream,
    size: 0.05,
    map: cellTex,
    transparent: true,
    opacity: 0.7,
    depthWrite: false
  });
  const cellCount = 260;
  const positions = new Float32Array(cellCount * 3);
  for (let i = 0; i < cellCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 8;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 4;
    positions[i * 3 + 2] = -0.4;
  }
  const cellGeo = new THREE.BufferGeometry();
  cellGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const cells = addMesh(group, new THREE.Points(cellGeo, cellMat));

  group.userData.bird = { leftWing, rightWing, body, cells };
}

function buildScene7(group) {
  const whiteTex = createHalftoneTexture(512, PALETTE.cream, PALETTE.sky, 26, 1.3);
  const whiteMat = new THREE.MeshBasicMaterial({ map: whiteTex, opacity: 1 });
  addPlane(group, 16, 9, whiteMat, 0);
}

buildScene1(sceneGroups[0]);
buildScene2(sceneGroups[1]);
buildScene3(sceneGroups[2]);
buildScene4(sceneGroups[3]);
buildScene5(sceneGroups[4]);
buildScene6(sceneGroups[5]);
buildScene7(sceneGroups[6]);

gsap.registerPlugin(ScrollTrigger);

const scrollState = { progress: 0 };

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: "#scroll",
    start: "top top",
    end: "bottom bottom",
    scrub: 1,
    onUpdate: (self) => {
      scrollState.progress = self.progress;
    }
  }
});

sceneStates.forEach((state, index) => {
  const start = index * 1.0;
  timeline.to(state, { opacity: 1, duration: 0.3, ease: "none" }, start);
  timeline.to(state, { opacity: 0, duration: 0.3, ease: "none" }, start + 0.7);
});

const backgroundStart = new THREE.Color(PALETTE.deepBlue);
const backgroundEnd = new THREE.Color(PALETTE.cream);

function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();

  const whiteOut = sceneStates[6].opacity;
  const bg = backgroundStart.clone().lerp(backgroundEnd, whiteOut);
  renderer.setClearColor(bg, 1);

  const baseZ = 8 - scrollState.progress * 2;
  const targetX = mouse.x * 0.4;
  const targetY = -mouse.y * 0.3;
  camera.position.x += (targetX - camera.position.x) * 0.05;
  camera.position.y += (targetY - camera.position.y) * 0.05;
  camera.position.z += (baseZ - camera.position.z) * 0.05;
  camera.lookAt(0, 0, 0);

  cursorPos.x += (cursorTarget.x - cursorPos.x) * 0.15;
  cursorPos.y += (cursorTarget.y - cursorPos.y) * 0.15;
  cursor.style.left = `${cursorPos.x}px`;
  cursor.style.top = `${cursorPos.y}px`;

  sceneGroups.forEach((group, index) => {
    setGroupOpacity(group, sceneStates[index].opacity);
  });

  const bang = sceneGroups[1].userData.bang;
  if (bang) {
    bang.ring.scale.setScalar(1 + Math.sin(elapsed * 2) * 0.08);
    bang.ringTwo.scale.setScalar(1 + Math.sin(elapsed * 1.6) * 0.12);
    bang.particles.rotation.z += 0.001;
  }

  const galaxy = sceneGroups[2].userData.galaxy;
  if (galaxy) {
    galaxy.galaxy.rotation.z += 0.0006;
    galaxy.orbitOne.rotation.z -= 0.0008;
    galaxy.orbitTwo.rotation.z += 0.0004;
    galaxy.earth.rotation.z -= 0.001;
  }

  const bubbles = sceneGroups[3].userData.bubbles;
  if (bubbles) {
    const positions = bubbles.positions;
    for (let i = 0; i < bubbles.speeds.length; i += 1) {
      const idx = i * 3 + 1;
      positions[idx] += bubbles.speeds[i] * 0.01;
      if (positions[idx] > 3) {
        positions[idx] = -3;
      }
    }
    bubbles.bubbles.geometry.attributes.position.needsUpdate = true;
  }

  const floaters = sceneGroups[4].userData.floaters;
  if (floaters) {
    floaters.forEach((floater, index) => {
      const offset = Math.sin(elapsed * 0.8 + index) * 0.3;
      floater.position.y = floater.userData.baseY + offset;
    });
  }

  const bird = sceneGroups[5].userData.bird;
  if (bird) {
    const flap = Math.sin(elapsed * 2.2) * 0.35;
    bird.leftWing.rotation.z = 0.3 + flap;
    bird.rightWing.rotation.z = -0.3 - flap;
    bird.cells.rotation.z -= 0.0006;
  }

  renderer.render(scene, camera);
}

animate();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
