import * as THREE from 'three';
import { createSkyDomeMaterial } from './shaders.js';
import {
  buildHighwayWorld,
  buildDashboardPhone,
  buildPhoneSatelliteRig,
  buildCityTelemetryGrid,
  buildCoffeeStreet,
  buildIsometricMapDiorama,
  buildBerlinStreetAndWagon,
  buildRerouteIntersection,
} from './models.js';

const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 30;

function easeInOutSine(x) {
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

async function init() {
  const res = await fetch('./timeline.json');
  const timeline = await res.json();
  const SHOTS = timeline.shots;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, WIDTH / HEIGHT, 0.1, 300);

  // Sky Dome (color palette shifts per shot for rich visual variety!)
  const skyMat = createSkyDomeMaterial();
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(140, 32, 24), skyMat);
  scene.add(skyDome);

  // Lights
  const sunLight = new THREE.DirectionalLight(0xfff7e6, 2.6);
  sunLight.position.set(10, 16, 10);
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0x60a5fa, 1.1);
  fillLight.position.set(-10, 6, -8);
  scene.add(fillLight);

  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.9);
  scene.add(hemi);

  // Build all distinct 3D worlds
  const highwayWorld = buildHighwayWorld();
  scene.add(highwayWorld);

  const dashPhone = buildDashboardPhone();
  scene.add(dashPhone);

  const satRig = buildPhoneSatelliteRig();
  scene.add(satRig);

  const telemetryCity = buildCityTelemetryGrid();
  scene.add(telemetryCity);

  const coffeeStreet = buildCoffeeStreet();
  scene.add(coffeeStreet);

  const isoMap = buildIsometricMapDiorama();
  scene.add(isoMap);

  const berlinWorld = buildBerlinStreetAndWagon();
  scene.add(berlinWorld);

  const rerouteWorld = buildRerouteIntersection();
  scene.add(rerouteWorld);

  const camPos = new THREE.Vector3();
  const lookAt = new THREE.Vector3();

  function hideAll() {
    highwayWorld.visible = false;
    dashPhone.visible = false;
    satRig.visible = false;
    telemetryCity.visible = false;
    coffeeStreet.visible = false;
    isoMap.visible = false;
    berlinWorld.visible = false;
    rerouteWorld.visible = false;
  }

  function setMood(topHex, botHex, sunIntensity = 2.6, hemiIntensity = 0.9) {
    skyMat.uniforms.uTopColor.value.set(topHex);
    skyMat.uniforms.uBottomColor.value.set(botHex);
    sunLight.intensity = sunIntensity;
    hemi.intensity = hemiIntensity;
  }

  function lerpCam(ax, ay, az, bx, by, bz, lxA, lyA, lzA, lxB, lyB, lzB, u) {
    camPos.set(
      THREE.MathUtils.lerp(ax, bx, u),
      THREE.MathUtils.lerp(ay, by, u),
      THREE.MathUtils.lerp(az, bz, u)
    );
    lookAt.set(
      THREE.MathUtils.lerp(lxA, lxB, u),
      THREE.MathUtils.lerp(lyA, lyB, u),
      THREE.MathUtils.lerp(lzA, lzB, u)
    );
    camera.position.copy(camPos);
    camera.lookAt(lookAt);
  }

  window.__TOTAL_FRAMES__ = timeline.totalFrames;

  window.__RENDER_FRAME__ = (frameIndex) => {
    const t = frameIndex / FPS;
    const shot =
      SHOTS.find((s) => frameIndex >= s.startFrame && frameIndex < s.endFrame) ||
      SHOTS[SHOTS.length - 1];
    const localT = THREE.MathUtils.clamp(
      (frameIndex - shot.startFrame) / Math.max(1, shot.endFrame - shot.startFrame),
      0,
      1
    );
    const e = easeInOutSine(localT);

    hideAll();

    switch (shot.sceneId) {
      case 'highway_jam': {
        setMood('#091326', '#1E293B', 2.2, 0.85);
        highwayWorld.visible = true;
        highwayWorld.userData.ribbon.visible = true;
        highwayWorld.userData.ribbonMat.uniforms.uTime.value = t;
        highwayWorld.userData.ribbonMat.uniforms.uRedProgress.value = 0.72 + localT * 0.25;
        for (const c of highwayWorld.userData.cars) {
          c.mesh.position.z = ((c.baseZ + t * 0.55 + 24) % 48) - 24;
          if (c.mesh.userData.phoneMat) c.mesh.userData.phoneMat.color.set('#EF4444');
        }
        lerpCam(0, 12.5, 22, 0, 7.5, 13.5, 0, 0.8, -6, 0, 0.6, -8, e);
        break;
      }

      case 'phone_hud_hook': {
        setMood('#060D1C', '#0F172A', 2.0, 0.75);
        dashPhone.visible = true;
        dashPhone.userData.radarMat.uniforms.uTime.value = t;
        dashPhone.userData.phoneGroup.rotation.y = THREE.MathUtils.lerp(-0.18, 0.08, e);
        lerpCam(0.4, 0.6, 6.2, 0.0, 0.4, 4.9, 0, 0.2, 0, 0, 0.3, 0, e);
        break;
      }

      case 'phone_watching': {
        setMood('#040B1A', '#0E1F3D', 2.4, 0.9);
        satRig.visible = true;
        satRig.userData.radarMat.uniforms.uTime.value = t;
        satRig.userData.sat.rotation.y = 0.4 + localT * 0.6;
        satRig.userData.phone.rotation.y = -0.2 + localT * 0.35;
        lerpCam(0.8, -0.5, 8.6, -0.6, 1.4, 8.0, 0, -0.4, 0, 0, 1.1, 0, e);
        break;
      }

      case 'city_telemetry': {
        setMood('#050C1D', '#13264A', 2.2, 0.85);
        telemetryCity.visible = true;
        telemetryCity.userData.cloudNode.rotation.y = t * 1.4;
        for (const p of telemetryCity.userData.packets) {
          const u = (t * 0.55 + p.phase) % 1.0;
          p.pkt.position.copy(p.curve.getPoint(u));
        }
        const ang = -0.55 + e * 0.75;
        const rad = 16.5;
        camera.position.set(Math.sin(ang) * rad, 9.5, Math.cos(ang) * rad);
        camera.lookAt(0, 2.2, 0);
        break;
      }

      case 'single_car_5mph': {
        setMood('#38BDF8', '#BAE6FD', 2.9, 1.1);
        coffeeStreet.visible = true;
        const car = coffeeStreet.userData.loneCar;
        car.position.set(THREE.MathUtils.lerp(-5.5, -1.5, localT), 0.08, 0.5);
        car.rotation.y = Math.PI / 2;
        if (car.userData.phoneMat) car.userData.phoneMat.color.set('#38BDF8');
        lerpCam(-5.2, 2.6, 7.6, -1.6, 2.3, 6.8, -5.2, 0.8, -0.8, -1.5, 0.8, -0.8, e);
        break;
      }

      case 'coffee_pullover': {
        setMood('#60A5FA', '#FDE68A', 3.0, 1.15);
        coffeeStreet.visible = true;
        const car = coffeeStreet.userData.loneCar;
        const pull = easeInOutSine(localT);
        car.position.set(THREE.MathUtils.lerp(-1.5, 0.4, pull), 0.08, THREE.MathUtils.lerp(0.5, -1.7, pull));
        car.rotation.y = Math.PI / 2 - Math.sin(pull * Math.PI) * 0.35;
        if (car.userData.phoneMat) car.userData.phoneMat.color.set('#FACC15');
        lerpCam(1.2, 3.2, 8.8, 0.6, 2.7, 7.4, 0, 1.5, -4.5, 0, 1.5, -4.5, e);
        break;
      }

      case 'highway_speed_drop': {
        setMood('#0B132B', '#1C2541', 2.4, 0.9);
        highwayWorld.visible = true;
        highwayWorld.userData.ribbon.visible = true;
        highwayWorld.userData.ribbonMat.uniforms.uTime.value = t;
        // Drop from 65 (fast green) to 15 (slow red) around localT = 0.45
        const slowDown = THREE.MathUtils.smoothstep(localT, 0.35, 0.78);
        highwayWorld.userData.ribbonMat.uniforms.uRedProgress.value = slowDown;
        const speedTravel = localT * 10.0 * (1.0 - slowDown * 0.72);
        const col = new THREE.Color('#22C55E').lerp(new THREE.Color('#EF4444'), slowDown);
        for (const c of highwayWorld.userData.cars) {
          c.mesh.position.z = ((c.baseZ + speedTravel + 24) % 48) - 24;
          if (c.mesh.userData.phoneMat) c.mesh.userData.phoneMat.color.copy(col);
        }
        lerpCam(2.8, 8.5, 16.5, 0.8, 6.2, 11.2, 0, 1.0, -3, 0, 0.8, -6, e);
        break;
      }

      case 'road_turns_red': {
        setMood('#CBD5E1', '#F8FAFC', 2.8, 1.25);
        isoMap.visible = true;
        isoMap.userData.ribbonMat.uniforms.uTime.value = t;
        isoMap.userData.ribbonMat.uniforms.uRedProgress.value = THREE.MathUtils.smoothstep(localT, 0.08, 0.78);
        isoMap.userData.pulseMat.uniforms.uTime.value = t;
        isoMap.userData.pulseMat.uniforms.uIntensity.value = THREE.MathUtils.smoothstep(localT, 0.3, 0.7);
        lerpCam(11.5, 14.5, 13.5, 9.2, 11.8, 11.0, 0, 0, 0, 0, 0, -1.0, e);
        break;
      }

      case 'berlin_intro': {
        setMood('#38BDF8', '#E0F2FE', 3.0, 1.2);
        berlinWorld.visible = true;
        berlinWorld.userData.ghostRibbon.visible = false;
        berlinWorld.userData.wagonGroup.position.set(0, 0, -4);
        lerpCam(0, 11.5, 14.5, 0, 4.8, 10.5, 0, 9.0, -24, 0, 2.2, -14, e);
        break;
      }

      case 'wagon_99_phones': {
        setMood('#60A5FA', '#E0F2FE', 2.9, 1.15);
        berlinWorld.visible = true;
        berlinWorld.userData.ghostRibbon.visible = false;
        berlinWorld.userData.wagonRadarMat.uniforms.uTime.value = t;
        const wz = THREE.MathUtils.lerp(-2.5, 3.2, localT);
        berlinWorld.userData.wagonGroup.position.set(0, 0, wz);
        lerpCam(2.8, 2.2, wz + 5.6, 2.0, 2.4, wz + 4.4, 0, 1.0, wz + 0.3, 0, 0.9, wz + 0.1, e);
        break;
      }

      case 'ghost_jam_street': {
        setMood('#1E293B', '#475569', 2.5, 1.0);
        berlinWorld.visible = true;
        berlinWorld.userData.ghostRibbon.visible = true;
        berlinWorld.userData.ghostRibbonMat.uniforms.uTime.value = t;
        berlinWorld.userData.ghostRibbonMat.uniforms.uRedProgress.value = THREE.MathUtils.smoothstep(localT, 0.05, 0.65);
        berlinWorld.userData.wagonRadarMat.uniforms.uTime.value = t;
        berlinWorld.userData.wagonGroup.position.set(0, 0, localT * 1.5);
        lerpCam(0, 9.5, 6.0, 0, 18.5, 9.0, 0, 0.4, 0, 0, 0.2, -1.5, e);
        break;
      }

      case 'cars_rerouting': {
        setMood('#0F172A', '#1E293B', 2.4, 0.95);
        rerouteWorld.visible = true;
        rerouteWorld.userData.redMat.uniforms.uTime.value = t;
        for (const rc of rerouteWorld.userData.rerouteCars) {
          const u = (localT * 0.85 + rc.offset) % 1.0;
          const pt = rc.curve.getPoint(u);
          const tan = rc.curve.getTangent(u);
          rc.mesh.position.copy(pt);
          rc.mesh.lookAt(pt.clone().add(tan));
        }
        lerpCam(0.0, 17.5, 16.5, 0.0, 14.8, 13.5, 0, 0.2, 2.2, 0, 0.2, 1.8, e);
        break;
      }

      case 'driver_look_around': {
        setMood('#060B18', '#1E1B4B', 1.8, 0.65);
        highwayWorld.visible = true;
        highwayWorld.userData.ribbon.visible = true;
        highwayWorld.userData.ribbonMat.uniforms.uTime.value = t;
        highwayWorld.userData.ribbonMat.uniforms.uRedProgress.value = 1.0;
        for (const c of highwayWorld.userData.cars) {
          c.mesh.position.z = ((c.baseZ + t * 0.2 + 24) % 48) - 24;
          if (c.mesh.userData.phoneMat) c.mesh.userData.phoneMat.color.set('#EF4444');
        }
        // Low driver eye-level slow look around across surrounding brake lights
        const panX = THREE.MathUtils.lerp(-2.2, 2.2, e);
        camera.position.set(0.0, 1.55, 8.8);
        camera.lookAt(panX, 0.85, -4.0);
        break;
      }

      case 'you_are_the_traffic': {
        setMood('#040814', '#1E1B4B', 2.0, 0.75);
        highwayWorld.visible = true;
        highwayWorld.userData.ribbon.visible = true;
        highwayWorld.userData.ribbonMat.uniforms.uTime.value = t;
        highwayWorld.userData.ribbonMat.uniforms.uRedProgress.value = 1.0;
        for (const c of highwayWorld.userData.cars) {
          c.mesh.position.z = ((c.baseZ + t * 0.25 + 24) % 48) - 24;
          if (c.mesh.userData.phoneMat) c.mesh.userData.phoneMat.color.set('#EF4444');
        }
        // Dramatic ascending pull-back revealing the glowing red river of phone nodes
        lerpCam(0.0, 3.2, 10.5, 0.0, 18.5, 24.5, 0, 0.8, -2.0, 0, 0.5, -4.0, e);
        break;
      }
    }

    renderer.render(scene, camera);
  };

  window.__SCENE_READY__ = true;
}

init();
