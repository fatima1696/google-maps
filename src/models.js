import * as THREE from 'three';
import { createRoadRibbonMaterial, createRadarRingMaterial } from './shaders.js';

function makePhoneMapTexture(redAhead = true) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 900;
  const ctx = c.getContext('2d');

  // Clean dark-mode Google Maps UI
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 512, 900);

  // City blocks
  ctx.fillStyle = '#334155';
  const blocks = [
    [24, 90, 150, 180], [330, 80, 155, 210],
    [24, 310, 145, 230], [335, 330, 150, 210],
    [24, 580, 150, 220], [335, 580, 150, 220],
  ];
  for (const [x, y, w, h] of blocks) {
    ctx.fillRect(x, y, w, h);
  }

  // Side streets
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 280, 512, 24);
  ctx.fillRect(0, 550, 512, 24);

  // Main route highway
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(206, 0, 100, 900);

  // Green lower stretch, Red traffic jam ahead
  ctx.fillStyle = '#22C55E';
  ctx.fillRect(228, 430, 56, 470);

  ctx.fillStyle = redAhead ? '#EF4444' : '#22C55E';
  ctx.fillRect(228, 0, 56, 440);

  // Glowing navigation arrow
  ctx.save();
  ctx.translate(256, 660);
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(36, 36);
  ctx.lineTo(0, 18);
  ctx.lineTo(-36, 36);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Top ETA banner
  ctx.fillStyle = redAhead ? '#B91C1C' : '#15803D';
  ctx.fillRect(24, 24, 464, 86);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(redAhead ? '+24 MIN DELAY' : 'CLEAR ROUTE', 256, 82);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBuildingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 20; y < 490; y += 36) {
    for (let x = 20; x < 236; x += 36) {
      const lit = ((x * 13 + y * 7) % 11) > 4;
      ctx.fillStyle = lit ? '#FEF08A' : '#0F172A';
      ctx.fillRect(x, y, 20, 22);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildStylizedCar(colorHex = 0x3b82f6, withPhone = false) {
  const car = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.32,
    metalness: 0.25,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.15,
    metalness: 0.6,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

  // Lower chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 1.95), bodyMat);
  chassis.position.y = 0.30;
  car.add(chassis);

  // Upper cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.34, 1.05), cabinMat);
  cabin.position.set(0, 0.62, -0.05);
  car.add(cabin);

  // 4 wheels
  const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-0.48, 0.56], [0.48, 0.56], [-0.48, -0.56], [0.48, -0.56]]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.18, wz);
    car.add(w);
  }

  // Headlights (+Z front) & brake lights (-Z rear)
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const lx of [-0.30, 0.30]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.10, 0.05), headMat);
    hl.position.set(lx, 0.32, 0.98);
    car.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.05), tailMat);
    tl.position.set(lx, 0.34, -0.98);
    car.add(tl);
  }

  let phoneMat = null;
  if (withPhone) {
    phoneMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const phone = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.06), phoneMat);
    phone.position.set(0, 1.35, 0);
    car.add(phone);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6 })
    );
    stem.position.set(0, 0.96, 0);
    car.add(stem);
  }

  car.userData = { bodyMat, tailMat, phoneMat };
  return car;
}

export function buildHighwayWorld() {
  const group = new THREE.Group();

  // Ground dark city plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 90),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  group.add(ground);

  // 4-lane highway asphalt deck (along Z axis)
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.16, 70),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 })
  );
  road.position.y = 0.0;
  group.add(road);

  // Dashed lane dividers
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  for (let z = -32; z <= 32; z += 3.2) {
    for (const x of [-1.75, 0, 1.75]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.02, 1.4), stripeMat);
      s.position.set(x, 0.09, z);
      group.add(s);
    }
  }

  // Side guardrails
  const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 });
  for (const x of [-3.65, 3.65]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.45, 70), railMat);
    rail.position.set(x, 0.28, 0);
    group.add(rail);
  }

  // Glowing traffic ribbon floating over road
  const ribbonMat = createRoadRibbonMaterial();
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 68), ribbonMat);
  ribbon.rotation.x = -Math.PI / 2;
  ribbon.position.y = 0.14;
  group.add(ribbon);

  // Stylized twilight skyline buildings flanking highway
  const bTex = makeBuildingTexture();
  const bMat = new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.55, metalness: 0.2 });
  const heights = [6, 10, 7.5, 13, 8, 11, 6.5, 14, 9, 12];
  for (let i = 0; i < 10; i++) {
    const z = -26 + i * 5.8;
    const hL = heights[i];
    const hR = heights[(i + 3) % heights.length];
    const bL = new THREE.Mesh(new THREE.BoxGeometry(4.2, hL, 4.4), bMat);
    bL.position.set(-7.6, hL / 2, z);
    group.add(bL);

    const bR = new THREE.Mesh(new THREE.BoxGeometry(4.2, hR, 4.4), bMat);
    bR.position.set(7.6, hR / 2, z);
    group.add(bR);
  }

  // Fleet of cars on the 4 lanes
  const palette = [0x3b82f6, 0xe2e8f0, 0xf59e0b, 0x64748b, 0x10b981, 0xef4444];
  const lanes = [-2.55, -0.88, 0.88, 2.55];
  const cars = [];
  for (let i = 0; i < 28; i++) {
    const lane = lanes[i % 4];
    const row = Math.floor(i / 4);
    const car = buildStylizedCar(palette[i % palette.length], true);
    const baseZ = -22 + row * 6.2 + (i % 4) * 1.1;
    car.position.set(lane, 0.08, baseZ);
    group.add(car);
    cars.push({ mesh: car, lane, baseZ });
  }

  group.userData = { ribbonMat, ribbon, cars };
  return group;
}

export function buildDashboardPhone() {
  const group = new THREE.Group();

  // Dashboard curve below
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 1.4, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.2 })
  );
  dash.position.set(0, -2.1, -0.6);
  group.add(dash);

  // Steering wheel rim hint at bottom-left
  const wheel = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.11, 14, 40),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
  );
  wheel.position.set(-1.7, -1.7, 0.65);
  group.add(wheel);

  // Phone body
  const phoneGroup = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 3.45, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.22 })
  );
  phoneGroup.add(body);

  const screenMat = new THREE.MeshBasicMaterial({ map: makePhoneMapTexture(true) });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 3.18), screenMat);
  screen.position.z = 0.085;
  phoneGroup.add(screen);

  // Floating glowing GPS pulse ring behind phone
  const radarMat = createRadarRingMaterial('#EF4444');
  const radar = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), radarMat);
  radar.position.set(0, 0.3, -0.45);
  phoneGroup.add(radar);

  phoneGroup.position.set(0, 0.35, 0);
  group.add(phoneGroup);

  group.userData = { phoneGroup, radarMat };
  return group;
}

export function buildPhoneSatelliteRig() {
  const group = new THREE.Group();

  // Floating smartphone at bottom
  const phone = new THREE.Group();
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 2.45, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.25 })
  );
  phone.add(frame);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.26, 2.22),
    new THREE.MeshBasicMaterial({ map: makePhoneMapTexture(false) })
  );
  screen.position.z = 0.075;
  phone.add(screen);
  phone.position.set(0, -1.75, 0);
  phone.rotation.x = -0.35;
  group.add(phone);

  // Expanding cyan radar rings around phone
  const radarMat = createRadarRingMaterial('#38BDF8');
  const radar = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), radarMat);
  radar.rotation.x = -Math.PI / 2;
  radar.position.set(0, -1.7, 0);
  group.add(radar);

  // Vertical data uplink beam
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.18, 4.8, 16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
  );
  beam.position.set(0, 0.65, 0);
  group.add(beam);

  // Orbiting GPS satellite at top
  const sat = new THREE.Group();
  const satBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.75, 0.75),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.22 })
  );
  sat.add(satBody);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.5, roughness: 0.25 });
  for (const sx of [-1.45, 1.45]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.68), wingMat);
    wing.position.x = sx;
    sat.add(wing);
  }
  const dish = new THREE.Mesh(
    new THREE.ConeGeometry(0.35, 0.28, 20),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 })
  );
  dish.position.y = -0.52;
  sat.add(dish);
  sat.position.set(0, 2.9, 0);
  sat.rotation.set(0.25, 0.4, -0.15);
  group.add(sat);

  group.userData = { phone, sat, radarMat };
  return group;
}

export function buildCityTelemetryGrid() {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 32),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
  );
  base.rotation.x = -Math.PI / 2;
  group.add(base);

  const grid = new THREE.GridHelper(28, 28, 0x38bdf8, 0x1e293b);
  grid.position.y = 0.02;
  group.add(grid);

  const bMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 });
  const coords = [
    [-5, -5, 3.2], [-2, -5, 4.5], [2, -5, 2.8], [5, -5, 3.9],
    [-5, 2, 2.6], [-2, 2, 5.2], [2, 2, 3.1], [5, 2, 4.2],
    [-5, 5, 3.5], [5, 5, 2.9],
  ];
  for (const [x, z, h] of coords) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.9, h, 1.9), bMat);
    b.position.set(x, h / 2, z);
    group.add(b);
  }

  // Central glowing server/cloud beacon above city
  const cloudNode = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 1),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      metalness: 0.4,
      roughness: 0.2,
    })
  );
  cloudNode.position.set(0, 6.2, 0);
  group.add(cloudNode);

  // Parabolic data arcs + animated packet spheres
  const arcOrigins = [
    [-6, -1.5], [-3.2, -1.5], [0, -1.5], [3.5, -1.5], [6, -1.5],
    [-1.5, -6], [-1.5, 4.5], [3.0, 4.5],
  ];
  const packets = [];
  const arcMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38 });
  const pktMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  arcOrigins.forEach(([ox, oz], idx) => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ox, 0.25, oz),
      new THREE.Vector3(ox * 0.45, 4.2, oz * 0.45),
      new THREE.Vector3(0, 6.2, 0)
    );
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.035, 8, false), arcMat);
    group.add(tube);

    const pkt = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), pktMat);
    group.add(pkt);
    packets.push({ pkt, curve, phase: idx * 0.17 });
  });

  group.userData = { cloudNode, packets };
  return group;
}

export function buildCoffeeStreet() {
  const group = new THREE.Group();

  // Warm daylight road + sidewalk
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 16),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
  );
  road.rotation.x = -Math.PI / 2;
  group.add(road);

  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.22, 6),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 })
  );
  sidewalk.position.set(0, 0.11, -5.2);
  group.add(sidewalk);

  // Cozy Coffee Shop building
  const shop = new THREE.Group();
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 3.6, 3.4),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 })
  );
  wall.position.set(0, 1.9, -6.4);
  shop.add(wall);

  const windowGlow = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 1.5, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  windowGlow.position.set(0, 1.4, -4.68);
  shop.add(windowGlow);

  // Striped café awning
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.12, 1.35),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xdc2626 : 0xffffff, roughness: 0.6 })
    );
    stripe.position.set(-1.87 + i * 0.75, 2.55, -4.3);
    stripe.rotation.x = 0.25;
    shop.add(stripe);
  }

  // Stylized giant 3D coffee cup sign on roof
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.42, 0.95, 24),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
  );
  cup.position.set(0, 4.2, -5.8);
  shop.add(cup);
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.51, 0.47, 0.36, 24),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 })
  );
  sleeve.position.set(0, 4.18, -5.8);
  shop.add(sleeve);
  group.add(shop);

  // Trees
  for (const tx of [-5.2, 5.2]) {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 1.4, 10),
      new THREE.MeshStandardMaterial({ color: 0x78350f })
    );
    trunk.position.set(tx, 0.8, -4.2);
    group.add(trunk);
    const crown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.95, 1),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 })
    );
    crown.position.set(tx, 2.0, -4.2);
    group.add(crown);
  }

  // Single car pulling over slowly
  const loneCar = buildStylizedCar(0xfacc15, true);
  loneCar.rotation.y = Math.PI / 2;
  group.add(loneCar);

  group.userData = { loneCar };
  return group;
}

export function buildIsometricMapDiorama() {
  const group = new THREE.Group();

  // Clean light Google Maps ground
  const mapPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 })
  );
  mapPlane.rotation.x = -Math.PI / 2;
  group.add(mapPlane);

  // Clean extruded white/grey city map blocks
  const blockMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  for (let gx = -3; gx <= 3; gx++) {
    for (let gz = -3; gz <= 3; gz++) {
      if (gx === 0) continue; // leave central avenue clear
      const h = 0.6 + ((Math.abs(gx * 7 + gz * 11)) % 5) * 0.42;
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.1, h, 2.1), blockMat);
      b.position.set(gx * 3.1, h / 2, gz * 3.1);
      group.add(b);
    }
  }

  // Main highway ribbon sweeping from green -> red
  const ribbonMat = createRoadRibbonMaterial();
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 26), ribbonMat);
  ribbon.rotation.x = -Math.PI / 2;
  ribbon.position.y = 0.06;
  group.add(ribbon);

  // Expanding red shockwave ring
  const pulseMat = createRadarRingMaterial('#EF4444');
  const pulse = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), pulseMat);
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.08;
  group.add(pulse);

  group.userData = { ribbonMat, pulseMat };
  return group;
}

export function buildBerlinStreetAndWagon() {
  const group = new THREE.Group();

  // Daylight Berlin avenue
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 60),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
  );
  road.rotation.x = -Math.PI / 2;
  group.add(road);

  // Sidewalks
  const walkMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.9 });
  for (const sx of [-7.5, 7.5]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 60), walkMat);
    sw.position.set(sx, 0.1, 0);
    group.add(sw);
  }

  // European pastel/terracotta buildings lining Berlin street
  const bColors = [0xfde68a, 0xfecaca, 0xe2e8f0, 0xfed7aa, 0xddd6fe];
  for (let i = 0; i < 8; i++) {
    const z = -22 + i * 6.5;
    for (const side of [-1, 1]) {
      const h = 5.5 + (i % 3) * 1.4;
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, h, 5.4),
        new THREE.MeshStandardMaterial({ color: bColors[(i + (side > 0 ? 2 : 0)) % bColors.length], roughness: 0.72 })
      );
      b.position.set(side * 9.8, h / 2, z);
      group.add(b);
    }
  }

  // Iconic stylized Berlin TV Tower (Fernsehturm) in background
  const tower = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.65, 16, 20),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  );
  shaft.position.y = 8;
  tower.add(shaft);
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 24, 24),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 })
  );
  sphere.position.y = 14.2;
  tower.add(sphere);
  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.18, 6.5, 12),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
  );
  spire.position.y = 18.6;
  tower.add(spire);
  tower.position.set(0, 0, -28);
  group.add(tower);

  // Red Ghost-Jam hologram overlay (toggled in Shot 11)
  const ghostRibbonMat = createRoadRibbonMaterial();
  ghostRibbonMat.uniforms.uRedProgress.value = 1.0;
  const ghostRibbon = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 56), ghostRibbonMat);
  ghostRibbon.rotation.x = -Math.PI / 2;
  ghostRibbon.position.y = 0.05;
  ghostRibbon.visible = false;
  group.add(ghostRibbon);

  // Hero Little Red Wagon packed with 99 instanced glowing smartphones!
  const wagonGroup = new THREE.Group();
  const redPaint = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.35 });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.52, 2.3), redPaint);
  bed.position.y = 0.58;
  wagonGroup.add(bed);

  const wGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.14, 18);
  wGeo.rotateZ(Math.PI / 2);
  const wMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  for (const [wx, wz] of [[-0.82, 0.78], [0.82, 0.78], [-0.82, -0.78], [0.82, -0.78]]) {
    const wh = new THREE.Mesh(wGeo, wMat);
    wh.position.set(wx, 0.26, wz);
    wagonGroup.add(wh);
  }

  // Pull handle
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.9, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 })
  );
  handle.position.set(0, 1.05, 1.75);
  handle.rotation.x = 0.65;
  wagonGroup.add(handle);

  // 99 instanced glowing smartphones mounded in the wagon!
  const phoneGeo = new THREE.BoxGeometry(0.14, 0.05, 0.26);
  const phoneMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const phones99 = new THREE.InstancedMesh(phoneGeo, phoneMat, 99);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 99; i++) {
    const layer = Math.floor(i / 25);
    const idx = i % 25;
    const gx = (idx % 5) - 2;
    const gz = Math.floor(idx / 5) - 2;
    const jitterX = Math.sin(i * 12.9) * 0.06;
    const jitterZ = Math.cos(i * 7.3) * 0.08;
    const dome = (1.0 - (Math.abs(gx) + Math.abs(gz)) * 0.11) * 0.22;
    dummy.position.set(gx * 0.25 + jitterX, 0.86 + layer * 0.09 + dome, gz * 0.38 + jitterZ);
    dummy.rotation.set(Math.sin(i * 3.1) * 0.22, Math.cos(i * 5.7) * 0.6, Math.sin(i * 2.3) * 0.2);
    dummy.updateMatrix();
    phones99.setMatrixAt(i, dummy.matrix);
  }
  wagonGroup.add(phones99);

  // Glowing GPS radar ring pulsing from the wagon
  const wagonRadarMat = createRadarRingMaterial('#EF4444');
  const wagonRadar = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), wagonRadarMat);
  wagonRadar.rotation.x = -Math.PI / 2;
  wagonRadar.position.y = 1.45;
  wagonGroup.add(wagonRadar);

  // Stylized artist walking in front pulling handle
  const artist = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.6 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.65, 8, 14), coatMat);
  torso.position.y = 1.25;
  artist.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), skinMat);
  head.position.y = 1.92;
  artist.add(head);
  for (const lx of [-0.14, 0.14]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.55, 6, 10), coatMat);
    leg.position.set(lx, 0.42, 0);
    artist.add(leg);
  }
  artist.position.set(0, 0, 2.55);
  wagonGroup.add(artist);

  group.add(wagonGroup);
  group.userData = { wagonGroup, ghostRibbon, ghostRibbonMat, wagonRadarMat };
  return group;
}

export function buildRerouteIntersection() {
  const group = new THREE.Group();

  // Light clean city ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  group.add(ground);

  // Cross roads: central blocked red avenue (Z) + horizontal cross street (X)
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
  const mainAve = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 32), roadMat);
  group.add(mainAve);
  const crossAve = new THREE.Mesh(new THREE.BoxGeometry(32, 0.08, 3.6), roadMat);
  crossAve.position.z = 4.0;
  group.add(crossAve);

  // Red ghost jam ribbon blocking central avenue (z from -14 to +3.0)
  const redMat = createRoadRibbonMaterial();
  redMat.uniforms.uRedProgress.value = 1.0;
  const redZone = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 16), redMat);
  redZone.rotation.x = -Math.PI / 2;
  redZone.position.set(0, 0.10, -5.0);
  group.add(redZone);

  // Corner city blocks (pushed back slightly so intersection + rerouting cars are 100% unobstructed)
  const bMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
  for (const [bx, bz] of [[-6.5, -4.5], [6.5, -4.5], [-6.8, 11.2], [6.8, 11.2]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 5.2), bMat);
    b.position.set(bx, 1.3, bz);
    group.add(b);
  }

  // Glowing cyan reroute curved guide tubes turning left & right at z=4.0
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const dir of [-1, 1]) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(dir * 0.7, 0.25, 11.5),
      new THREE.Vector3(dir * 0.7, 0.25, 4.0),
      new THREE.Vector3(dir * 10.5, 0.25, 4.0)
    );
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.12, 10, false), arrowMat));
  }

  // Animated cars turning away onto side streets
  const rerouteCars = [];
  const colors = [0x3b82f6, 0xfacc15, 0xe2e8f0, 0x10b981, 0xf97316, 0xa855f7];
  for (let i = 0; i < 6; i++) {
    const dir = i % 2 === 0 ? -1 : 1;
    const car = buildStylizedCar(colors[i], false);
    group.add(car);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(dir * 0.7, 0.08, 12.5),
      new THREE.Vector3(dir * 0.7, 0.08, 4.0),
      new THREE.Vector3(dir * 12.5, 0.08, 4.0)
    );
    rerouteCars.push({ mesh: car, curve, offset: (i * 0.18) % 1.0 });
  }

  group.userData = { redMat, rerouteCars };
  return group;
}
