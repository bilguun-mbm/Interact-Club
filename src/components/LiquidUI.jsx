import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';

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
    const [revealed, setRevealed] = useState(false);
    const [phase, setPhase] = useState('sealed');
    const timerRef = useRef(null);
    const dragStartXRef = useRef(null);
    const justDraggedRef = useRef(false);

    useEffect(() => () => {
        if (timerRef.current) clearTimeout(timerRef.current);
    }, []);

    const triggerToggle = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        const isCurrentlyHidden = !revealed || phase === 'sealing';
        if (isCurrentlyHidden) {
            setRevealed(true);
            setPhase('peeling');
            timerRef.current = setTimeout(() => {
                setPhase('revealed');
                timerRef.current = null;
            }, 640);
        } else {
            setRevealed(true);
            setPhase('sealing');
            timerRef.current = setTimeout(() => {
                setRevealed(false);
                setPhase('sealed');
                timerRef.current = null;
            }, 540);
        }
    };

    const handlePointerDown = (e) => {
        dragStartXRef.current = e.clientX;
        justDraggedRef.current = false;
    };

    const handlePointerMove = (e) => {
        if (dragStartXRef.current == null) return;
        const deltaX = dragStartXRef.current - e.clientX;
        const isCurrentlyHidden = !revealed || phase === 'sealing';
        if (isCurrentlyHidden && deltaX >= 22) {
            dragStartXRef.current = null;
            justDraggedRef.current = true;
            triggerToggle();
        }
    };

    const handlePointerUp = () => {
        dragStartXRef.current = null;
    };

    const handleClick = () => {
        if (justDraggedRef.current) {
            justDraggedRef.current = false;
            return;
        }
        triggerToggle();
    };

    const isVisuallyRevealed = revealed && phase !== 'sealing';
    const animClass = phase === 'peeling' ? 'is-peeling' : phase === 'sealing' ? 'is-sealing' : '';
    const maskedPreview = value ? '•'.repeat(Math.min(value.length, 48)) : placeholder;
    const dotOpacity = value ? 1 : 0.55;
    const labelText = isVisuallyRevealed
        ? (lang === 'mn' ? 'Нууц үг нуух' : 'Hide password')
        : (lang === 'mn' ? 'Хуулж харах' : 'Peel 3D sheet to reveal');

    return (
        <div className="peel-pw-wrap">
            <input
                required={required}
                minLength={minLength}
                autoComplete={autoComplete}
                type={revealed ? 'text' : 'password'}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                className={`v3-input peel-pw-input font-mono ${revealed ? 'is-revealed' : ''} ${inputClassName}`}
                style={invalid ? { borderColor: 'var(--crimson)', boxShadow: '0 0 0 3px var(--crimson-soft)' } : undefined}
            />

            {(phase === 'peeling' || phase === 'sealing') && (
                <div className="peel-3d-stage" aria-hidden="true">
                    <div className={`peel-cast-shadow ${animClass}`} />
                    <div className={`peel-seg peel-seg-1 ${animClass}`}>
                        <div className="peel-face peel-face-front">
                            <div className="peel-dots-strip" style={{ opacity: dotOpacity }}>{maskedPreview}</div>
                        </div>
                        <div className="peel-face peel-face-back" />
                        <div className={`peel-seg peel-seg-2 ${animClass}`}>
                            <div className="peel-face peel-face-front">
                                <div className="peel-dots-strip" style={{ opacity: dotOpacity }}>{maskedPreview}</div>
                            </div>
                            <div className="peel-face peel-face-back" />
                            <div className={`peel-seg peel-seg-3 ${animClass}`}>
                                <div className="peel-face peel-face-front">
                                    <div className="peel-dots-strip" style={{ opacity: dotOpacity }}>{maskedPreview}</div>
                                </div>
                                <div className="peel-face peel-face-back" />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {phase === 'revealed' && <div className="peel-tucked-edge" aria-hidden="true" />}

            <button
                type="button"
                className="peel-tab"
                data-revealed={isVisuallyRevealed ? 'true' : 'false'}
                aria-label={labelText}
                title={labelText}
                onClick={handleClick}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
            >
                {isVisuallyRevealed ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
        </div>
    );
}
