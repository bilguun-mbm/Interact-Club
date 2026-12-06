import React, { useEffect, useRef } from 'react';

export function InteractiveSkyCanvas({ darkMode }) {
    const canvasRef = useRef(null);
    const darkRef = useRef(darkMode);
    darkRef.current = darkMode;

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduced) return;

        let W = window.innerWidth;
        let H = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        let stars = [];
        let clouds = [];

        const resize = () => {
            const prevW = W || window.innerWidth;
            const prevH = H || window.innerHeight;
            W = window.innerWidth;
            H = window.innerHeight;
            canvas.width = Math.floor(W * dpr);
            canvas.height = Math.floor(H * dpr);
            canvas.style.width = `${W}px`;
            canvas.style.height = `${H}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            // Proportionally redistribute stars & clouds across full viewport whenever size changes
            if (prevW > 0 && prevH > 0 && (W !== prevW || H !== prevH)) {
                const sx = W / prevW;
                const sy = H / prevH;
                for (let i = 0; i < stars.length; i++) {
                    stars[i].bx *= sx;
                    stars[i].x *= sx;
                    stars[i].by *= sy;
                    stars[i].y *= sy;
                }
                for (let i = 0; i < clouds.length; i++) {
                    clouds[i].x *= sx;
                    clouds[i].y *= sy;
                }
            }
        };
        resize();

        // Procedural 2D Value Noise + Quintic fBm + Domain Warping for authentic volumetric clouds
        const makeHash2 = (seed) => (ix, iy) => {
            const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
            return n - Math.floor(n);
        };
        const makeFbm = (seed) => {
            const hash2 = makeHash2(seed);
            const noise2 = (x, y) => {
                const ix = Math.floor(x);
                const iy = Math.floor(y);
                const fx = x - ix;
                const fy = y - iy;
                const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
                const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
                const a = hash2(ix, iy);
                const b = hash2(ix + 1, iy);
                const c = hash2(ix, iy + 1);
                const d = hash2(ix + 1, iy + 1);
                return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
            };
            return (x, y, octaves = 5) => {
                let val = 0;
                let amp = 0.52;
                let freq = 1;
                let norm = 0;
                for (let o = 0; o < octaves; o++) {
                    val += noise2(x * freq, y * freq) * amp;
                    norm += amp;
                    freq *= 2.04;
                    amp *= 0.5;
                }
                return val / norm;
            };
        };

        const createVolumetricCloudTexture = (seed, isCirrus = false) => {
            const tw = isCirrus ? 256 : 224;
            const th = isCirrus ? 136 : 168;
            const off = document.createElement('canvas');
            off.width = tw;
            off.height = th;
            const octx = off.getContext('2d');
            const img = octx.createImageData(tw, th);
            const data = img.data;
            const fbm = makeFbm(seed);
            const fbmWarp = makeFbm(seed + 19.3);

            for (let py = 0; py < th; py++) {
                const ny = (py / (th - 1)) * 2 - 1;
                for (let px = 0; px < tw; px++) {
                    const nx = (px / (tw - 1)) * 2 - 1;

                    // Elliptical soft base distance with organic noise-perturbed silhouette (zero circular stamps)
                    const ex = nx * (isCirrus ? 1.02 : 1.05);
                    const ey = ny * (isCirrus ? 1.18 : 1.12);
                    const r2 = ex * ex + ey * ey;
                    if (r2 >= 1.0) continue;

                    const u = (nx + 1) * (isCirrus ? 2.4 : 2.1) + seed * 1.7;
                    const v = (ny + 1) * (isCirrus ? 1.6 : 1.85) + seed * 1.1;

                    const qx = fbmWarp(u, v, 3) - 0.5;
                    const qy = fbmWarp(u + 3.4, v + 1.9, 3) - 0.5;
                    const n = fbm(u + qx * 0.85, v + qy * 0.75, 5);

                    // Smooth edge feathering to 0 well before canvas border
                    const edge = 1 - r2;
                    const envelope = edge * edge * (3 - 2 * edge);
                    const threshold = isCirrus ? 0.34 : 0.28;
                    const rawDensity = Math.max(0, (n * 0.78 + envelope * 0.52 - threshold) / (1 - threshold));
                    const density = Math.min(1, rawDensity * envelope * (isCirrus ? 1.15 : 1.75));
                    if (density <= 0.004) continue;

                    // Directional Mie-scattering sunlight from upper-left + cool sky-blue self-shadowing underneath
                    const nSun = fbm(u + qx * 0.85 - 0.16, v + qy * 0.75 - 0.22, 4);
                    const selfShadow = Math.max(0, Math.min(1, (nSun - n) * 2.1 + 0.38));
                    const heightLight = Math.max(0, Math.min(1, 0.58 - ny * 0.48));
                    const light = Math.max(0, Math.min(1, heightLight * 0.68 + (1 - selfShadow) * 0.32));

                    // Blend from cool atmospheric shadow underside to luminous sunlit cream-white ridge
                    const rCol = Math.round(176 + light * 79);
                    const gCol = Math.round(202 + light * 52);
                    const bCol = Math.round(232 + light * 22);
                    const aCol = Math.round(Math.min(1, density * (isCirrus ? 0.58 : 0.94)) * 255);

                    const idx = (py * tw + px) * 4;
                    data[idx] = rCol;
                    data[idx + 1] = gCol;
                    data[idx + 2] = bCol;
                    data[idx + 3] = aCol;
                }
            }
            octx.putImageData(img, 0, 0);
            return off;
        };

        const cirrusSprites = [
            createVolumetricCloudTexture(1.3, true),
            createVolumetricCloudTexture(5.7, true)
        ];
        const cumulusSprites = [
            createVolumetricCloudTexture(2.1, false),
            createVolumetricCloudTexture(4.6, false),
            createVolumetricCloudTexture(7.9, false),
            createVolumetricCloudTexture(11.4, false)
        ];

        const COLS = 48;
        const ROWS = 28;
        const gridSize = COLS * ROWS;
        let vxGrid = new Float32Array(gridSize);
        let vyGrid = new Float32Array(gridSize);
        let vxNext = new Float32Array(gridSize);
        let vyNext = new Float32Array(gridSize);

        // 3-layer volumetric cloud field: distant wispy cirrus veil + responsive fluid-smoke cumulus wisps
        const CIRRUS_COUNT = 14;
        const CUMULUS_COUNT = 94;
        clouds = [
            ...Array.from({ length: CIRRUS_COUNT }, (_, i) => {
                const wSize = 420 + Math.random() * 240;
                return {
                    x: Math.random() * (W + 300) - 150,
                    y: Math.random() * H * 0.88,
                    vx: 0,
                    vy: 0,
                    driftX: 0.04 + Math.random() * 0.035,
                    driftY: (Math.random() - 0.5) * 0.008,
                    wSize,
                    hSize: wSize * (0.48 + Math.random() * 0.1),
                    angle: (Math.random() - 0.5) * 0.12,
                    alpha: 0.34 + Math.random() * 0.18,
                    density: 1,
                    layer: 0,
                    sprite: cirrusSprites[i % cirrusSprites.length]
                };
            }),
            ...Array.from({ length: CUMULUS_COUNT }, (_, i) => {
                const layer = i % 2 === 0 ? 1 : 2;
                const wSize = (layer === 1 ? 185 : 235) + Math.random() * 145;
                return {
                    x: Math.random() * (W + 200) - 100,
                    y: Math.random() * H,
                    vx: 0,
                    vy: 0,
                    driftX: (layer === 1 ? 0.06 : 0.095) + Math.random() * 0.04,
                    driftY: (Math.random() - 0.5) * 0.015,
                    wSize,
                    hSize: wSize * (0.68 + Math.random() * 0.14),
                    angle: (Math.random() - 0.5) * 0.16,
                    alpha: (layer === 1 ? 0.50 : 0.66) + Math.random() * 0.16,
                    density: 1,
                    layer,
                    sprite: cumulusSprites[i % cumulusSprites.length]
                };
            })
        ];

        const STAR_COUNT = 210;
        const starColors = ['#FFFFFF', '#DCE8FF', '#9EC0FF', '#FFD3A6', '#FF9F4D'];
        stars = Array.from({ length: STAR_COUNT }, () => {
            const bx = Math.random() * W;
            const by = Math.random() * H;
            const depth = 0.35 + Math.random() * 0.85;
            const driftAngle = Math.random() * Math.PI * 2;
            const driftSpeed = (0.025 + Math.random() * 0.065) * depth;
            return {
                bx, by,
                x: bx, y: by,
                vx: 0, vy: 0,
                driftVx: Math.cos(driftAngle) * driftSpeed,
                driftVy: Math.sin(driftAngle) * driftSpeed,
                size: 0.8 + Math.random() * 2.1,
                depth,
                phase: Math.random() * Math.PI * 2,
                speed: 0.014 + Math.random() * 0.025,
                color: starColors[Math.floor(Math.random() * starColors.length)],
                flash: 0
            };
        });
        const waves = [];
        const gustWaves = [];

        const mouse = { x: -9999, y: -9999, vx: 0, vy: 0, active: false };

        const onMouseMove = (e) => {
            const nx = e.clientX;
            const ny = e.clientY;
            if (mouse.active) {
                mouse.vx = nx - mouse.x;
                mouse.vy = ny - mouse.y;
            }
            mouse.x = nx;
            mouse.y = ny;
            mouse.active = true;

            if (!darkRef.current && (Math.abs(mouse.vx) > 0.2 || Math.abs(mouse.vy) > 0.2)) {
                const gx = (nx / W) * (COLS - 1);
                const gy = (ny / H) * (ROWS - 1);
                const rad = 3.4;
                const ix0 = Math.max(0, Math.floor(gx - rad));
                const ix1 = Math.min(COLS - 1, Math.ceil(gx + rad));
                const iy0 = Math.max(0, Math.floor(gy - rad));
                const iy1 = Math.min(ROWS - 1, Math.ceil(gy + rad));
                const clampedVx = Math.max(-14, Math.min(14, mouse.vx));
                const clampedVy = Math.max(-14, Math.min(14, mouse.vy));
                const moveMag = Math.hypot(clampedVx, clampedVy);
                for (let iy = iy0; iy <= iy1; iy++) {
                    for (let ix = ix0; ix <= ix1; ix++) {
                        const dx = ix - gx;
                        const dy = iy - gy;
                        const dist2 = dx * dx + dy * dy;
                        if (dist2 < rad * rad) {
                            const falloff = 1 - Math.sqrt(dist2) / rad;
                            const idx = iy * COLS + ix;
                            const dist = Math.sqrt(dist2) + 0.35;
                            const partX = (dx / dist) * moveMag * 0.16;
                            const partY = (dy / dist) * moveMag * 0.16;
                            vxGrid[idx] += (clampedVx * 0.14 + partX) * falloff;
                            vyGrid[idx] += (clampedVy * 0.14 + partY) * falloff;
                        }
                    }
                }
            }
        };

        const onMouseDown = (e) => {
            if (darkRef.current) {
                waves.push({
                    x: e.clientX,
                    y: e.clientY,
                    radius: 6,
                    maxRadius: Math.hypot(W, H) * 0.65,
                    speed: 8.2,
                    alpha: 0.92
                });
            } else {
                const cx = e.clientX;
                const cy = e.clientY;
                gustWaves.push({
                    x: cx,
                    y: cy,
                    radius: 10,
                    maxRadius: 290,
                    speed: 11.5,
                    alpha: 0.72
                });

                // Strong radial wind blast into the fluid grid
                const gx = (cx / W) * (COLS - 1);
                const gy = (cy / H) * (ROWS - 1);
                const rad = 6.5;
                for (let iy = Math.max(0, Math.floor(gy - rad)); iy <= Math.min(ROWS - 1, Math.ceil(gy + rad)); iy++) {
                    for (let ix = Math.max(0, Math.floor(gx - rad)); ix <= Math.min(COLS - 1, Math.ceil(gx + rad)); ix++) {
                        const dx = ix - gx;
                        const dy = iy - gy;
                        const d = Math.hypot(dx, dy);
                        if (d > 0.05 && d < rad) {
                            const f = (1 - d / rad) * 10.5;
                            const idx = iy * COLS + ix;
                            vxGrid[idx] += (dx / d) * f;
                            vyGrid[idx] += (dy / d) * f;
                        }
                    }
                }

                // Direct radial gust impulse blowing surrounding clouds outward away from click
                const blastRadius = 340;
                for (let i = 0; i < clouds.length; i++) {
                    const c = clouds[i];
                    const dx = c.x - cx;
                    const dy = c.y - cy;
                    const dist = Math.hypot(dx, dy) + 1;
                    if (dist < blastRadius) {
                        const falloff = 1 - dist / blastRadius;
                        const layerMult = c.layer === 0 ? 0.45 : 1.0;
                        const blast = falloff * falloff * 11.5 * layerMult;
                        c.vx += (dx / dist) * blast;
                        c.vy += (dy / dist) * blast;
                        c.gustBoost = Math.max(c.gustBoost || 0, falloff);
                        if (c.layer > 0) {
                            c.density = Math.max(0.22, c.density - falloff * 0.42);
                        }
                    }
                }
            }
        };

        const onMouseLeave = () => { mouse.active = false; };

        window.addEventListener('mousemove', onMouseMove, { passive: true });
        window.addEventListener('mousedown', onMouseDown, { passive: true });
        window.addEventListener('mouseleave', onMouseLeave);
        window.addEventListener('resize', resize);

        let rafId;
        const renderFrame = () => {
            if (W !== window.innerWidth || H !== window.innerHeight) resize();
            ctx.clearRect(0, 0, W, H);
            mouse.vx *= 0.85;
            mouse.vy *= 0.85;

            if (darkRef.current) {
                const bgGrad = ctx.createRadialGradient(W * 0.25, H * 0.15, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.9);
                bgGrad.addColorStop(0, '#101B44');
                bgGrad.addColorStop(0.55, '#070D24');
                bgGrad.addColorStop(1, '#040714');
                ctx.fillStyle = bgGrad;
                ctx.fillRect(0, 0, W, H);

                for (let i = waves.length - 1; i >= 0; i--) {
                    const w = waves[i];
                    w.radius += w.speed;
                    w.alpha = Math.max(0, 1 - w.radius / w.maxRadius);

                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(255, 138, 43, ${w.alpha * 0.42})`;
                    ctx.lineWidth = 2.2;
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.arc(w.x, w.y, Math.max(0, w.radius - 10), 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(124, 155, 255, ${w.alpha * 0.26})`;
                    ctx.lineWidth = 1.2;
                    ctx.stroke();
                    ctx.restore();

                    if (w.radius >= w.maxRadius) waves.splice(i, 1);
                }

                if (mouse.active) {
                    const cg = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 170);
                    cg.addColorStop(0, 'rgba(255, 138, 43, 0.10)');
                    cg.addColorStop(0.5, 'rgba(84, 122, 255, 0.06)');
                    cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
                    ctx.fillStyle = cg;
                    ctx.beginPath();
                    ctx.arc(mouse.x, mouse.y, 170, 0, Math.PI * 2);
                    ctx.fill();
                }

                for (let i = 0; i < stars.length; i++) {
                    const s = stars[i];
                    s.phase += s.speed;
                    s.flash *= 0.91;

                    // Slow random ambient drift with seamless viewport wrap (no streaking)
                    s.bx += s.driftVx;
                    s.by += s.driftVy;
                    if (s.bx < -14) { s.bx += W + 28; s.x += W + 28; }
                    else if (s.bx > W + 14) { s.bx -= W + 28; s.x -= W + 28; }
                    if (s.by < -14) { s.by += H + 28; s.y += H + 28; }
                    else if (s.by > H + 14) { s.by -= H + 28; s.y -= H + 28; }

                    let ax = (s.bx - s.x) * 0.018;
                    let ay = (s.by - s.y) * 0.018;

                    if (mouse.active) {
                        const dx = mouse.x - s.x;
                        const dy = mouse.y - s.y;
                        const dist = Math.hypot(dx, dy);
                        if (dist < 220 && dist > 1) {
                            const pull = (1 - dist / 220) * 0.22 * s.depth;
                            ax += (dx / dist) * pull + mouse.vx * 0.025 * (1 - dist / 220);
                            ay += (dy / dist) * pull + mouse.vy * 0.025 * (1 - dist / 220);
                        }
                    }

                    for (let j = 0; j < waves.length; j++) {
                        const w = waves[j];
                        const dx = s.x - w.x;
                        const dy = s.y - w.y;
                        const dist = Math.hypot(dx, dy);
                        const band = Math.abs(dist - w.radius);
                        if (band < 34 && dist > 1) {
                            const push = (1 - band / 34) * 2.8 * w.alpha;
                            ax += (dx / dist) * push;
                            ay += (dy / dist) * push;
                            s.flash = Math.min(1, s.flash + (1 - band / 34) * 0.9);
                        }
                    }

                    s.vx = (s.vx + ax) * 0.88;
                    s.vy = (s.vy + ay) * 0.88;
                    s.x += s.vx;
                    s.y += s.vy;

                    const twinkle = 0.48 + 0.52 * Math.sin(s.phase);
                    const r = s.size * (1 + s.flash * 1.15);
                    const alpha = Math.min(1, twinkle * 0.85 + s.flash * 0.7);

                    ctx.globalAlpha = alpha;
                    ctx.fillStyle = s.flash > 0.25 ? '#FF9F4D' : s.color;
                    ctx.beginPath();
                    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
                    ctx.fill();

                    if (s.size > 2.0 || s.flash > 0.2) {
                        ctx.globalAlpha = alpha * 0.24;
                        ctx.beginPath();
                        ctx.arc(s.x, s.y, r * 3.4, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
                ctx.globalAlpha = 1;
            } else {
                const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
                skyGrad.addColorStop(0, '#6CAEE6');
                skyGrad.addColorStop(0.48, '#96C8F2');
                skyGrad.addColorStop(1, '#CBE3F8');
                ctx.fillStyle = skyGrad;
                ctx.fillRect(0, 0, W, H);

                // Subtle atmospheric sunlit horizon glow in upper-left sky
                const sunGlow = ctx.createRadialGradient(W * 0.14, H * 0.08, 10, W * 0.14, H * 0.08, Math.max(W, H) * 0.55);
                sunGlow.addColorStop(0, 'rgba(255, 250, 238, 0.30)');
                sunGlow.addColorStop(0.5, 'rgba(240, 248, 255, 0.10)');
                sunGlow.addColorStop(1, 'rgba(240, 248, 255, 0)');
                ctx.fillStyle = sunGlow;
                ctx.fillRect(0, 0, W, H);

                for (let y = 1; y < ROWS - 1; y++) {
                    for (let x = 1; x < COLS - 1; x++) {
                        const idx = y * COLS + x;
                        const avgVx = (vxGrid[idx - 1] + vxGrid[idx + 1] + vxGrid[idx - COLS] + vxGrid[idx + COLS]) * 0.25;
                        const avgVy = (vyGrid[idx - 1] + vyGrid[idx + 1] + vyGrid[idx - COLS] + vyGrid[idx + COLS]) * 0.25;
                        const curl = (vyGrid[idx + 1] - vyGrid[idx - 1]) - (vxGrid[idx + COLS] - vxGrid[idx - COLS]);
                        vxNext[idx] = (vxGrid[idx] * 0.70 + avgVx * 0.30 + curl * 0.042) * 0.935;
                        vyNext[idx] = (vyGrid[idx] * 0.70 + avgVy * 0.30 - curl * 0.042) * 0.935;
                    }
                }
                let tmp = vxGrid; vxGrid = vxNext; vxNext = tmp;
                tmp = vyGrid; vyGrid = vyNext; vyNext = tmp;

                for (let i = 0; i < clouds.length; i++) {
                    const c = clouds[i];
                    const gx = Math.max(0, Math.min(COLS - 1.001, (c.x / W) * (COLS - 1)));
                    const gy = Math.max(0, Math.min(ROWS - 1.001, (c.y / H) * (ROWS - 1)));
                    const ix = Math.floor(gx);
                    const iy = Math.floor(gy);
                    const fx = gx - ix;
                    const fy = gy - iy;
                    const i00 = iy * COLS + ix;
                    const i10 = i00 + 1;
                    const i01 = i00 + COLS;
                    const i11 = i01 + 1;

                    const fvx = (vxGrid[i00] * (1 - fx) + vxGrid[i10] * fx) * (1 - fy) +
                                (vxGrid[i01] * (1 - fx) + vxGrid[i11] * fx) * fy;
                    const fvy = (vyGrid[i00] * (1 - fx) + vyGrid[i10] * fx) * (1 - fy) +
                                (vyGrid[i01] * (1 - fx) + vyGrid[i11] * fx) * fy;

                    const coupling = c.layer === 0 ? 0.04 : 0.145;
                    c.vx = c.vx * 0.935 + fvx * coupling;
                    c.vy = c.vy * 0.935 + fvy * coupling;
                    c.gustBoost = Math.max(0, (c.gustBoost || 0) * 0.94);
                    const maxSpd = 3.2 + c.gustBoost * 7.5;
                    const spd = Math.hypot(c.vx, c.vy);
                    if (spd > maxSpd) {
                        c.vx = (c.vx / spd) * maxSpd;
                        c.vy = (c.vy / spd) * maxSpd;
                    }
                    c.x += c.driftX + c.vx;
                    c.y += c.driftY + c.vy;

                    const padX = c.wSize * 0.62;
                    const padY = c.hSize * 0.62;
                    if (c.x > W + padX) c.x = -padX;
                    if (c.x < -padX) c.x = W + padX;
                    if (c.y > H + padY) c.y = -padY;
                    if (c.y < -padY) c.y = H + padY;

                    const shearMag = Math.hypot(c.vx, c.vy);
                    if (mouse.active && c.layer > 0) {
                        const md = Math.hypot(c.x - mouse.x, c.y - mouse.y);
                        if (md < 135) {
                            c.density = Math.max(0.36, c.density - (1 - md / 135) * 0.055);
                        }
                    }
                    c.density = Math.min(1, c.density + 0.006);

                    // Smooth smoke-like shear deformation while keeping sunlit ridges oriented upright
                    const stretch = 1 + Math.min(0.30, shearMag * 0.11);
                    const squash = 1 / Math.sqrt(stretch);
                    c.angle = c.angle * 0.975 + (fvx - fvy) * 0.007;
                    const clampedAngle = Math.max(-0.34, Math.min(0.34, c.angle));

                    ctx.save();
                    ctx.translate(c.x, c.y);
                    ctx.rotate(clampedAngle);
                    ctx.scale(stretch, squash);
                    ctx.globalAlpha = c.alpha * c.density;
                    ctx.drawImage(c.sprite, -c.wSize * 0.5, -c.hSize * 0.5, c.wSize, c.hSize);
                    ctx.restore();
                }

                // Subtle airy expanding wind-gust ring when clicking clouds
                for (let i = gustWaves.length - 1; i >= 0; i--) {
                    const g = gustWaves[i];
                    g.radius += g.speed;
                    g.alpha = Math.max(0, (1 - g.radius / g.maxRadius) * 0.42);
                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(255, 255, 255, ${g.alpha})`;
                    ctx.lineWidth = 2.0;
                    ctx.stroke();
                    ctx.restore();
                    if (g.radius >= g.maxRadius) gustWaves.splice(i, 1);
                }
                ctx.globalAlpha = 1;
            }

            rafId = requestAnimationFrame(renderFrame);
        };

        rafId = requestAnimationFrame(renderFrame);
        return () => {
            cancelAnimationFrame(rafId);
            window.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('mousedown', onMouseDown);
            window.removeEventListener('mouseleave', onMouseLeave);
            window.removeEventListener('resize', resize);
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            className="fixed inset-0 pointer-events-none z-0"
            aria-hidden="true"
        />
    );
}
