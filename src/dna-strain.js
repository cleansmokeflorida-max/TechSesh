/**
 * Creator DNA strain. Real-time helix for the Creator room.
 * Bundled to public/js/dna-strain.js so the Worker can serve it with no secrets.
 *
 * Camera: an ease-out pullback from one rung to the whole strand,
 * then drag to orbit and wheel or pinch to zoom. Rank 1 sits highest.
 * Materials: polished titanium, clear glass, and diamond. Gallery light, not neon.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const STEPS = 42;
const TURNS = 2.15;
const HEIGHT = 6.4;
const RADIUS = 1.08;
const TUBE = 0.115;

function helixPoint(t, strand) {
  const y = (t - 0.5) * HEIGHT;
  const a = t * Math.PI * 2 * TURNS + (strand ? Math.PI : 0);
  return new THREE.Vector3(Math.cos(a) * RADIUS, y, Math.sin(a) * RADIUS);
}

function smooth(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function easeOut(t) {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

function qualityFor() {
  const cores = navigator.hardwareConcurrency || 4;
  const narrow = Math.min(window.innerWidth, window.innerHeight) < 820;
  const save = navigator.connection && navigator.connection.saveData;
  const low = narrow || cores <= 4 || save;
  return {
    low,
    dpr: Math.min(window.devicePixelRatio || 1, low ? 1.15 : 1.6),
    particles: low ? 28 : 90,
    crystals: low ? 8 : 16,
    steps: low ? 24 : 42,
    dof: !low,
    transmission: !low,
    antialias: !low,
  };
}

function softSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.4, 'rgba(220,190,255,0.28)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function cardTexture(creator) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 680;
  const g = c.getContext('2d');
  g.fillStyle = '#f3efe6';
  g.fillRect(0, 0, 512, 680);
  g.strokeStyle = '#8ea4a6';
  g.lineWidth = 2;
  g.strokeRect(28, 28, 456, 624);
  g.fillStyle = '#6d675e';
  g.font = '500 22px Inter, sans-serif';
  g.fillText(creator.example ? 'EXAMPLE' : 'CREATOR DNA', 52, 88);
  g.fillStyle = '#1c1a17';
  g.font = '500 52px "Cormorant Garamond", Georgia, serif';
  const words = String(creator.name).split(' ');
  let line = '';
  let y = 250;
  words.forEach((word) => {
    const next = line ? line + ' ' + word : word;
    if (g.measureText(next).width > 400) {
      g.fillText(line, 48, y);
      line = word;
      y += 58;
    } else line = next;
  });
  if (line) g.fillText(line, 48, y);
  g.fillStyle = '#3c3832';
  g.font = '500 30px "Cormorant Garamond", Georgia, serif';
  g.fillText('Level ' + creator.level + '  ·  ' + creator.levelTitle, 52, 560);
  g.font = '22px Inter, sans-serif';
  g.fillStyle = '#6d675e';
  g.fillText('Rank ' + creator.rank, 52, 604);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function placeSegment(dummy, mesh, index, a, b, gap) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  dir.multiplyScalar(1 / (len || 1));
  dummy.position.copy(a).addScaledVector(dir, len * 0.5);
  dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  dummy.scale.set(1, Math.max(len * gap, 0.001), 1);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

export function createStrain(container, opts) {
  const reduce = !!(opts && opts.reduce);
  const onPick = opts && opts.onPick;
  const labelsRoot = container.querySelector('#dnaLabels');
  const q0 = qualityFor();
  let quality = { ...q0, dof: q0.dof && !reduce };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: quality.antialias,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
  } catch (err) {
    return null;
  }
  const gl = renderer.getContext();
  if (!gl) return null;

  renderer.setPixelRatio(quality.dpr);
  renderer.setSize(container.clientWidth || 1, container.clientHeight || 1, false);
  renderer.setClearColor(0x12141a, 1);
  if (!quality.low) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute('role', 'application');
  renderer.domElement.setAttribute('aria-label', 'Creator DNA strain. Drag to orbit. Scroll or pinch to zoom from one rung out to the whole strand. Click a glass pod to open that house.');
  container.insertBefore(renderer.domElement, container.firstChild);
  container.tabIndex = 0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x12141a);
  scene.fog = new THREE.FogExp2(0x12141a, 0.02);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(
    new THREE.BoxGeometry(24, 16, 24),
    new THREE.MeshBasicMaterial({ color: 0x1a1d24, side: THREE.BackSide }),
  ));
  function softbox(w, h, color, x, y, z) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: 4, side: THREE.DoubleSide }),
    );
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  }
  softbox(8, 4, 0xf4f7fb, 0, 5.5, -2);
  softbox(3, 6, 0xd5e2ea, -6, 1, 2);
  softbox(2.2, 2.2, 0xf0d7b4, 5, 0.4, 4);
  scene.environment = pmrem.fromScene(room, 0.02).texture;
  scene.environmentIntensity = 1.15;
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight(0xe7eef4, 0x1a1c22, 0.45));
  const key = new THREE.DirectionalLight(0xf7f4ee, 3.1);
  key.position.set(5.5, 8, 4);
  if (!quality.low) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 28;
    key.shadow.camera.left = -8;
    key.shadow.camera.right = 8;
    key.shadow.camera.top = 8;
    key.shadow.camera.bottom = -8;
    key.shadow.bias = -0.0008;
    key.shadow.radius = 3;
  }
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xd7e4ee, 1.1);
  fill.position.set(-5, 3, -2);
  scene.add(fill);
  const warm = new THREE.PointLight(0xf0d2ae, 6, 18, 2);
  warm.position.set(2.2, 0.2, 3.4);
  scene.add(warm);

  const helix = new THREE.Group();
  helix.rotation.z = 0.58;
  helix.rotation.x = 0.12;
  scene.add(helix);

  const steps = quality.steps;
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xb7bcc4,
    metalness: 1,
    roughness: 0.22,
    anisotropy: 0.75,
    anisotropyRotation: Math.PI / 2,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
    envMapIntensity: 1.2,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xc4b7a2,
    metalness: 1,
    roughness: 0.28,
    anisotropy: 0.4,
    clearcoat: 0.2,
    clearcoatRoughness: 0.4,
    envMapIntensity: 1.05,
  });
  const glowMat = new THREE.MeshPhysicalMaterial({
    color: 0xc5ccd4,
    metalness: 1,
    roughness: 0.2,
    anisotropy: 0.85,
    clearcoat: 0.4,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.35,
  });
  const transmit = quality.transmission;
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xc5d0dc,
    metalness: 0,
    roughness: 0.06,
    transmission: transmit ? 0.82 : 0,
    thickness: 0.55,
    ior: 2.42,
    dispersion: transmit ? 0.35 : 0,
    transparent: !transmit,
    opacity: transmit ? 1 : 0.72,
    envMapIntensity: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    attenuationColor: new THREE.Color(0xe7eef8),
    attenuationDistance: 1.2,
  });

  const segGeo = new THREE.CylinderGeometry(TUBE, TUBE, 1, quality.low ? 8 : 16, 1, true);
  const rodGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 8, 1);
  const coreRodGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 8, 1);
  const bracketGeo = new THREE.TorusGeometry(0.09, 0.022, 8, 16);
  const coreGeo = new THREE.OctahedronGeometry(0.055, 0);
  const shellGeo = new THREE.IcosahedronGeometry(0.085, 0);

  const strandCount = (steps - 1) * 2;
  const chromeMesh = new THREE.InstancedMesh(segGeo, chromeMat, strandCount);
  const goldMesh = new THREE.InstancedMesh(segGeo, goldMat, strandCount);
  const glowMesh = new THREE.InstancedMesh(segGeo, glowMat, strandCount);
  helix.add(chromeMesh, goldMesh, glowMesh);

  const rungCount = Math.floor(steps / 2);
  const rodMesh = new THREE.InstancedMesh(rodGeo, chromeMat, rungCount);
  const coreRodMesh = new THREE.InstancedMesh(coreRodGeo, glowMat, rungCount);
  const bracketMesh = new THREE.InstancedMesh(bracketGeo, goldMat, rungCount * 2);
  const coreMesh = new THREE.InstancedMesh(coreGeo, coreMat, rungCount);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f0ff,
    metalness: 0,
    roughness: 0.04,
    transmission: quality.transmission ? 0.92 : 0,
    thickness: 0.25,
    ior: 2.2,
    transparent: !quality.transmission,
    opacity: quality.transmission ? 1 : 0.45,
    envMapIntensity: 1.5,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const shellMesh = new THREE.InstancedMesh(shellGeo, shellMat, rungCount);
  helix.add(rodMesh, coreRodMesh, bracketMesh, coreMesh, shellMesh);

  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  let chromeN = 0;
  let goldN = 0;
  let glowN = 0;
  const rungLocals = [];

  for (let strand = 0; strand < 2; strand++) {
    for (let i = 0; i < steps - 1; i++) {
      const a = helixPoint(i / (steps - 1), strand);
      const b = helixPoint((i + 1) / (steps - 1), strand);
      const kind = i % 5;
      if (kind === 0) {
        placeSegment(dummy, glowMesh, glowN++, a, b, 0.9);
      } else if (kind === 3) {
        placeSegment(dummy, goldMesh, goldN++, a, b, 0.9);
      } else {
        placeSegment(dummy, chromeMesh, chromeN++, a, b, 0.9);
      }
    }
  }
  chromeMesh.count = chromeN;
  goldMesh.count = goldN;
  glowMesh.count = glowN;

  let rungN = 0;
  for (let i = 1; i < steps - 1; i += 2) {
    const t = i / (steps - 1);
    const a = helixPoint(t, 0);
    const b = helixPoint(t, 1);
    const mid = a.clone().lerp(b, 0.5);
    placeSegment(dummy, rodMesh, rungN, a, b, 0.78);
    placeSegment(dummy, coreRodMesh, rungN, a, b, 0.42);
    const dir = new THREE.Vector3().subVectors(b, a).normalize();
    dummy.position.copy(a).addScaledVector(dir, TUBE * 0.2);
    dummy.quaternion.setFromUnitVectors(up, dir);
    dummy.scale.set(1, 1, 1);
    dummy.rotateX(Math.PI / 2);
    dummy.updateMatrix();
    bracketMesh.setMatrixAt(rungN * 2, dummy.matrix);
    dummy.position.copy(b).addScaledVector(dir, -TUBE * 0.2);
    dummy.updateMatrix();
    bracketMesh.setMatrixAt(rungN * 2 + 1, dummy.matrix);
    dummy.position.copy(mid);
    dummy.quaternion.identity();
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    coreMesh.setMatrixAt(rungN, dummy.matrix);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    shellMesh.setMatrixAt(rungN, dummy.matrix);
    rungLocals.push(mid.clone());
    rungN++;
  }
  rodMesh.count = rungN;
  coreRodMesh.count = rungN;
  bracketMesh.count = rungN * 2;
  coreMesh.count = rungN;
  shellMesh.count = rungN;
  [chromeMesh, goldMesh, glowMesh, rodMesh, coreRodMesh, bracketMesh, coreMesh, shellMesh].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  });

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xd5dee8,
    metalness: 0,
    roughness: 0.03,
    transmission: quality.transmission ? 0.95 : 0,
    thickness: 0.35,
    ior: 2.35,
    transparent: !quality.transmission,
    opacity: quality.transmission ? 1 : 0.55,
    envMapIntensity: 1.5,
    dispersion: quality.transmission ? 0.45 : 0,
    attenuationColor: new THREE.Color(0xf7fbff),
    attenuationDistance: 0.9,
  });
  const crystalGeo = new THREE.IcosahedronGeometry(1, 0);
  const crystals = new THREE.InstancedMesh(crystalGeo, crystalMat, quality.crystals);
  for (let i = 0; i < quality.crystals; i++) {
    let t = 0.08 + (i / quality.crystals) * 0.84;
    if (Math.abs(t - 0.28) < 0.07) t += 0.1;
    const mid = helixPoint(t, 0).lerp(helixPoint(t, 1), 0.35);
    const out = mid.clone();
    out.y = 0;
    if (out.lengthSq() < 1e-4) out.set(1, 0, 0);
    out.normalize();
      const s = 0.04 + (i % 3) * 0.015;
    dummy.position.copy(mid).addScaledVector(out, 0.2);
    dummy.position.y += ((i % 5) - 2) * 0.05;
    dummy.rotation.set(i, i * 0.7, i * 0.3);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    crystals.setMatrixAt(i, dummy.matrix);
  }
  crystals.instanceMatrix.needsUpdate = true;
  helix.add(crystals);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.06,
    transmission: quality.transmission ? 1 : 0,
    thickness: 0.5,
    ior: 1.5,
    dispersion: quality.transmission ? 0.12 : 0,
    transparent: !quality.transmission,
    opacity: quality.transmission ? 1 : 0.22,
    envMapIntensity: 1.4,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  const podGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.72, 24, 1, true);
  const ringGeo = new THREE.TorusGeometry(0.36, 0.028, 10, 28);
  const pods = [];
  const rayTargets = [];

  const macroLocal = helixPoint(0.28, 0);
  const macroOut = macroLocal.clone();
  macroOut.y = 0;
  macroOut.normalize();

  let creators = [];
  let podKey = '';
  let focus = '';
  let vaultStill = null;
  let vaultVideo = null;
  let vaultVideoTex = null;
  let videoOn = false;

  function makePod(creator, t) {
    const a = helixPoint(t, 0);
    const radial = a.clone();
    radial.y = 0;
    if (radial.lengthSq() < 1e-6) radial.set(1, 0, 0);
    radial.normalize();
    const group = new THREE.Group();
    const big = creator.rank === 1 ? 1.22 : 1;
    group.position.copy(a).addScaledVector(radial, 0.5);
    group.scale.setScalar(big);
    const glass = new THREE.Mesh(podGeo, glassMat);
    const top = new THREE.Mesh(ringGeo, chromeMat);
    const bottom = new THREE.Mesh(ringGeo, chromeMat);
    top.rotation.x = bottom.rotation.x = Math.PI / 2;
    top.position.y = 0.36;
    bottom.position.y = -0.36;
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), crystalMat);
    diamond.position.y = -0.52;
    const card = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.56),
      new THREE.MeshBasicMaterial({ map: cardTexture(creator), toneMapped: false }),
    );
    card.position.y = 0.02;
    group.add(glass, top, bottom, diamond, card);
    if (creator.rank === 1) {
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 8, 5), goldMat);
      crown.position.y = 0.58;
      crown.rotation.x = Math.PI / 2;
      group.add(crown);
    }
    glass.userData.slug = creator.slug;
    card.userData.slug = creator.slug;
    helix.add(group);
    rayTargets.push(glass, card);
    const label = document.createElement('div');
    label.className = 'dna-float';
    label.innerHTML = '<strong></strong><span></span>';
    label.querySelector('strong').textContent = creator.name;
    label.querySelector('span').textContent = 'Level ' + creator.level + ' · ' + creator.levelTitle + (creator.example ? ' · Example' : '');
    if (labelsRoot) labelsRoot.appendChild(label);
    return { creator, group, card, label, local: group.position.clone() };
  }

  function layoutPods(list) {
    pods.forEach((p) => {
      helix.remove(p.group);
      if (p.label) p.label.remove();
    });
    pods.length = 0;
    rayTargets.length = 0;
    const ranked = list.slice().sort((a, b) => a.rank - b.rank);
    const n = Math.max(ranked.length - 1, 1);
    ranked.forEach((creator, index) => {
      const t = 0.88 - (index / n) * 0.46;
      pods.push(makePod(creator, t));
    });
    const dillon = pods.find((p) => p.creator.slug === 'dillon' || p.creator.rank === 1);
    if (dillon && dillon.creator.poster && !vaultStill) {
      const loader = new THREE.TextureLoader();
      loader.load('/' + String(dillon.creator.poster).replace(/^\//, ''), (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        vaultStill = tex;
        if (!videoOn) {
          dillon.card.material.map = tex;
          dillon.card.material.needsUpdate = true;
        }
      });
    }
  }

  const particleGeo = new THREE.BufferGeometry();
  const pCount = quality.particles;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 10;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 8;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 8;
  }
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(
    particleGeo,
    new THREE.PointsMaterial({
      map: softSprite(),
      color: 0xf4f1ea,
      size: 0.07,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.32,
      sizeAttenuation: true,
    }),
  );
  scene.add(particles);

  const captions = [
    { t: 0.28, text: 'Creator DNA' },
    { t: 0.55, text: 'Every product posted lifts a house.' },
    { t: 0.64, text: 'Higher on the strain, higher the rank.' },
    { t: 0.78, text: 'Glass pods hold each creator.' },
    { t: 0.88, text: 'Dillon’s vault is the top rung.' },
  ];
  const captionEls = captions.map((c) => {
    const el = document.createElement('div');
    el.className = 'dna-caption';
    el.textContent = c.text;
    if (labelsRoot) labelsRoot.appendChild(el);
    return el;
  });

  if (!quality.low) {
    [chromeMesh, goldMesh, glowMesh, rodMesh, coreMesh, shellMesh, crystals].forEach((mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.ShadowMaterial({ opacity: 0.32 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -4.15;
    floor.receiveShadow = true;
    scene.add(floor);
  }

  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 50);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  let bloom = null;
  if (!quality.low) {
    bloom = new UnrealBloomPass(new THREE.Vector2(container.clientWidth, container.clientHeight), 0.08, 0.2, 0.96);
    composer.addPass(bloom);
  }
  let bokeh = null;
  if (quality.dof) {
    bokeh = new BokehPass(scene, camera, { focus: 1.2, aperture: 0.00025, maxblur: 0.008 });
    composer.addPass(bokeh);
  }
  composer.addPass(new OutputPass());

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let zoom = reduce ? 1 : 0;
  let targetZoom = reduce ? 1 : 0;
  let orbitYaw = 0;
  let orbitPitch = 0;
  let userTook = reduce;
  let introTime = 0;
  let running = false;
  let raf = 0;
  let last = performance.now();
  let slow = 0;
  let dropped = false;
  let pointers = new Map();
  let lastPinch = 0;
  let down = null;
  let moved = false;
  let announced = '';

  function resize() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    if (bloom) bloom.setSize(w, h);
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  function project(world, el, opacity, ox, oy) {
    const v = world.clone().project(camera);
    if (v.z > 1 || opacity <= 0.02) {
      el.style.opacity = '0';
      return;
    }
    const w = container.clientWidth;
    const h = container.clientHeight;
    const x = (v.x * 0.5 + 0.5) * w + (ox || 0);
    const y = (-v.y * 0.5 + 0.5) * h + (oy || 0);
    el.style.transform = 'translate(-20%, -50%) translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    el.style.opacity = String(clamp(opacity, 0, 1));
  }

  function ensureVideo() {
    if (vaultVideo || reduce) return;
    const dillon = pods.find((p) => p.creator.video);
    if (!dillon) return;
    const video = document.createElement('video');
    video.src = '/' + String(dillon.creator.video).replace(/^\//, '');
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.preload = 'metadata';
    video.crossOrigin = 'anonymous';
    video.setAttribute('aria-hidden', 'true');
    video.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
    container.appendChild(video);
    vaultVideo = video;
    vaultVideoTex = new THREE.VideoTexture(video);
    vaultVideoTex.colorSpace = THREE.SRGBColorSpace;
  }

  function setVideo(on) {
    const dillon = pods.find((p) => p.creator.rank === 1);
    if (!dillon) return;
    if (on && !reduce) {
      ensureVideo();
      if (!vaultVideo) return;
      if (vaultVideo.paused) vaultVideo.play().catch(() => {});
      dillon.card.material.map = vaultVideoTex;
      dillon.card.material.needsUpdate = true;
      videoOn = true;
    } else if (videoOn && vaultStill) {
      if (vaultVideo) vaultVideo.pause();
      dillon.card.material.map = vaultStill;
      dillon.card.material.needsUpdate = true;
      videoOn = false;
    }
  }

  function frameCamera(dt) {
    if (!userTook && !reduce) {
      introTime += dt;
      const u = easeOut(Math.min(1, introTime / 7.6));
      zoom = u;
      targetZoom = u;
    } else {
      const k = 1 - Math.exp(-dt * (reduce ? 18 : 5.5));
      zoom += (targetZoom - zoom) * k;
    }
    const lookT = smooth(0.28, 0.62, zoom);
    const yaw = 0.55 + zoom * 1.35 + orbitYaw;
    const pitch = smooth(0.02, 0.18, zoom) + orbitPitch;
    const dist = smooth(2.15, 14.5, zoom);
    const macroLook = macroLocal.clone().applyMatrix4(helix.matrixWorld);
    const wideLook = new THREE.Vector3(0, 0.35, 0).applyMatrix4(helix.matrixWorld);
    const look = macroLook.lerp(wideLook, easeOut(zoom));
    if (focus) {
      const pod = pods.find((p) => p.creator.slug === focus);
      if (pod) {
        const pw = pod.group.getWorldPosition(new THREE.Vector3());
        look.lerp(pw, 0.72);
      }
    }
    const offset = new THREE.Vector3(
      Math.sin(yaw) * Math.cos(pitch) * dist,
      Math.sin(pitch) * dist,
      Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    camera.position.copy(look).add(offset);
    camera.lookAt(look);
    const focusDist = camera.position.distanceTo(look);
    if (bokeh) {
      bokeh.uniforms.focus.value = focusDist;
      bokeh.uniforms.aperture.value = smooth(0.00055, 0.00008, zoom);
      bokeh.uniforms.maxblur.value = smooth(0.012, 0.002, zoom);
    }
    return lookT;
  }

  function frameLabels(lookT) {
    const w = container.clientWidth;
    const h = container.clientHeight;
    pods.forEach((p) => {
      p.card.lookAt(camera.position);
      const world = p.group.getWorldPosition(new THREE.Vector3());
      const dist = camera.position.distanceTo(world);
      const near = clamp((3.1 - dist) / 1.6, 0, 1);
      const zoomIn = clamp((0.42 - zoom) / 0.2, 0, 1) * clamp((zoom - 0.05) / 0.08, 0, 1);
      let op = Math.max(near, reduce ? 0.9 : 0) * (reduce ? 1 : zoomIn);
      if (focus === p.creator.slug) op = Math.max(op, 0.95);
      const v = world.clone().project(camera);
      if (v.z > 1) op = 0;
      project(world, p.label, op, w > 700 ? 36 : 0, -18);
    });
    let best = 0;
    let bestD = Infinity;
    captions.forEach((c, i) => {
      const d = Math.abs(c.t - lookT);
      if (d < bestD) { bestD = d; best = i; }
    });
    captions.forEach((c, i) => {
      let op = i === best ? clamp(1 - bestD / 0.08, 0, 1) : 0;
      if (zoom > 0.9 || zoom < 0.04 || reduce) op = 0;
      const local = helixPoint(c.t, 0).lerp(helixPoint(c.t, 1), 0.5);
      const world = local.applyMatrix4(helix.matrixWorld);
      project(world, captionEls[i], op, 56, -36);
    });
    const closest = pods.slice().sort((a, b) => {
      const da = camera.position.distanceTo(a.group.getWorldPosition(new THREE.Vector3()));
      const db = camera.position.distanceTo(b.group.getWorldPosition(new THREE.Vector3()));
      return da - db;
    })[0];
    if (closest && zoom < 0.34 && !reduce) {
      const wantVideo = closest.creator.rank === 1 && !focus;
      setVideo(wantVideo);
      if (closest.creator.slug !== announced) {
        announced = closest.creator.slug;
        const live = document.getElementById('dnaLive');
        if (live) live.textContent = closest.creator.name + ', level ' + closest.creator.level + ' ' + closest.creator.levelTitle;
      }
    } else if (!focus) {
      setVideo(false);
    }
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduce) {
      if (pointers.size === 0) helix.rotation.y += dt * 0.16;
      const pos = particles.geometry.attributes.position;
      for (let i = 0; i < pCount; i++) {
        const y = pos.getY(i) + Math.sin(now * 0.0004 + i) * 0.0015;
        pos.setY(i, y > 4 ? -4 : y);
      }
      pos.needsUpdate = true;
    }
    const lookT = frameCamera(dt);
    frameLabels(lookT);
    composer.render();
    if (!dropped && dt > 0.026) slow++;
    else slow = Math.max(0, slow - 1);
    if (!dropped && slow > 30) {
      dropped = true;
      if (bokeh) bokeh.enabled = false;
      renderer.setPixelRatio(1);
      composer.setPixelRatio(1);
      resize();
    }
    raf = requestAnimationFrame(loop);
  }

  function ndc(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function pick(event) {
    ndc(event);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(rayTargets, false);
    if (hits[0] && hits[0].object.userData.slug && onPick) onPick(hits[0].object.userData.slug);
  }

  renderer.domElement.addEventListener('pointerdown', (event) => {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    renderer.domElement.setPointerCapture(event.pointerId);
    down = { x: event.clientX, y: event.clientY };
    moved = false;
    if (pointers.size < 2) lastPinch = 0;
  });
  renderer.domElement.addEventListener('pointermove', (event) => {
    const prev = pointers.get(event.pointerId);
    if (!prev) return;
    const dx = event.clientX - prev.x;
    const dy = event.clientY - prev.y;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (Math.hypot(event.clientX - (down ? down.x : event.clientX), event.clientY - (down ? down.y : event.clientY)) > 5) moved = true;
    if (pointers.size === 1 && (Math.abs(dx) + Math.abs(dy) > 0)) {
      orbitYaw += dx * 0.005;
      orbitPitch = clamp(orbitPitch + dy * 0.003, -0.55, 0.7);
      userTook = true;
    }
    if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinch > 0) {
        const scale = d / lastPinch;
        targetZoom = clamp(targetZoom - (scale - 1) * 0.85, 0, 1);
        userTook = true;
      }
      lastPinch = d;
    }
  });
  function endPointer(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) lastPinch = 0;
    if (down && !moved && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 6) pick(event);
    if (pointers.size === 0) down = null;
  }
  renderer.domElement.addEventListener('pointerup', endPointer);
  renderer.domElement.addEventListener('pointercancel', endPointer);
  renderer.domElement.addEventListener('wheel', (event) => {
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientHeight : 1;
    targetZoom = clamp(targetZoom + event.deltaY * scale * 0.00115, 0, 1);
    userTook = true;
  }, { passive: false });
  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', () => { renderer.domElement.style.cursor = 'grabbing'; });
  renderer.domElement.addEventListener('pointerup', () => { renderer.domElement.style.cursor = 'grab'; });

  container.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { orbitYaw -= 0.08; userTook = true; event.stopPropagation(); event.preventDefault(); }
    if (event.key === 'ArrowRight') { orbitYaw += 0.08; userTook = true; event.stopPropagation(); event.preventDefault(); }
    if (event.key === 'ArrowUp' || event.key === '+' || event.key === '=') { targetZoom = clamp(targetZoom - 0.08, 0, 1); userTook = true; event.stopPropagation(); event.preventDefault(); }
    if (event.key === 'ArrowDown' || event.key === '-' || event.key === '_') { targetZoom = clamp(targetZoom + 0.08, 0, 1); userTook = true; event.stopPropagation(); event.preventDefault(); }
  });

  return {
    setCreators(list) {
      const next = list || [];
      const key = next.map((c) => c.slug + ':' + c.rank).join('|');
      if (key === podKey) return;
      podKey = key;
      creators = next;
      layoutPods(creators);
    },
    setFocus(slug) {
      const prev = focus;
      focus = slug || '';
      if (focus) {
        userTook = true;
        targetZoom = Math.min(targetZoom, 0.2);
      } else if (prev) {
        userTook = true;
        targetZoom = 1;
        setVideo(false);
      }
    },
    nudge(delta) {
      userTook = true;
      targetZoom = clamp(targetZoom + delta, 0, 1);
    },
    frameAt(z) {
      userTook = true;
      zoom = clamp(z, 0, 1);
      targetZoom = zoom;
      const lookT = frameCamera(0);
      frameLabels(lookT);
      composer.render();
    },
    start(replay) {
      const was = running;
      running = true;
      if (!was) {
        if (replay && !reduce && !focus) {
          introTime = 0;
          userTook = false;
          zoom = 0;
          targetZoom = 0;
          orbitYaw = 0;
          orbitPitch = 0;
        }
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (vaultVideo) vaultVideo.pause();
    },
  };
}
