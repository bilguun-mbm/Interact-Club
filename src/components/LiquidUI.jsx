import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { PeelSheetCanvas, supportsWebGL } from './PeelSheetCanvas.jsx';

export function LiquidTabs({ options, value, onChange, fullWidth = false, size = 'md', variant = 'navy' }) {
    const containerRef = useRef(null);
    const btnRefs = useRef({});
    const pillRef = useRef(null);
    const valueRef = useRef(value);
    valueRef.current = value;
    const physRef = useRef({ x: 0, vx: 0, w: 0, vw: 0, top: 4, h: 32, tx: 0, tw: 0, init: false, raf: 0 });
    const [ready, setReady] = useState(false);

    const startSpring = () => {
        const p = physRef.current;
        if (p.raf) return;
        const step = () => {
            const dx = p.tx - p.x;
            const dw = p.tw - p.w;
            p.vx = (p.vx + dx * 0.20) * 0.74;
            p.vw = (p.vw + dw * 0.22) * 0.74;
            p.x += p.vx;
            p.w += p.vw;

            // Bounded constant-volume liquid stretch (never expands too large across distant tabs)
            const stretchX = 1 + Math.min(0.15, Math.abs(p.vx) * 0.0075);
            const scaleY = 1 / Math.sqrt(stretchX);

            if (pillRef.current) {
                pillRef.current.style.width = `${Math.max(20, p.w)}px`;
                pillRef.current.style.height = `${p.h}px`;
                pillRef.current.style.transform = `translate3d(${p.x}px, ${p.top}px, 0) scaleX(${stretchX}) scaleY(${scaleY})`;
            }

            if (Math.abs(dx) > 0.25 || Math.abs(p.vx) > 0.18 || Math.abs(dw) > 0.25 || Math.abs(p.vw) > 0.18) {
                p.raf = requestAnimationFrame(step);
            } else {
                p.x = p.tx;
                p.w = p.tw;
                p.vx = 0;
                p.vw = 0;
                p.raf = 0;
                if (pillRef.current) {
                    pillRef.current.style.width = `${p.w}px`;
                    pillRef.current.style.height = `${p.h}px`;
                    pillRef.current.style.transform = `translate3d(${p.x}px, ${p.top}px, 0) scaleX(1) scaleY(1)`;
                }
            }
        };
        p.raf = requestAnimationFrame(step);
    };

    const measure = (snap = false) => {
        const btn = btnRefs.current[valueRef.current];
        if (!btn || !containerRef.current) return;
        const w = btn.offsetWidth;
        const h = btn.offsetHeight;
        if (w < 12 || h < 12) return;
        const p = physRef.current;
        p.tx = btn.offsetLeft;
        p.tw = w;
        p.top = btn.offsetTop;
        p.h = h;
        if (!p.init || (snap && !p.raf)) {
            p.x = p.tx;
            p.w = p.tw;
            p.vx = 0;
            p.vw = 0;
            p.init = true;
            setReady(true);
            if (pillRef.current) {
                pillRef.current.style.width = `${p.w}px`;
                pillRef.current.style.height = `${p.h}px`;
                pillRef.current.style.opacity = '1';
                pillRef.current.style.transform = `translate3d(${p.x}px, ${p.top}px, 0)`;
            }
        } else {
            startSpring();
        }
    };

    // Active value change: ALWAYS flow smoothly via spring (never killed by post-click snap)
    useLayoutEffect(() => {
        measure(false);
    }, [value]);

    // Mount, Tailwind/font hydration, and resize/label changes: snap ONLY when idle (no active spring)
    useEffect(() => {
        let raf1 = 0;
        let raf2 = 0;
        raf1 = requestAnimationFrame(() => {
            raf2 = requestAnimationFrame(() => measure(true));
        });
        const t1 = setTimeout(() => measure(true), 180);
        const t2 = setTimeout(() => measure(true), 520);

        let ro = null;
        if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
            ro = new ResizeObserver(() => measure(true));
            ro.observe(containerRef.current);
            Object.values(btnRefs.current).forEach((el) => {
                if (el) ro.observe(el);
            });
        }

        let fontsCancelled = false;
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                if (!fontsCancelled) measure(true);
            });
        }

        const onResize = () => measure(true);
        window.addEventListener('resize', onResize);
        return () => {
            fontsCancelled = true;
            window.removeEventListener('resize', onResize);
            if (ro) ro.disconnect();
            if (raf1) cancelAnimationFrame(raf1);
            if (raf2) cancelAnimationFrame(raf2);
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, [options.length, options.map((o) => o.label).join('|')]);

    useEffect(() => () => {
        if (physRef.current.raf) {
            cancelAnimationFrame(physRef.current.raf);
            physRef.current.raf = 0;
        }
    }, []);

    const pillStyle = variant === 'orange'
        ? {
            background: 'linear-gradient(135deg, #FF8A2B 0%, #F97316 100%)',
            boxShadow: '0 6px 18px rgba(249, 115, 22, 0.34)'
        }
        : {
            background: 'var(--navy)',
            boxShadow: '0 6px 18px rgba(18, 28, 66, 0.26)'
        };

    const padClass = size === 'sm' ? 'px-3 py-1.5 text-[11px] min-w-[38px]' : 'px-4 py-2 text-xs';

    return (
        <div
            ref={containerRef}
            className={`liquid-track relative p-1 rounded-full max-w-full ${fullWidth ? 'grid w-full' : 'inline-flex flex-nowrap overflow-x-auto no-scrollbar'} items-center`}
            style={{
                background: 'var(--surface2)',
                gridTemplateColumns: fullWidth ? `repeat(${options.length}, minmax(0, 1fr))` : undefined
            }}
        >
            <div
                ref={pillRef}
                aria-hidden="true"
                className="liquid-pill liquid-pill-gloss"
                style={{
                    left: 0,
                    top: 0,
                    opacity: ready ? 1 : 0,
                    ...pillStyle
                }}
            />
            {options.map((opt) => {
                const isActive = opt.value === value;
                return (
                    <button
                        key={opt.value}
                        ref={(el) => { btnRefs.current[opt.value] = el; }}
                        type="button"
                        onClick={() => onChange(opt.value)}
                        className={`liquid-btn relative z-10 rounded-full font-display font-bold tracking-wide transition-colors duration-200 flex items-center justify-center gap-1.5 cursor-pointer select-none whitespace-nowrap shrink-0 ${padClass}`}
                        style={{ color: isActive ? '#FFFFFF' : 'var(--muted)' }}
                    >
                        <span>{opt.label}</span>
                        {opt.badge > 0 && (
                            <span
                                className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none"
                                style={{
                                    background: isActive ? '#F97316' : '#DC2626',
                                    color: '#FFFFFF'
                                }}
                            >
                                {opt.badge}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}


export function SunMoonToggle({ darkMode, onToggle }) {
    const maskId = useRef(`moon-mask-${Math.random().toString(36).slice(2, 8)}`).current;
    return (
        <button
            type="button"
            onClick={onToggle}
            className="p-2.5 rounded-full transition-colors relative overflow-hidden cursor-pointer"
            style={{
                background: darkMode ? 'rgba(255, 138, 43, 0.16)' : 'rgba(18, 28, 66, 0.08)',
                color: darkMode ? '#FF8A2B' : '#121C42'
            }}
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle dark mode"
        >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <defs>
                    <mask id={maskId}>
                        <rect x="0" y="0" width="24" height="24" fill="white" />
                        <circle
                            cx="17"
                            cy="7"
                            r="6.2"
                            fill="black"
                            className="sunmoon-mask-circle"
                            style={{
                                transform: darkMode ? 'translate(-2px, 1px) scale(1)' : 'translate(10px, -10px) scale(0.2)',
                                transformOrigin: '17px 7px'
                            }}
                        />
                    </mask>
                </defs>
                <circle
                    cx="12"
                    cy="12"
                    r="6.2"
                    fill="currentColor"
                    mask={`url(#${maskId})`}
                    className="sunmoon-sun"
                    style={{ transform: darkMode ? 'scale(1.18) rotate(-18deg)' : 'scale(0.84) rotate(0deg)' }}
                />
                <g
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="sunmoon-rays"
                    style={{
                        opacity: darkMode ? 0 : 1,
                        transform: darkMode ? 'rotate(75deg) scale(0.3)' : 'rotate(0deg) scale(1)'
                    }}
                >
                    <line x1="12" y1="1.8" x2="12" y2="3.8" />
                    <line x1="12" y1="20.2" x2="12" y2="22.2" />
                    <line x1="1.8" y1="12" x2="3.8" y2="12" />
                    <line x1="20.2" y1="12" x2="22.2" y2="12" />
                    <line x1="4.8" y1="4.8" x2="6.2" y2="6.2" />
                    <line x1="17.8" y1="17.8" x2="19.2" y2="19.2" />
                    <line x1="19.2" y1="4.8" x2="17.8" y2="6.2" />
                    <line x1="6.2" y1="17.8" x2="4.8" y2="19.2" />
                </g>
                <g
                    fill="currentColor"
                    className="sunmoon-stars"
                    style={{
                        opacity: darkMode ? 1 : 0,
                        transform: darkMode ? 'scale(1)' : 'scale(0.2)'
                    }}
                >
                    <circle cx="18.8" cy="5.4" r="1.15" />
                    <circle cx="20.5" cy="9.2" r="0.8" />
                </g>
            </svg>
        </button>
    );
}

export function RadialThemeOverlay({ transition }) {
    if (!transition) return null;
    return (
        <div
            className="fixed inset-0 z-[9999] pointer-events-none"
            style={{
                background: transition.toDark
                    ? 'radial-gradient(circle at center, #0D1738 0%, #050917 75%)'
                    : 'radial-gradient(circle at center, #FFFFFF 0%, #E9F1FC 75%)',
                clipPath: transition.expanded
                    ? `circle(155vmax at ${transition.x}px ${transition.y}px)`
                    : `circle(0px at ${transition.x}px ${transition.y}px)`,
                opacity: transition.fading ? 0 : 1,
                transition: transition.fading
                    ? 'opacity 0.22s ease-out'
                    : 'clip-path 0.78s cubic-bezier(0.72, 0, 0.94, 0.18)',
                willChange: 'clip-path, opacity'
            }}
        />
    );
}


export function SiteFooter({ t, lang }) {
    const isMn = lang === 'mn';
    return (
        <footer className="mt-10 pt-5 pb-4 border-t" style={{ borderColor: 'var(--line)' }}>
            <div className="v3-card px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                    <img
                        src="./school-logo.jpg"
                        alt={isMn ? 'Орхон ХаСү сургуулийн лого' : 'Orkhon KhaSu School Logo'}
                        className="w-12 h-12 rounded-2xl object-contain bg-white p-1.5 shadow-sm shrink-0"
                    />
                    <img
                        src="./logo.jpg"
                        alt="Interact Club Logo"
                        className="w-10 h-10 rounded-full object-cover bg-white p-0.5 shadow-sm shrink-0"
                    />
                    <div>
                        <div className="font-display font-extrabold text-sm tracking-tight">
                            {isMn ? 'Орхон ХаСү сургууль · Интеракт клуб' : 'Orkhon KhaSu School · Interact Club'}
                        </div>
                        <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                            {t('serviceMotto')} · {isMn ? 'Олон улсын Ротари' : 'Rotary International'}
                        </div>
                    </div>
                </div>
                <div className="font-mono text-xs font-bold shrink-0" style={{ color: 'var(--faint)' }}>
                    © {new Date().getFullYear()} {isMn ? 'Орхон ХаСү' : 'Orkhon KhaSu'}
                </div>
            </div>
        </footer>
    );
}

export function WelcomeOverlay({ name, lang, onContinue }) {
    const first = String(name || 'Member').trim().split(/\s+/)[0];
    return (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-6 overflow-auto" style={{ background: 'linear-gradient(135deg, #0D1638 0%, #1E2C66 100%)', color: '#FFFFFF' }}>
            <div className="relative z-10 w-full max-w-md space-y-5 text-center anim-fade-up">
                <img src="./logo.jpg" alt="Interact Logo" className="w-24 h-24 rounded-full mx-auto bg-white p-1.5 shadow-2xl" />
                <p className="font-display text-sm font-extrabold uppercase tracking-[0.18em] text-[#FF8A2B]">
                    {lang === 'mn' ? `Тавтай морил, ${first}!` : `Welcome, ${first}!`}
                </p>
                <h1 className="font-display font-black text-4xl sm:text-5xl tracking-tight">
                    {lang === 'mn' ? 'ТА НЭГДЛЭЭ!' : "YOU'RE IN."}
                </h1>
                <p className="text-[#CBD6F5] text-sm leading-relaxed">
                    {lang === 'mn'
                        ? 'Орхон ХаСү Интеракт клубын бүртгэл амжилттай үүслээ. Арга хэмжээ, ирц, сайн дурын цаг болон гэрчилгээгээ хянаарай.'
                        : 'Your Orkhon KhaSu Interact Club membership is live. Explore events, track hours & attendance, and earn your service certificate.'}
                </p>
                <button onClick={onContinue} className="v3-btn v3-btn-orange w-full py-4 text-base font-display font-extrabold">
                    {lang === 'mn' ? 'Портал руу орох →' : 'Enter Club Hub →'}
                </button>
            </div>
        </div>
    );
}

export function useDraftState(storageKey, initialValue) {
    const fullKey = `khasu_draft_${storageKey}`;
    const [val, setVal] = useState(() => {
        try {
            const raw = localStorage.getItem(fullKey);
            if (raw !== null) return JSON.parse(raw);
        } catch {}
        return typeof initialValue === 'function' ? initialValue() : initialValue;
    });

    useEffect(() => {
        try {
            const isEmpty =
                val === '' ||
                val === null ||
                val === undefined ||
                (typeof val === 'object' && !Array.isArray(val) && Object.keys(val).every((k) => !val[k]));
            if (isEmpty) {
                localStorage.removeItem(fullKey);
            } else {
                const serialized = JSON.stringify(val);
                if (serialized.length <= 350000) {
                    localStorage.setItem(fullKey, serialized);
                }
            }
        } catch {}
    }, [fullKey, val]);

    const clearDraft = () => {
        const next = typeof initialValue === 'function' ? initialValue() : initialValue;
        setVal(next);
        try { localStorage.removeItem(fullKey); } catch {}
    };

    return [val, setVal, clearDraft];
}

export function PeelPasswordInput({
    value,
    onChange,
    placeholder = '••••••••',
    required = false,
    minLength,
    autoComplete,
    lang = 'en',
    invalid = false,
    inputClassName = ''
}) {
    const wrapRef = useRef(null);
    const drawRef = useRef(null);
    const [isRevealed, setIsRevealed] = useState(false);
    const [canvasMounted, setCanvasMounted] = useState(false);
    const [isDraggingUI, setIsDraggingUI] = useState(false);
    const [boxSize, setBoxSize] = useState({ w: 320, h: 42 });
    const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains('dark'));

    const physRef = useRef({
        p: 0,
        v: 0,
        target: 0,
        dragging: false,
        hovering: false,
        raf: 0,
        lastTs: 0
    });

    // Track input container dimensions for exact 1:1 WebGL pixel alignment
    useEffect(() => {
        const el = wrapRef.current;
        if (!el) return;
        const measure = () => {
            const r = el.getBoundingClientRect();
            const w = Math.max(40, Math.round(r.width - 3));
            const h = Math.max(28, Math.round(r.height - 3));
            setBoxSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
        };
        measure();
        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(measure);
            ro.observe(el);
            return () => ro.disconnect();
        }
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, []);

    // Track light/dark theme flips so the WebGL top sheet updates live
    useEffect(() => {
        const obs = new MutationObserver(() => {
            setDarkMode(document.documentElement.classList.contains('dark'));
        });
        obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => obs.disconnect();
    }, []);

    const startSpring = () => {
        const ph = physRef.current;
        if (ph.raf) return;
        ph.lastTs = performance.now();
        const step = (now) => {
            const dt = Math.min(0.032, Math.max(0.004, (now - ph.lastTs) / 1000));
            ph.lastTs = now;

            if (!ph.dragging) {
                const stiffness = 195;
                const damping = 21;
                const force = (ph.target - ph.p) * stiffness;
                ph.v = (ph.v + force * dt) * Math.exp(-damping * dt);
                ph.p += ph.v * dt;
                if (ph.p < 0) { ph.p = 0; ph.v = 0; }
                if (ph.p > 1) { ph.p = 1; ph.v = 0; }
            }

            if (drawRef.current) {
                drawRef.current(ph.p);
            }

            const settledAtZero = !ph.dragging && !ph.hovering && ph.target === 0 && ph.p < 0.002 && Math.abs(ph.v) < 0.01;
            const settledAtOne = !ph.dragging && ph.target === 1 && ph.p > 0.995 && Math.abs(ph.v) < 0.01;
            const settledAtHover = !ph.dragging && ph.hovering && Math.abs(ph.target - ph.p) < 0.002 && Math.abs(ph.v) < 0.01;

            if (settledAtZero) {
                ph.p = 0;
                ph.v = 0;
                ph.raf = 0;
                setCanvasMounted(false);
                setIsRevealed(false);
                return;
            }
            if (settledAtOne) {
                ph.p = 1;
                ph.v = 0;
                ph.raf = 0;
                setCanvasMounted(false);
                setIsRevealed(true);
                return;
            }
            if (settledAtHover) {
                ph.p = ph.target;
                ph.v = 0;
                ph.raf = 0;
                return;
            }

            ph.raf = requestAnimationFrame(step);
        };
        ph.raf = requestAnimationFrame(step);
    };

    useEffect(() => () => {
        if (physRef.current.raf) cancelAnimationFrame(physRef.current.raf);
    }, []);

    // Draw initial frame as soon as PeelSheetCanvas mounts
    useEffect(() => {
        if (canvasMounted && drawRef.current) {
            drawRef.current(physRef.current.p);
        }
    }, [canvasMounted]);

    const animateTo = (nextTarget) => {
        if (!supportsWebGL()) {
            setIsRevealed(nextTarget >= 0.5);
            return;
        }
        const ph = physRef.current;
        ph.target = nextTarget;
        if (nextTarget >= 0.5) setIsRevealed(true);
        if (nextTarget === 0) setIsRevealed(false);
        setCanvasMounted(true);
        startSpring();
    };

    const handleMouseEnter = () => {
        if (!supportsWebGL()) return;
        const ph = physRef.current;
        if (ph.dragging || ph.target >= 0.5) return;
        ph.hovering = true;
        ph.target = 0.11;
        setCanvasMounted(true);
        startSpring();
    };

    const handleMouseLeave = () => {
        const ph = physRef.current;
        ph.hovering = false;
        if (ph.dragging || ph.target >= 0.5) return;
        ph.target = 0;
        startSpring();
    };

    const handlePointerDown = (e) => {
        if (!supportsWebGL()) {
            setIsRevealed((prev) => !prev);
            return;
        }
        e.preventDefault();
        const ph = physRef.current;
        const startX = e.clientX;
        const startP = ph.p;
        const dragSpan = Math.max(120, boxSize.w * 0.78);
        let moved = false;
        let lastX = startX;
        let lastT = performance.now();
        let velX = 0;

        const onMove = (ev) => {
            const dx = startX - ev.clientX;
            if (!moved && Math.abs(dx) >= 6) {
                moved = true;
                ph.dragging = true;
                setIsDraggingUI(true);
                setCanvasMounted(true);
                startSpring();
            }
            if (moved) {
                const now = performance.now();
                const dt = Math.max(1, now - lastT);
                velX = (lastX - ev.clientX) / dt; // px/ms leftward
                lastX = ev.clientX;
                lastT = now;

                const nextP = Math.max(0.015, Math.min(1, startP + dx / dragSpan));
                ph.p = nextP;
                ph.target = nextP;
                ph.v = 0;
                if (drawRef.current) drawRef.current(nextP);
            }
        };

        const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);

            ph.dragging = false;
            setIsDraggingUI(false);

            if (!moved) {
                // Crisp click toggle
                const wantOpen = ph.target < 0.5;
                ph.hovering = false;
                animateTo(wantOpen ? 1 : 0);
            } else {
                // Drag release: snap open if past 34% or flicked left
                const snapOpen = ph.p >= 0.34 || velX > 0.45;
                ph.hovering = false;
                ph.v = Math.max(-4, Math.min(4, velX * 2.2));
                animateTo(snapOpen ? 1 : 0);
            }
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
    };

    const showOrangeUnderneath = isRevealed || canvasMounted;
    const showTuckedEdge = isRevealed && !canvasMounted;
    const labelText = isRevealed
        ? (lang === 'mn' ? 'Нууц үг нуух' : 'Hide password')
        : (lang === 'mn' ? 'Хуулж харах (дарах эсвэл чирэх)' : 'Peel 3D sheet (click or drag left)');

    return (
        <div ref={wrapRef} className="peel-pw-wrap">
            <input
                required={required}
                minLength={minLength}
                autoComplete={autoComplete}
                type={showOrangeUnderneath ? 'text' : 'password'}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                className={`v3-input peel-pw-input font-mono ${showOrangeUnderneath ? 'is-revealed' : ''} ${inputClassName}`}
                style={invalid ? { borderColor: 'var(--crimson)', boxShadow: '0 0 0 3px var(--crimson-soft)' } : undefined}
            />

            {canvasMounted && (
                <PeelSheetCanvas
                    width={boxSize.w}
                    height={boxSize.h}
                    value={value}
                    placeholder={placeholder}
                    darkMode={darkMode}
                    drawRef={drawRef}
                    initialProgress={physRef.current.p}
                />
            )}

            {showTuckedEdge && <div className="peel-tucked-edge" aria-hidden="true" />}

            <button
                type="button"
                className={`peel-tab ${isDraggingUI ? 'is-dragging' : ''}`}
                data-revealed={isRevealed ? 'true' : 'false'}
                aria-label={labelText}
                title={labelText}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
                onPointerDown={handlePointerDown}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        animateTo(isRevealed ? 0 : 1);
                    }
                }}
            >
                {isRevealed ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
        </div>
    );
}
