import * as THREE from 'three';

export function createRoadRibbonMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uRedProgress: { value: 0.0 }, // 0 = green, 1 = red sweeping along vUv.y
      uOpacity: { value: 0.92 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRedProgress;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        vec3 greenCol = vec3(0.13, 0.78, 0.42);
        vec3 amberCol = vec3(0.98, 0.65, 0.08);
        vec3 redCol   = vec3(0.95, 0.16, 0.16);

        float edge = smoothstep(uRedProgress - 0.12, uRedProgress + 0.04, vUv.y);
        vec3 col = mix(redCol, greenCol, edge);
        float front = exp(-pow((vUv.y - uRedProgress) * 14.0, 2.0)) * step(0.02, uRedProgress) * step(uRedProgress, 0.98);
        col = mix(col, amberCol, front * 0.85);

        // Moving chevron flow pulse
        float chev = sin((vUv.y * 28.0 - uTime * 4.0) - abs(vUv.x - 0.5) * 8.0);
        float glow = 0.82 + 0.25 * smoothstep(0.3, 0.95, chev);
        float border = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);

        gl_FragColor = vec4(col * glow, uOpacity * border);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createRadarRingMaterial(colorHex = '#38BDF8') {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;

      void main() {
        float d = length(vUv - 0.5) * 2.0;
        if (d > 1.0) discard;
        float waves = sin(d * 18.0 - uTime * 5.0);
        float ring = smoothstep(0.65, 0.96, waves) * (1.0 - d);
        float core = exp(-d * d * 12.0) * 0.55;
        float a = (ring + core) * uIntensity;
        gl_FragColor = vec4(uColor * a * 1.4, clamp(a, 0.0, 0.95));
      }
    `,
  });
}

export function createSkyDomeMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#091326') },
      uBottomColor: { value: new THREE.Color('#1E293B') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldPos;

      void main() {
        float h = clamp(normalize(vWorldPos).y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottomColor, uTopColor, smoothstep(0.25, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
