import React, { useEffect, useRef } from 'react';

const PAD_X = 36;
const PAD_TOP = 46;
const PAD_BOT = 18;
const COLS = 72;
const ROWS = 16;

let cachedWebGLSupport = null;
export function supportsWebGL() {
    if (typeof window === 'undefined') return false;
    try {
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return false;
        }
    } catch {}
    if (cachedWebGLSupport !== null) return cachedWebGLSupport;
    try {
        const c = document.createElement('canvas');
        c.width = 1;
        c.height = 1;
        const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
        cachedWebGLSupport = !!gl;
        if (gl) {
            const ext = gl.getExtension('WEBGL_lose_context');
            if (ext) ext.loseContext();
        }
    } catch {
        cachedWebGLSupport = false;
    }
    return cachedWebGLSupport;
}

const SHADOW_VS = `
attribute vec2 aUv;
uniform vec2 uSize;
uniform vec2 uCanvas;
uniform vec2 uPad;
varying vec2 vUv;
varying vec2 vPos;
void main() {
    vUv = aUv;
    vec2 p = aUv * uSize;
    vPos = p;
    vec2 ndc = vec2(
        ((p.x + uPad.x) / uCanvas.x) * 2.0 - 1.0,
        1.0 - ((p.y + uPad.y) / uCanvas.y) * 2.0
    );
    gl_Position = vec4(ndc, 0.99, 1.0);
}
`;

const SHADOW_FS = `
precision highp float;
uniform vec2 uSize;
uniform float uProgress;
varying vec2 vUv;
varying vec2 vPos;

float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
    float r = min(12.5, uSize.y * 0.45);
    float sdf = sdRoundBox(vPos - uSize * 0.5, uSize * 0.5, r);
    float boxMask = 1.0 - smoothstep(-1.0, 0.5, sdf);
    if (boxMask <= 0.001) discard;

    vec2 uDir = normalize(vec2(1.0, -0.14));
    float projMin = dot(vec2(0.0, uSize.y), uDir);
    float projMax = dot(vec2(uSize.x, 0.0), uDir);
    float radius = mix(13.0, 23.0, smoothstep(0.0, 0.25, uProgress));
    float curlLine = mix(projMax + 2.0, projMin - 24.0, uProgress);

    float d = dot(vPos, uDir) - curlLine;
    float presence = smoothstep(0.0, 0.05, uProgress) * (1.0 - smoothstep(0.86, 1.0, uProgress));
    float shadow = 0.0;
    if (d > 0.0) {
        float contact = exp(-d / 5.5) * 0.44;
        float castS = exp(-d / (radius * 1.4)) * 0.25;
        shadow = (contact + castS) * presence;
    } else {
        // Subtle ambient darkening just before the curl crease
        float pre = exp(d / 6.0) * 0.08 * presence;
        shadow = pre;
    }

    float a = clamp(shadow * boxMask, 0.0, 0.65);
    gl_FragColor = vec4(0.06 * a, 0.02 * a, 0.0, a);
}
`;

const SHEET_VS = `
attribute vec2 aUv;
uniform vec2 uSize;
uniform vec2 uCanvas;
uniform vec2 uPad;
uniform float uProgress;
varying vec2 vUv;
varying vec3 vNormal;
varying float vScreenX;
varying float vBend;
varying float vDist;

const float PI = 3.14159265359;

void main() {
    vUv = aUv;
    vec2 P = aUv * uSize;
    vec2 uDir = normalize(vec2(1.0, -0.14));
    float projMin = dot(vec2(0.0, uSize.y), uDir);
    float projMax = dot(vec2(uSize.x, 0.0), uDir);
    float radius = mix(13.0, 23.0, smoothstep(0.0, 0.25, uProgress));
    float curlLine = mix(projMax + 2.0, projMin - 24.0, uProgress);

    float d = dot(P, uDir) - curlLine;
    vDist = d;

    vec2 pxy = P;
    float pz = 0.0;
    vec3 nFront = vec3(0.0, 0.0, 1.0);
    float bend = 0.0;

    if (d > 0.0) {
        vec2 P0 = P - d * uDir;
        if (d < PI * radius) {
            float alpha = d / radius;
            pxy = P0 + (radius * sin(alpha)) * uDir;
            pz = radius * (1.0 - cos(alpha));
            nFront = normalize(-sin(alpha) * vec3(uDir, 0.0) + cos(alpha) * vec3(0.0, 0.0, 1.0));
            bend = sin(alpha);
        } else {
            float extra = d - PI * radius;
            pxy = P0 - extra * uDir;
            pz = 2.0 * radius + 0.04 * extra;
            nFront = vec3(0.0, 0.0, -1.0);
            bend = 0.0;
        }
    }

    vNormal = nFront;
    vBend = bend;

    float D = 900.0;
    float sc = D / max(120.0, D - pz);
    vec2 center = uSize * 0.5;
    vec2 screen = center + (pxy - center) * sc;
    vScreenX = screen.x;

    vec2 ndc = vec2(
        ((screen.x + uPad.x) / uCanvas.x) * 2.0 - 1.0,
        1.0 - ((screen.y + uPad.y) / uCanvas.y) * 2.0
    );
    // Map pz in [0 .. 90] to clip depth in [0.9 .. -0.9] so higher Z renders in front
    float ndcZ = clamp(0.85 - (pz / 60.0), -0.95, 0.95);
    gl_Position = vec4(ndc, ndcZ, 1.0);
}
`;

const SHEET_FS = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uSize;
uniform float uProgress;
uniform float uDark;
varying vec2 vUv;
varying vec3 vNormal;
varying float vScreenX;
varying float vBend;
varying float vDist;

float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
    vec2 localP = vUv * uSize;
    float r = min(12.5, uSize.y * 0.45);
    float sdf = sdRoundBox(localP - uSize * 0.5, uSize * 0.5, r);
    float edgeMask = 1.0 - smoothstep(-1.1, 0.35, sdf);
    if (edgeMask <= 0.002) discard;

    float leftExit = smoothstep(-32.0, 4.0, vScreenX);
    float endFade = 1.0 - smoothstep(0.90, 1.0, uProgress);
    float alpha = edgeMask * leftExit * endFade;
    if (alpha <= 0.002) discard;

    vec3 lightDir = normalize(vec3(0.32, -0.42, 0.85));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 halfVec = normalize(lightDir + viewDir);

    vec3 rgb;
    if (gl_FrontFacing) {
        vec3 N = normalize(vNormal);
        vec4 texel = texture2D(uTex, vUv);
        float diff = max(dot(N, lightDir), 0.0);
        float spec = pow(max(dot(N, halfVec), 0.0), 44.0) * 0.32;
        float shade = 0.86 + 0.14 * diff;
        float creaseAo = 1.0 - smoothstep(0.0, 1.0, vBend) * 0.12;
        rgb = texel.rgb * shade * creaseAo + vec3(spec);
    } else {
        vec3 N = -normalize(vNormal);
        float diff = max(dot(N, lightDir), 0.0);
        float spec = pow(max(dot(N, halfVec), 0.0), 28.0) * 0.42;

        // Tactile paper / adhesive vinyl backing with diagonal micro-grain
        float stripe = 0.5 + 0.5 * sin((localP.x + localP.y) * 1.15);
        float gradT = clamp(vUv.x * 0.75 + vBend * 0.35, 0.0, 1.0);

        vec3 backLightA = vec3(1.0, 0.965, 0.925);
        vec3 backLightB = vec3(0.992, 0.795, 0.575);
        vec3 backDarkA = vec3(0.165, 0.245, 0.50);
        vec3 backDarkB = vec3(0.37, 0.48, 0.76);

        vec3 baseBack = uDark > 0.5
            ? mix(backDarkA, backDarkB, gradT)
            : mix(backLightA, backLightB, gradT);

        // Warm orange tint right along the curled spine
        vec3 orangeGlow = vec3(0.98, 0.52, 0.18);
        baseBack = mix(baseBack, orangeGlow, vBend * 0.28);
        baseBack += (stripe - 0.5) * 0.032;

        float wrapShade = 0.52 + 0.48 * diff;
        // Subtle inner rim highlight at the sheet border
        float rim = smoothstep(-3.0, -0.3, sdf) * 0.14;
        rgb = baseBack * wrapShade + vec3(spec) + vec3(rim);
    }

    gl_FragColor = vec4(rgb * alpha, alpha);
}
`;

function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('PeelSheetCanvas shader error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
    }
    return sh;
}

function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn('PeelSheetCanvas link error:', gl.getProgramInfoLog(prog));
        gl.deleteProgram(prog);
        return null;
    }
    return prog;
}

function buildGridGeometry(cols, rows) {
    const verts = new Float32Array((cols + 1) * (rows + 1) * 2);
    let vi = 0;
    for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        for (let i = 0; i <= cols; i++) {
            verts[vi++] = i / cols;
            verts[vi++] = v;
        }
    }
    const indices = new Uint16Array(cols * rows * 6);
    let ii = 0;
    const stride = cols + 1;
    for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
            const v00 = j * stride + i;
            const v10 = v00 + 1;
            const v01 = (j + 1) * stride + i;
            const v11 = v01 + 1;
            // Counter-clockwise in NDC (front facing toward +Z viewer)
            indices[ii++] = v00;
            indices[ii++] = v01;
            indices[ii++] = v10;
            indices[ii++] = v10;
            indices[ii++] = v01;
            indices[ii++] = v11;
        }
    }
    return { verts, indices };
}

function drawLidTextureCanvas(texCanvas, width, height, value, placeholder, darkMode, dpr) {
    const tw = Math.max(2, Math.round(width * dpr));
    const th = Math.max(2, Math.round(height * dpr));
    if (texCanvas.width !== tw || texCanvas.height !== th) {
        texCanvas.width = tw;
        texCanvas.height = th;
    }
    const ctx = texCanvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    // Base sealed input surface
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (darkMode) {
        bgGrad.addColorStop(0, '#132252');
        bgGrad.addColorStop(1, '#0F1B42');
    } else {
        bgGrad.addColorStop(0, '#FFFFFF');
        bgGrad.addColorStop(1, '#F6F9FE');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle top glossy rim
    ctx.fillStyle = darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.75)';
    ctx.fillRect(0, 0, width, 1.5);

    // Dashed perforation crease for pull-tab on right
    const tabX = width - 42;
    ctx.save();
    ctx.strokeStyle = darkMode ? 'rgba(139, 168, 255, 0.28)' : 'rgba(18, 28, 66, 0.16)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(tabX, 4);
    ctx.lineTo(tabX, height - 4);
    ctx.stroke();
    ctx.restore();

    // Subtle orange dog-ear corner hint on top-right
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(width - 13, 0);
    ctx.lineTo(width, 0);
    ctx.lineTo(width, 13);
    ctx.closePath();
    ctx.fillStyle = '#F97316';
    ctx.fill();
    ctx.restore();

    // Masked dots aligned to .v3-input padding-left (14px)
    const dots = value ? '•'.repeat(Math.min(value.length, 44)) : (placeholder || '••••••••');
    ctx.save();
    ctx.beginPath();
    ctx.rect(12, 0, Math.max(10, tabX - 18), height);
    ctx.clip();
    ctx.font = '600 14px "JetBrains Mono", ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = darkMode
        ? (value ? '#F8FAFF' : 'rgba(154, 176, 224, 0.85)')
        : (value ? '#101A3E' : 'rgba(91, 107, 148, 0.85)');
    ctx.fillText(dots, 14, height * 0.5 + 0.5);
    ctx.restore();

    ctx.restore();
}

export function PeelSheetCanvas({ width, height, value, placeholder, darkMode, drawRef, initialProgress = 0 }) {
    const canvasRef = useRef(null);
    const glStateRef = useRef(null);
    const texCanvasRef = useRef(null);
    const progressRef = useRef(initialProgress);

    // Initialize WebGL resources once on mount
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const gl = canvas.getContext('webgl', {
            alpha: true,
            antialias: true,
            premultipliedAlpha: true,
            preserveDrawingBuffer: false
        });
        if (!gl) return;

        const shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS);
        const sheetProg = createProgram(gl, SHEET_VS, SHEET_FS);
        if (!shadowProg || !sheetProg) return;

        // Shadow quad (2 triangles)
        const quadVerts = new Float32Array([0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1]);
        const quadBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
        gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

        // 72x16 subdivided sheet mesh
        const { verts, indices } = buildGridGeometry(COLS, ROWS);
        const meshVbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, meshVbo);
        gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

        const meshIbo = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshIbo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

        // Dynamic 2D texture for front sheet face
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

        const state = {
            gl,
            shadowProg,
            sheetProg,
            quadBuf,
            meshVbo,
            meshIbo,
            indexCount: indices.length,
            tex,
            shLoc: {
                aUv: gl.getAttribLocation(shadowProg, 'aUv'),
                uSize: gl.getUniformLocation(shadowProg, 'uSize'),
                uCanvas: gl.getUniformLocation(shadowProg, 'uCanvas'),
                uPad: gl.getUniformLocation(shadowProg, 'uPad'),
                uProgress: gl.getUniformLocation(shadowProg, 'uProgress')
            },
            stLoc: {
                aUv: gl.getAttribLocation(sheetProg, 'aUv'),
                uSize: gl.getUniformLocation(sheetProg, 'uSize'),
                uCanvas: gl.getUniformLocation(sheetProg, 'uCanvas'),
                uPad: gl.getUniformLocation(sheetProg, 'uPad'),
                uProgress: gl.getUniformLocation(sheetProg, 'uProgress'),
                uDark: gl.getUniformLocation(sheetProg, 'uDark'),
                uTex: gl.getUniformLocation(sheetProg, 'uTex')
            },
            w: width,
            h: height,
            dark: darkMode
        };
        glStateRef.current = state;

        const onContextLost = (e) => e.preventDefault();
        canvas.addEventListener('webglcontextlost', onContextLost, false);

        const renderFrame = (p) => {
            const s = glStateRef.current;
            if (!s) return;
            progressRef.current = p;
            const { gl: g } = s;
            if (g.isContextLost()) return;
            const cw = s.w + PAD_X * 2;
            const ch = s.h + PAD_TOP + PAD_BOT;

            g.viewport(0, 0, g.canvas.width, g.canvas.height);
            g.clearColor(0, 0, 0, 0);
            g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
            g.enable(g.BLEND);
            g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);

            // Pass 1: Analytical contact & cast shadow onto orange surface
            g.disable(g.DEPTH_TEST);
            g.useProgram(s.shadowProg);
            g.bindBuffer(g.ARRAY_BUFFER, s.quadBuf);
            g.enableVertexAttribArray(s.shLoc.aUv);
            g.vertexAttribPointer(s.shLoc.aUv, 2, g.FLOAT, false, 0, 0);
            g.uniform2f(s.shLoc.uSize, s.w, s.h);
            g.uniform2f(s.shLoc.uCanvas, cw, ch);
            g.uniform2f(s.shLoc.uPad, PAD_X, PAD_TOP);
            g.uniform1f(s.shLoc.uProgress, p);
            g.drawArrays(g.TRIANGLES, 0, 6);

            // Pass 2: 72x16 3D cylindrical curled sheet
            g.enable(g.DEPTH_TEST);
            g.depthFunc(g.LEQUAL);
            g.disable(g.CULL_FACE);
            g.useProgram(s.sheetProg);
            g.bindBuffer(g.ARRAY_BUFFER, s.meshVbo);
            g.enableVertexAttribArray(s.stLoc.aUv);
            g.vertexAttribPointer(s.stLoc.aUv, 2, g.FLOAT, false, 0, 0);
            g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, s.meshIbo);
            g.activeTexture(g.TEXTURE0);
            g.bindTexture(g.TEXTURE_2D, s.tex);
            g.uniform1i(s.stLoc.uTex, 0);
            g.uniform2f(s.stLoc.uSize, s.w, s.h);
            g.uniform2f(s.stLoc.uCanvas, cw, ch);
            g.uniform2f(s.stLoc.uPad, PAD_X, PAD_TOP);
            g.uniform1f(s.stLoc.uProgress, p);
            g.uniform1f(s.stLoc.uDark, s.dark ? 1.0 : 0.0);
            g.drawElements(g.TRIANGLES, s.indexCount, g.UNSIGNED_SHORT, 0);
        };

        if (drawRef) drawRef.current = renderFrame;

        return () => {
            if (drawRef) drawRef.current = null;
            canvas.removeEventListener('webglcontextlost', onContextLost);
            gl.deleteBuffer(quadBuf);
            gl.deleteBuffer(meshVbo);
            gl.deleteBuffer(meshIbo);
            gl.deleteTexture(tex);
            gl.deleteProgram(shadowProg);
            gl.deleteProgram(sheetProg);
            const ext = gl.getExtension('WEBGL_lose_context');
            if (ext) ext.loseContext();
            glStateRef.current = null;
        };
    }, []);

    // Update canvas backing resolution & 2D lid texture whenever dimensions, theme, or value changes
    useEffect(() => {
        const s = glStateRef.current;
        const canvas = canvasRef.current;
        if (!s || !canvas || width < 4 || height < 4) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cw = width + PAD_X * 2;
        const ch = height + PAD_TOP + PAD_BOT;
        const bw = Math.round(cw * dpr);
        const bh = Math.round(ch * dpr);
        if (canvas.width !== bw || canvas.height !== bh) {
            canvas.width = bw;
            canvas.height = bh;
        }
        s.w = width;
        s.h = height;
        s.dark = darkMode;

        if (!texCanvasRef.current) {
            texCanvasRef.current = document.createElement('canvas');
        }
        drawLidTextureCanvas(texCanvasRef.current, width, height, value, placeholder, darkMode, dpr);

        const { gl } = s;
        if (!gl.isContextLost()) {
            gl.bindTexture(gl.TEXTURE_2D, s.tex);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvasRef.current);
            if (drawRef && drawRef.current) {
                drawRef.current(progressRef.current);
            }
        }
    }, [width, height, value, placeholder, darkMode]);

    return <canvas ref={canvasRef} className="peel-gl-canvas" aria-hidden="true" />;
}
