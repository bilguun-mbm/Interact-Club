import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { isHolidaySeason } from '../constants.js';

const TRAIL_COUNT = 12;

function createSculptedEarthTexture(worldGeo) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#384468';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (worldGeo?.features) {
        const project = ([lon, lat]) => [
            ((lon + 180) / 360) * canvas.width,
            ((90 - lat) / 180) * canvas.height
        ];
        const traceRings = (rings) => {
            rings.forEach((ring) => {
                ring.forEach((pt, idx) => {
                    const [x, y] = project(pt);
                    if (idx === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                });
                ctx.closePath();
            });
        };

        let mongoliaFeat = null;
        ctx.save();
        ctx.beginPath();
        worldGeo.features.forEach((feat) => {
            if (feat.id === 'MNG' || feat.properties?.name === 'Mongolia') {
                mongoliaFeat = feat;
                return;
            }
            const g = feat.geometry;
            if (!g) return;
            if (g.type === 'Polygon') traceRings(g.coordinates);
            else if (g.type === 'MultiPolygon') g.coordinates.forEach((p) => traceRings(p));
        });
        ctx.fillStyle = '#B8C6EE';
        ctx.fill();
        ctx.strokeStyle = '#EEF3FF';
        ctx.lineWidth = 1.0;
        ctx.stroke();
        ctx.restore();

        if (mongoliaFeat?.geometry) {
            ctx.save();
            ctx.beginPath();
            if (mongoliaFeat.geometry.type === 'Polygon') traceRings(mongoliaFeat.geometry.coordinates);
            else if (mongoliaFeat.geometry.type === 'MultiPolygon') mongoliaFeat.geometry.coordinates.forEach((p) => traceRings(p));
            ctx.fillStyle = '#FF8A2B';
            ctx.fill();
            ctx.strokeStyle = '#FFD088';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.restore();
        }
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.2;
    for (let lon = -180; lon <= 180; lon += 30) {
        const x = ((lon + 180) / 360) * canvas.width;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let lat = -67.5; lat <= 67.5; lat += 22.5) {
        const y = ((90 - lat) / 180) * canvas.height;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

const POST_VERTEX_SHADER = `
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const POST_FRAGMENT_SHADER = `
precision mediump float;

uniform sampler2D tScene;
uniform vec2 uResolution;
uniform float uDpr;
uniform float uTime;
uniform float uDarkMode;
uniform float uHoliday;
uniform float uBaseIntensity;
uniform vec2 uMouse;
uniform float uHoverStrength;
uniform float uHasTrails;
uniform vec4 uTrailPos[${TRAIL_COUNT}];
uniform vec2 uTrailVel[${TRAIL_COUNT}];

varying vec2 vUv;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

float bayer2(vec2 b) {
    return 2.0 * abs(b.x - b.y) + b.y;
}

float bayer8(vec2 cellCoord) {
    vec2 p = mod(floor(cellCoord), 8.0);
    vec2 b0 = mod(p, 2.0);
    vec2 b1 = mod(floor(p * 0.5), 2.0);
    vec2 b2 = mod(floor(p * 0.25), 2.0);
    float val = bayer2(b0) * 16.0 + bayer2(b1) * 4.0 + bayer2(b2);
    return (val + 0.5) / 64.0;
}

void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    float cellSize = 1.95 * max(uDpr, 1.0);
    vec2 cellCoord = floor(gl_FragCoord.xy / cellSize);
    vec2 cellUV = (cellCoord + 0.5) * cellSize / uResolution;

    float disturb = 0.0;
    vec2 wakeVec = vec2(0.0);

    if (uHoverStrength > 0.001) {
        vec2 dm = cellUV - uMouse;
        dm.x *= aspect;
        float distM = length(dm);
        float hoverR = 0.175;
        float fallM = smoothstep(hoverR, 0.0, distM) * uHoverStrength;
        disturb = max(disturb, fallM * 0.72);
        vec2 dirM = distM > 0.0005 ? (dm / distM) : vec2(0.0);
        wakeVec += dirM * fallM * 0.028;
    }

    if (uHasTrails > 0.5) {
        for (int i = 0; i < ${TRAIL_COUNT}; i++) {
            vec4 tp = uTrailPos[i];
            if (tp.w > 0.001) {
                vec2 dt = cellUV - tp.xy;
                dt.x *= aspect;
                float distT = length(dt);
                float fallT = smoothstep(tp.z, 0.0, distT) * tp.w;
                disturb = max(disturb, fallT);
                vec2 dirT = distT > 0.0005 ? (dt / distT) : vec2(0.0);
                wakeVec += (uTrailVel[i] * 0.95 + dirT * 0.036) * fallT;
            }
        }
    }

    disturb = clamp(disturb, 0.0, 1.35);

    vec2 rnd2 = hash22(cellCoord) * 2.0 - 1.0;
    float rnd1 = hash12(cellCoord);

    vec2 sampleUV = cellUV;
    if (disturb > 0.002) {
        float angle = uTime * 2.6 + rnd2.x * 6.2831;
        vec2 swirl = vec2(cos(angle), sin(angle)) * (0.012 * disturb);
        vec2 scatter = rnd2 * (0.068 * disturb) + swirl - wakeVec;
        scatter.x /= aspect;
        sampleUV = clamp(cellUV - scatter, vec2(0.001), vec2(0.999));
    }

    vec4 sceneCol = texture2D(tScene, sampleUV);
    float mask = sceneCol.a;

    float luma = dot(sceneCol.rgb, vec3(0.299, 0.587, 0.114));
    float warmth = clamp((sceneCol.r - sceneCol.b) * 1.85, 0.0, 1.0);
    float tone = mask * clamp(luma * 0.94 + 0.12, 0.0, 1.0);

    float bayer = bayer8(cellCoord);
    float scatterJitter = (rnd1 - 0.38) * 0.52 * min(disturb, 1.0);
    float threshold = clamp(bayer + scatterJitter, 0.02, 0.98);
    float dotOn = step(threshold, tone);

    float radial = length((vUv - vec2(0.5)) * vec2(aspect * 0.72, 1.0));
    vec3 darkBg = mix(vec3(0.024, 0.045, 0.118), vec3(0.012, 0.024, 0.068), smoothstep(0.0, 1.05, radial));
    vec3 lightBg = mix(vec3(0.945, 0.953, 0.976), vec3(0.898, 0.918, 0.957), smoothstep(0.0, 1.05, radial));

    vec3 holDarkBg = mix(vec3(0.024, 0.082, 0.048), vec3(0.012, 0.042, 0.024), smoothstep(0.0, 1.05, radial));
    vec3 holLightBg = mix(vec3(0.935, 0.968, 0.948), vec3(0.878, 0.932, 0.898), smoothstep(0.0, 1.05, radial));

    vec3 normalBg = mix(lightBg, darkBg, uDarkMode);
    vec3 holidayBg = mix(holLightBg, holDarkBg, uDarkMode);
    vec3 bg = mix(normalBg, holidayBg, uHoliday);

    vec3 darkBaseDot = vec3(0.929, 0.902, 0.855);
    vec3 darkWarmDot = vec3(1.000, 0.541, 0.169);
    vec3 darkDot = mix(darkBaseDot, darkWarmDot, warmth);

    vec3 lightBaseDot = vec3(0.133, 0.157, 0.408);
    vec3 lightWarmDot = vec3(0.910, 0.365, 0.016);
    vec3 lightDot = mix(lightBaseDot, lightWarmDot, warmth);

    vec3 holDarkBaseDot = vec3(0.820, 0.955, 0.860);
    vec3 holDarkWarmDot = vec3(0.960, 0.250, 0.250);
    vec3 holDarkDot = mix(holDarkBaseDot, holDarkWarmDot, warmth);

    vec3 holLightBaseDot = vec3(0.082, 0.430, 0.220);
    vec3 holLightWarmDot = vec3(0.863, 0.149, 0.149);
    vec3 holLightDot = mix(holLightBaseDot, holLightWarmDot, warmth);

    vec3 normalDot = mix(lightDot, darkDot, uDarkMode);
    vec3 holidayDot = mix(holLightDot, holDarkDot, uDarkMode);
    vec3 dotColor = mix(normalDot, holidayDot, uHoliday);
    float presence = clamp(uBaseIntensity + min(disturb, 1.0) * 0.28, 0.0, 0.94);
    vec3 outColor = mix(bg, dotColor, dotOn * presence);

    gl_FragColor = vec4(outColor, 1.0);
}
`;

export function InteractiveSkyCanvas({ darkMode }) {
    const canvasRef = useRef(null);
    const snowCanvasRef = useRef(null);
    const darkRef = useRef(!!darkMode);
    darkRef.current = !!darkMode;

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const prefersReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

        let disposed = false;
        let rafId = 0;

        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({
                canvas,
                antialias: false,
                alpha: false,
                preserveDrawingBuffer: false,
                powerPreference: 'high-performance'
            });
        } catch {
            return;
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        renderer.setPixelRatio(dpr);
        renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
        renderer.setClearColor(0x000000, 0);

        let W = Math.max(window.innerWidth, 1);
        let H = Math.max(window.innerHeight, 1);
        renderer.setSize(W, H, false);

        const RT_SCALE = 0.42;
        const sceneRT = new THREE.WebGLRenderTarget(
            Math.max(2, Math.floor(W * dpr * RT_SCALE)),
            Math.max(2, Math.floor(H * dpr * RT_SCALE)),
            {
                minFilter: THREE.LinearFilter,
                magFilter: THREE.LinearFilter,
                format: THREE.RGBAFormat,
                depthBuffer: true,
                stencilBuffer: false
            }
        );

        const offScene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 50);

        offScene.add(new THREE.AmbientLight(0xffffff, 0.18));

        const keyLight = new THREE.DirectionalLight(0xffffff, 3.1);
        keyLight.position.set(-2.9, 3.6, 4.0);
        offScene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0xeef4ff, 1.65);
        rimLight.position.set(3.6, -0.8, -2.5);
        offScene.add(rimLight);

        const tiltGroup = new THREE.Group();
        const spinGroup = new THREE.Group();
        const sculptureInner = new THREE.Group();
        spinGroup.add(sculptureInner);
        tiltGroup.add(spinGroup);
        offScene.add(tiltGroup);

        const earthGeo = new THREE.SphereGeometry(0.256, 36, 24);
        const earthMat = new THREE.MeshStandardMaterial({
            color: 0xdce4ff,
            roughness: 0.56,
            metalness: 0.10
        });
        const earthMesh = new THREE.Mesh(earthGeo, earthMat);
        earthMesh.position.set(0, 0.33, 0);
        sculptureInner.add(earthMesh);

        let earthTex = createSculptedEarthTexture(null);
        earthMat.map = earthTex;
        earthMat.needsUpdate = true;

        const loadedDisposables = [];
        let globeRingMesh = null;
        let santaHatGroup = null;

        if (isHolidaySeason()) {
            santaHatGroup = new THREE.Group();

            const furMat = new THREE.MeshStandardMaterial({
                color: 0xeef6ff,
                roughness: 0.85,
                metalness: 0.05
            });
            const hatRedMat = new THREE.MeshStandardMaterial({
                color: 0xff2a2a,
                roughness: 0.55,
                metalness: 0.08
            });

            const brimGeo = new THREE.TorusGeometry(0.22, 0.052, 12, 26);
            const brimMesh = new THREE.Mesh(brimGeo, furMat);
            brimMesh.rotation.x = Math.PI * 0.5;
            santaHatGroup.add(brimMesh);

            const coneGeo = new THREE.ConeGeometry(0.21, 0.42, 22);
            const coneMesh = new THREE.Mesh(coneGeo, hatRedMat);
            coneMesh.position.set(0.05, 0.19, 0);
            coneMesh.rotation.z = -0.26;
            santaHatGroup.add(coneMesh);

            const pomGeo = new THREE.SphereGeometry(0.064, 14, 12);
            const pomMesh = new THREE.Mesh(pomGeo, furMat);
            pomMesh.position.set(0.11, 0.40, 0);
            santaHatGroup.add(pomMesh);

            santaHatGroup.rotation.z = -0.10;
            sculptureInner.add(santaHatGroup);
            loadedDisposables.push(furMat, hatRedMat, brimGeo, coneGeo, pomGeo);
        }

        let prevTime = performance.now();
        let currentTiltX = 0.08;
        let currentTiltZ = 0;
        let currentOffsetX = 0;

        const recenterSculpture = () => {
            const savedSpinY = spinGroup.rotation.y;
            const savedTiltX = tiltGroup.rotation.x;
            const savedTiltZ = tiltGroup.rotation.z;
            const savedOffsetX = tiltGroup.position.x;

            tiltGroup.position.set(0, 0, 0);
            tiltGroup.rotation.set(0, 0, 0);
            spinGroup.rotation.set(0, 0, 0);
            sculptureInner.position.set(0, 0, 0);
            offScene.updateMatrixWorld(true);

            const ringCenter = new THREE.Vector3(0, 0.33, 0);
            if (globeRingMesh) {
                new THREE.Box3().setFromObject(globeRingMesh).getCenter(ringCenter);
            }
            earthMesh.position.copy(ringCenter);
            if (santaHatGroup) {
                santaHatGroup.position.set(ringCenter.x, ringCenter.y + 0.30, ringCenter.z);
            }
            offScene.updateMatrixWorld(true);

            const box = new THREE.Box3().setFromObject(sculptureInner);
            const boxCenter = new THREE.Vector3();
            box.getCenter(boxCenter);

            sculptureInner.position.set(-ringCenter.x, -boxCenter.y, -ringCenter.z);

            spinGroup.rotation.y = savedSpinY;
            tiltGroup.rotation.set(savedTiltX, 0, savedTiltZ);
            tiltGroup.position.x = savedOffsetX;
            offScene.updateMatrixWorld(true);
        };
        recenterSculpture();

        const trailPos = Array.from({ length: TRAIL_COUNT }, () => new THREE.Vector4(-10, -10, 0.16, 0));
        const trailVel = Array.from({ length: TRAIL_COUNT }, () => new THREE.Vector2(0, 0));
        const mouseUv = new THREE.Vector2(0.5, 0.5);
        const mouseNdc = new THREE.Vector2(0, 0);
        let pointerActive = false;
        let hoverStrength = 0;
        let trailHead = 0;
        let prevPointerUvX = 0.5;
        let prevPointerUvY = 0.5;
        let hasPrevPointer = false;

        const postScene = new THREE.Scene();
        const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const quadGeo = new THREE.PlaneGeometry(2, 2);
        const postMat = new THREE.ShaderMaterial({
            uniforms: {
                tScene: { value: sceneRT.texture },
                uResolution: { value: new THREE.Vector2(W * dpr, H * dpr) },
                uDpr: { value: dpr },
                uTime: { value: 0 },
                uDarkMode: { value: darkRef.current ? 1 : 0 },
                uHoliday: { value: isHolidaySeason() ? 1 : 0 },
                uBaseIntensity: { value: darkRef.current ? 0.66 : 0.50 },
                uMouse: { value: mouseUv },
                uHoverStrength: { value: 0 },
                uHasTrails: { value: 0 },
                uTrailPos: { value: trailPos },
                uTrailVel: { value: trailVel }
            },
            vertexShader: POST_VERTEX_SHADER,
            fragmentShader: POST_FRAGMENT_SHADER,
            depthTest: false,
            depthWrite: false
        });
        postScene.add(new THREE.Mesh(quadGeo, postMat));

        const updateCameraFraming = () => {
            const aspect = W / Math.max(H, 1);
            camera.aspect = aspect;
            camera.position.set(0, 0, Math.max(4.25, 3.45 / Math.max(aspect, 0.55)));
            camera.lookAt(0, 0, 0);
            camera.updateProjectionMatrix();
        };
        updateCameraFraming();

        const renderPipeline = () => {
            renderer.setRenderTarget(sceneRT);
            renderer.setClearColor(0x000000, 0);
            renderer.clear(true, true, false);
            renderer.render(offScene, camera);

            renderer.setRenderTarget(null);
            renderer.render(postScene, postCamera);
        };

        let renderDirty = true;
        let currentIntensity = darkRef.current ? 0.66 : 0.50;
        let currentDarkMix = darkRef.current ? 1 : 0;
        let lastFrameMs = 0;

        const animate = (now) => {
            if (disposed || document.hidden) {
                rafId = 0;
                return;
            }

            if (!prefersReduced) {
                const activeMotion = pointerActive || Math.abs(hoverStrength) > 0.01;
                const minInterval = activeMotion ? 16 : 33;
                if (lastFrameMs && (now - lastFrameMs) < minInterval) {
                    rafId = requestAnimationFrame(animate);
                    return;
                }
                lastFrameMs = now;
            }

            const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) * 0.001));
            prevTime = now;

            const isDark = darkRef.current;

            const targetDarkMix = isDark ? 1.0 : 0.0;
            currentDarkMix += (targetDarkMix - currentDarkMix) * Math.min(1, dt * 8.0);
            postMat.uniforms.uDarkMode.value = currentDarkMix;
            postMat.uniforms.uHoliday.value = isHolidaySeason() ? 1.0 : 0.0;

            const targetIntensity = isDark ? 0.66 : 0.50;
            currentIntensity += (targetIntensity - currentIntensity) * Math.min(1, dt * 6.5);
            postMat.uniforms.uBaseIntensity.value = currentIntensity;

            tiltGroup.position.x = 0;

            if (!prefersReduced) {
                spinGroup.rotation.y += dt * 0.24;
                earthMesh.rotation.y += dt * 0.16;

                const targetTiltX = pointerActive ? (-mouseNdc.y * 0.16 + 0.06) : 0.06;
                const targetTiltZ = pointerActive ? (-mouseNdc.x * 0.11) : 0.0;
                currentTiltX += (targetTiltX - currentTiltX) * Math.min(1, dt * 4.5);
                currentTiltZ += (targetTiltZ - currentTiltZ) * Math.min(1, dt * 4.5);
                tiltGroup.rotation.x = currentTiltX;
                tiltGroup.rotation.z = currentTiltZ;

                const targetHover = pointerActive ? 1.0 : 0.0;
                hoverStrength += (targetHover - hoverStrength) * Math.min(1, dt * (pointerActive ? 10.0 : 3.2));
                postMat.uniforms.uHoverStrength.value = hoverStrength;

                const trailDecay = Math.exp(-dt * 2.4);
                const velDecay = Math.exp(-dt * 3.8);
                let anyTrail = false;
                for (let i = 0; i < TRAIL_COUNT; i++) {
                    if (trailPos[i].w > 0.001) {
                        trailPos[i].w *= trailDecay;
                        trailVel[i].multiplyScalar(velDecay);
                        if (trailPos[i].w <= 0.002) {
                            trailPos[i].w = 0;
                            trailVel[i].set(0, 0);
                        } else {
                            anyTrail = true;
                        }
                    }
                }
                postMat.uniforms.uHasTrails.value = anyTrail ? 1.0 : 0.0;

                postMat.uniforms.uTime.value += dt;
                renderPipeline();
                rafId = requestAnimationFrame(animate);
            } else if (renderDirty) {
                tiltGroup.rotation.set(0.08, 0, 0);
                spinGroup.rotation.set(0, -0.25, 0);
                renderPipeline();
                renderDirty = false;
                rafId = 0;
            }
        };

        const requestStaticRedraw = () => {
            renderDirty = true;
            if (prefersReduced && !disposed && !rafId) {
                rafId = requestAnimationFrame((now) => {
                    rafId = 0;
                    animate(now);
                });
            }
        };

        fetch('./assets/3d/world-countries.geo.json')
            .then((r) => (r.ok ? r.json() : null))
            .then((worldGeo) => {
                if (disposed || !worldGeo) return;
                const nextTex = createSculptedEarthTexture(worldGeo);
                earthMat.map = nextTex;
                earthMat.needsUpdate = true;
                earthTex.dispose();
                earthTex = nextTex;
                requestStaticRedraw();
            })
            .catch(() => {});

        const gltfLoader = new GLTFLoader();
        gltfLoader.setMeshoptDecoder(MeshoptDecoder);
        gltfLoader.load(
            './assets/3d/khasu-logo.glb',
            (gltf) => {
                if (disposed) return;
                gltf.scene.traverse((child) => {
                    if (!child.isMesh) return;
                    const oldMat = child.material;
                    if (oldMat && oldMat.dispose) oldMat.dispose();
                    if (child.geometry) loadedDisposables.push(child.geometry);

                    if (child.name.startsWith('Logo_GlobeRing')) {
                        globeRingMesh = child;
                    }
                    const isWarmAccent = child.name.startsWith('Logo_OrangeArch') || child.name.startsWith('Logo_OrbitHalo');
                    const mat = new THREE.MeshStandardMaterial({
                        color: isWarmAccent ? 0xff9030 : 0xdce4ff,
                        roughness: 0.54,
                        metalness: 0.10
                    });
                    child.material = mat;
                    loadedDisposables.push(mat);
                });
                sculptureInner.add(gltf.scene);
                recenterSculpture();
                requestStaticRedraw();
            },
            undefined,
            () => {}
        );

        const onResize = () => {
            if (disposed) return;
            W = Math.max(window.innerWidth, 1);
            H = Math.max(window.innerHeight, 1);
            const curDpr = Math.min(window.devicePixelRatio || 1, 1.25);
            renderer.setPixelRatio(curDpr);
            renderer.setSize(W, H, false);
            const pw = Math.max(2, Math.floor(W * curDpr));
            const ph = Math.max(2, Math.floor(H * curDpr));
            sceneRT.setSize(Math.max(2, Math.floor(pw * RT_SCALE)), Math.max(2, Math.floor(ph * RT_SCALE)));
            postMat.uniforms.uResolution.value.set(pw, ph);
            postMat.uniforms.uDpr.value = curDpr;
            updateCameraFraming();
            requestStaticRedraw();
        };

        const onPointerMove = (e) => {
            const uvX = THREE.MathUtils.clamp(e.clientX / Math.max(W, 1), 0, 1);
            const uvY = THREE.MathUtils.clamp(1.0 - e.clientY / Math.max(H, 1), 0, 1);
            mouseUv.set(uvX, uvY);
            mouseNdc.set(uvX * 2 - 1, uvY * 2 - 1);
            pointerActive = true;

            if (!hasPrevPointer) {
                prevPointerUvX = uvX;
                prevPointerUvY = uvY;
                hasPrevPointer = true;
            }

            const vx = THREE.MathUtils.clamp(uvX - prevPointerUvX, -0.08, 0.08);
            const vy = THREE.MathUtils.clamp(uvY - prevPointerUvY, -0.08, 0.08);
            prevPointerUvX = uvX;
            prevPointerUvY = uvY;

            const speed = Math.hypot(vx, vy);
            if (speed > 0.0012) {
                const rad = THREE.MathUtils.clamp(0.145 + speed * 1.4, 0.145, 0.25);
                const strength = THREE.MathUtils.clamp(0.62 + speed * 12.0, 0.62, 1.32);
                trailPos[trailHead].set(uvX, uvY, rad, strength);
                trailVel[trailHead].set(vx, vy);
                trailHead = (trailHead + 1) % TRAIL_COUNT;
            }
            requestStaticRedraw();
        };

        const onPointerLeave = () => {
            pointerActive = false;
            hasPrevPointer = false;
        };

        const onVisibilityChange = () => {
            if (disposed) return;
            if (document.hidden) {
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = 0;
                }
            } else if (!prefersReduced && !rafId) {
                lastFrameMs = 0;
                prevTime = performance.now();
                rafId = requestAnimationFrame(animate);
            }
        };

        window.addEventListener('resize', onResize, { passive: true });
        window.addEventListener('pointermove', onPointerMove, { passive: true });
        window.addEventListener('pointerleave', onPointerLeave, { passive: true });
        document.addEventListener('visibilitychange', onVisibilityChange);

        if (prefersReduced) {
            tiltGroup.position.x = currentOffsetX;
            tiltGroup.rotation.set(0.08, 0, 0);
            spinGroup.rotation.set(0, -0.25, 0);
            postMat.uniforms.uDarkMode.value = currentDarkMix;
            postMat.uniforms.uBaseIntensity.value = currentIntensity;
            renderPipeline();
        } else {
            rafId = requestAnimationFrame(animate);
        }

        return () => {
            disposed = true;
            cancelAnimationFrame(rafId);
            window.removeEventListener('resize', onResize);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerleave', onPointerLeave);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            earthGeo.dispose();
            earthMat.dispose();
            if (earthTex) earthTex.dispose();
            quadGeo.dispose();
            postMat.dispose();
            sceneRT.dispose();
            loadedDisposables.forEach((d) => {
                if (d && typeof d.dispose === 'function') d.dispose();
            });
            renderer.dispose();
        };
    }, []);

    useEffect(() => {
        const snowCanvas = snowCanvasRef.current;
        if (!snowCanvas || !isHolidaySeason()) return;
        const ctx = snowCanvas.getContext('2d');
        if (!ctx) return;

        const prefersReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        let W = window.innerWidth;
        let H = window.innerHeight;
        let rafId = 0;
        let lastMs = 0;

        const resize = () => {
            W = window.innerWidth;
            H = window.innerHeight;
            snowCanvas.width = W;
            snowCanvas.height = H;
        };
        resize();

        const flakes = Array.from({ length: 65 }, () => ({
            x: Math.random() * W,
            y: Math.random() * H,
            r: 1.4 + Math.random() * 2.6,
            vy: 22 + Math.random() * 34,
            vx: -8 + Math.random() * 16,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.38 + Math.random() * 0.48
        }));

        const sparkles = Array.from({ length: 18 }, (_, i) => ({
            x: Math.random() * W,
            y: Math.random() * H,
            size: 3 + Math.random() * 4,
            phase: Math.random() * Math.PI * 2,
            speed: 1.4 + Math.random() * 1.8,
            color: i % 3 === 0 ? '#FBBF24' : (i % 3 === 1 ? '#EF4444' : '#22C55E')
        }));

        const draw = (now) => {
            if (document.hidden) {
                rafId = 0;
                return;
            }
            if (!prefersReduced && lastMs && (now - lastMs) < 33) {
                rafId = requestAnimationFrame(draw);
                return;
            }
            const dt = lastMs ? Math.min(0.05, (now - lastMs) * 0.001) : 0.016;
            lastMs = now;
            const t = now * 0.001;
            const isDark = darkRef.current;

            ctx.clearRect(0, 0, W, H);

            // Soft falling snow
            ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.92)';
            for (let i = 0; i < flakes.length; i++) {
                const f = flakes[i];
                if (!prefersReduced) {
                    f.y += f.vy * dt;
                    f.x += (f.vx + Math.sin(t * 1.2 + f.phase) * 14) * dt;
                    if (f.y > H + 8) { f.y = -8; f.x = Math.random() * W; }
                    if (f.x > W + 8) f.x = -8;
                    if (f.x < -8) f.x = W + 8;
                }
                ctx.globalAlpha = f.alpha;
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                ctx.fill();
            }

            // Subtle New Year 4-point star sparkles (gold / crimson / emerald)
            for (let i = 0; i < sparkles.length; i++) {
                const s = sparkles[i];
                const pulse = 0.2 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
                ctx.globalAlpha = pulse * (isDark ? 0.75 : 0.55);
                ctx.fillStyle = s.color;
                ctx.beginPath();
                ctx.moveTo(s.x, s.y - s.size);
                ctx.lineTo(s.x + s.size * 0.24, s.y - s.size * 0.24);
                ctx.lineTo(s.x + s.size, s.y);
                ctx.lineTo(s.x + s.size * 0.24, s.y + s.size * 0.24);
                ctx.lineTo(s.x, s.y + s.size);
                ctx.lineTo(s.x - s.size * 0.24, s.y + s.size * 0.24);
                ctx.lineTo(s.x - s.size, s.y);
                ctx.lineTo(s.x - s.size * 0.24, s.y - s.size * 0.24);
                ctx.closePath();
                ctx.fill();
            }

            ctx.globalAlpha = 1;
            if (!prefersReduced) {
                rafId = requestAnimationFrame(draw);
            }
        };

        const onVisibility = () => {
            if (document.hidden && rafId) {
                cancelAnimationFrame(rafId);
                rafId = 0;
            } else if (!document.hidden && !prefersReduced && !rafId) {
                lastMs = 0;
                rafId = requestAnimationFrame(draw);
            }
        };

        window.addEventListener('resize', resize, { passive: true });
        document.addEventListener('visibilitychange', onVisibility);
        rafId = requestAnimationFrame(draw);

        return () => {
            cancelAnimationFrame(rafId);
            window.removeEventListener('resize', resize);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

    return (
        <>
            <canvas
                ref={canvasRef}
                className="fixed inset-0 pointer-events-none z-0"
                aria-hidden="true"
            />
            {isHolidaySeason() && (
                <canvas
                    ref={snowCanvasRef}
                    className="fixed inset-0 pointer-events-none z-0"
                    aria-hidden="true"
                />
            )}
        </>
    );
}
