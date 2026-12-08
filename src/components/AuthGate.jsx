import React, { useState, useEffect } from 'react';
import { ShieldAlert, LogOut, Mail, CheckCircle } from 'lucide-react';
import { auth, db, friendlyAuthError } from '../firebase.js';
import { ROLES, SECTORS, SECTOR_META, SCHOOL_EMAIL_DOMAIN, formatSchoolEmail, isValidLatinFullName, normalizeSocialUrl } from '../constants.js';
import { LiquidTabs, SunMoonToggle, SiteFooter, PeelPasswordInput } from './LiquidUI.jsx';

export function VerifyEmailGate({ user, lang, t, onVerified, onLogout }) {
    const [checking, setChecking] = useState(false);
    const [resending, setResending] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const isMn = lang === 'mn';

    useEffect(() => {
        if (cooldown <= 0) return;
        const id = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
        return () => clearTimeout(id);
    }, [cooldown]);

    const checkVerified = async (silent = false) => {
        if (!auth.currentUser) return;
        if (!silent) {
            setChecking(true);
            setError('');
            setNotice('');
        }
        try {
            await auth.currentUser.reload();
            if (auth.currentUser.emailVerified) {
                await auth.currentUser.getIdToken(true);
                if (onVerified) await onVerified(auth.currentUser);
            } else if (!silent) {
                setError(isMn
                    ? 'И-мэйл хараахан баталгаажаагүй байна. Сургуулийн и-мэйлээ (Spam хавтас орно) нээж баталгаажуулах холбоос дээр дарна уу.'
                    : 'Not verified yet — please open your school inbox (check Spam too) and click the verification link first.');
            }
        } catch (err) {
            if (!silent) setError(err?.message || String(err));
        } finally {
            if (!silent) setChecking(false);
        }
    };

    useEffect(() => {
        const onFocus = () => checkVerified(true);
        window.addEventListener('focus', onFocus);
        return () => window.removeEventListener('focus', onFocus);
    }, []);

    const handleResend = async () => {
        if (!auth.currentUser || cooldown > 0) return;
        setResending(true);
        setError('');
        setNotice('');
        try {
            await auth.currentUser.sendEmailVerification();
            setCooldown(60);
            setNotice(isMn
                ? `Баталгаажуулах захиаг ${user?.email} хаяг руу дахин илгээлээ.`
                : `Verification email resent to ${user?.email}.`);
        } catch (err) {
            setError(friendlyAuthError(err, lang));
        } finally {
            setResending(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-5 relative z-10">
            <div className="v3-card max-w-md w-full p-7 sm:p-8 text-center space-y-5 anim-fade-up">
                <div className="w-16 h-16 rounded-full mx-auto flex items-center justify-center shadow-lg" style={{ background: 'linear-gradient(135deg, #FF8A2B 0%, #F97316 100%)', color: '#FFFFFF' }}>
                    <Mail size={30} />
                </div>

                <div className="space-y-1.5">
                    <div className="font-display text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--orange)' }}>
                        {isMn ? 'И-мэйл баталгаажуулалт' : 'Email Verification Required'}
                    </div>
                    <h1 className="font-display font-black text-2xl tracking-tight">
                        {isMn ? 'Сургуулийн и-мэйлээ шалгана уу' : 'Verify Your School Email'}
                    </h1>
                    <p className="text-xs font-mono font-bold pt-1 break-all" style={{ color: 'var(--brand)' }}>
                        {user?.email}
                    </p>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {isMn
                        ? 'Бид таны сургуулийн и-мэйл рүү баталгаажуулах холбоос илгээлээ. И-мэйлээ (Spam / Junk хавтсыг мөн шалгаарай) нээж холбоос дээр дарсны дараа доорх товчийг дарна уу.'
                        : 'We sent a verification link to your @orkhonschool.edu.mn inbox. Open your school email (check Spam/Junk too), click the link, then tap the button below to enter.'}
                </p>

                {notice && (
                    <div className="p-3 rounded-2xl text-xs font-bold" style={{ background: 'var(--good-soft)', color: 'var(--good)' }}>
                        {notice}
                    </div>
                )}
                {error && (
                    <div className="p-3 rounded-2xl text-xs font-bold" style={{ background: 'var(--bad-soft)', color: 'var(--bad)' }}>
                        {error}
                    </div>
                )}

                <div className="space-y-2.5 pt-1">
                    <button
                        type="button"
                        disabled={checking}
                        onClick={() => checkVerified(false)}
                        className="v3-btn v3-btn-orange w-full py-3.5 text-sm font-display font-extrabold"
                    >
                        <CheckCircle size={16} />
                        {checking
                            ? t('processing')
                            : (isMn ? 'Баталгаажуулсан — Үргэлжлүүлэх' : "I've Verified — Continue")}
                    </button>

                    <div className="grid grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            disabled={resending || cooldown > 0}
                            onClick={handleResend}
                            className="v3-btn text-xs py-3"
                        >
                            {cooldown > 0
                                ? `${isMn ? 'Хүлээнэ үү' : 'Wait'} (${cooldown}s)`
                                : (isMn ? 'Дахин илгээх' : 'Resend Email')}
                        </button>
                        <button
                            type="button"
                            onClick={onLogout}
                            className="v3-btn v3-btn-bad text-xs py-3"
                        >
                            <LogOut size={14} /> {t('signOut')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export function ProfileRecoveryCard({ user, error, lang, t, tRole, tSector, onRetry, onProfileCreated, onLogout }) {
    const [name, setName] = useState(user?.displayName || '');
    const [phone, setPhone] = useState('');
    const [schoolClass, setSchoolClass] = useState('');
    const [socialLink, setSocialLink] = useState('');
    const [role, setRole] = useState(ROLES.MEMBER);
    const [sector, setSector] = useState(SECTORS[0]);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const memberSectors = SECTORS.filter((s) => s !== 'Global');

    const handleRoleChange = (e) => {
        const newRole = e.target.value;
        setRole(newRole);
        if (newRole === ROLES.PRESIDENT) setSector('Global');
        else if (newRole === ROLES.HEAD_FINANCE) setSector('Finance & Marketing');
        else if (newRole === ROLES.HEAD_EVENTS) setSector('Events & Operations');
        else if (newRole === ROLES.HEAD_COMMUNITY) setSector('Community & Partnership');
        else if (newRole === ROLES.HEAD_MEDIA) setSector('Creative & Media');
        else if (sector === 'Global') setSector(SECTORS[0]);
    };

    const handleCreateProfile = async (e) => {
        e.preventDefault();
        setFormError('');
        if (!isValidLatinFullName(name)) {
            setFormError(lang === 'mn'
                ? 'Овог нэрээ бүтнээр нь зөвхөн латин үсгээр бичнэ үү (жишээ нь: Bilguun Ganzorig — кирилл биш).'
                : 'Please enter your complete First and Last name in Latin letters only (e.g. Bilguun Ganzorig — no Cyrillic).');
            return;
        }
        const digitsOnly = phone.replace(/\D/g, '');
        if (digitsOnly.length < 6 || !schoolClass.trim()) {
            setFormError(lang === 'mn' ? 'Утасны дугаар (дор хаяж 6 орон) болон ангиа заавал бөглөнө үү.' : 'Valid phone number (at least 6 digits) and School Class are mandatory.');
            return;
        }
        setSaving(true);
        try {
            if (role === ROLES.PRESIDENT) {
                const presSnap = await db.collection('profiles').where('role', '==', ROLES.PRESIDENT).get();
                const activePresCount = presSnap.docs.filter((d) => d.data()?.status !== 'Removed').length;
                if (activePresCount >= 2) {
                    throw new Error(lang === 'mn'
                        ? 'Клуб аль хэдийн 2 Ерөнхийлөгчтэй байна. Та Салбарын ахлагч эсвэл Гишүүнээр бүртгүүлнэ үү.'
                        : 'Registration blocked: The club already has 2 Presidents. Please register as a Sector Head or Member.');
                }
            }
            const data = {
                userId: user.uid,
                name: name.trim().replace(/\s+/g, ' '),
                nickname: '',
                email: user.email || '',
                phone: phone.trim(),
                instagram: normalizeSocialUrl(socialLink),
                schoolClass: schoolClass.trim().toUpperCase(),
                role,
                sector: role === ROLES.MEMBER && sector === 'Global' ? SECTORS[0] : sector,
                status: 'Active',
                joinedAt: Date.now()
            };
            await db.collection('profiles').doc(user.uid).set(data);
            onProfileCreated({ id: user.uid, ...data });
        } catch (err) {
            setFormError(err?.message || String(err));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-5 relative z-10">
            <div className="v3-card max-w-md w-full p-7 sm:p-8 space-y-5 anim-fade-up">
                <div className="flex items-center gap-3">
                    <img src="./logo.jpg" alt="Interact Logo" className="w-12 h-12 rounded-full bg-white p-0.5 shadow" />
                    <div className="min-w-0">
                        <h2 className="font-display font-extrabold text-xl tracking-tight">
                            {error
                                ? (lang === 'mn' ? 'Профайл ачаалж чадсангүй' : 'Could Not Load Profile')
                                : (lang === 'mn' ? 'Гишүүний мэдээллээ гүйцээнэ үү' : 'Complete Your Club Profile')}
                        </h2>
                        <p className="text-xs font-mono truncate" style={{ color: 'var(--faint)' }}>{user?.email}</p>
                    </div>
                </div>

                {error ? (
                    <div className="space-y-4">
                        <div className="p-3.5 rounded-2xl text-xs font-bold" style={{ background: 'var(--bad-soft)', color: 'var(--bad)' }}>
                            {error}
                        </div>
                        {/permission/i.test(error) && (
                            <div className="p-3.5 rounded-2xl text-xs leading-relaxed v3-card-soft" style={{ color: 'var(--muted)' }}>
                                {lang === 'mn'
                                    ? 'Таны и-мэйл ба нууц үг амжилттай баталгаажсан боловч Firebase Firestore (interact-club-727bf) өгөгдлийн сангийн аюулгүй байдлын дүрэм (Rules) хугацаа нь дууссан эсвэл хандалтыг хаасан байна. Firebase Console → Firestore Database → Rules хэсгээс дүрмээ шинэчилж Publish хийнэ үү.'
                                    : 'Your email and password signed in successfully, but Firestore (interact-club-727bf) rejected reading profiles because the Firestore Security Rules expired or restrict access. Update and publish your rules in Firebase Console → Firestore Database → Rules.'}
                            </div>
                        )}
                        <div className="flex gap-2.5">
                            <button type="button" onClick={onRetry} className="v3-btn v3-btn-orange flex-1 py-3">
                                {lang === 'mn' ? 'Дахин оролдох' : 'Retry'}
                            </button>
                            <button type="button" onClick={onLogout} className="v3-btn py-3">
                                <LogOut size={15} /> {t('signOut')}
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleCreateProfile} className="space-y-3.5">
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                            {lang === 'mn'
                                ? 'Та амжилттай нэвтэрсэн боловч клубын гишүүний профайл олдсонгүй. Доорх мэдээллийг бөглөөд шууд үргэлжлүүлнэ үү.'
                                : 'You are signed in, but no club profile record was found for this account. Fill in your details below to enter the portal.'}
                        </p>
                        {formError && (
                            <div className="p-3 rounded-2xl text-xs font-bold" style={{ background: 'var(--bad-soft)', color: 'var(--bad)' }}>
                                {formError}
                            </div>
                        )}
                        <div>
                            <label className="block text-xs font-bold mb-1" style={{ color: 'var(--muted)' }}>{t('fullName')} (Latin)</label>
                            <input required type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Bilguun Ganzorig" className="v3-input" />
                            <p className="text-[10.5px] mt-1 font-medium" style={{ color: 'var(--faint)' }}>
                                {lang === 'mn' ? 'Овог нэрээ бүтнээр нь зөвхөн латин үсгээр бичнэ үү.' : 'Enter First & Last name in Latin letters only (no Cyrillic).'}
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--muted)' }}>{t('phone')} *</label>
                                <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="99112233" className="v3-input font-mono" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--muted)' }}>{t('schoolClass')} *</label>
                                <input required type="text" value={schoolClass} onChange={(e) => setSchoolClass(e.target.value)} placeholder="11A" className="v3-input uppercase" />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold mb-1" style={{ color: 'var(--muted)' }}>
                                {lang === 'mn' ? 'Instagram / Facebook холбоос (заавал биш)' : 'Instagram / Facebook Link (optional)'}
                            </label>
                            <input type="text" value={socialLink} onChange={(e) => setSocialLink(e.target.value)} placeholder="https://instagram.com/username or facebook.com/..." className="v3-input font-mono text-xs" />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--muted)' }}>{t('role')}</label>
                                <select value={role} onChange={handleRoleChange} className="v3-input text-xs cursor-pointer">
                                    {Object.values(ROLES).map((r) => (
                                        <option key={r} value={r}>{tRole(r)}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--muted)' }}>{t('sector')}</label>
                                <select
                                    value={sector}
                                    onChange={(e) => setSector(e.target.value)}
                                    disabled={role !== ROLES.MEMBER}
                                    className="v3-input text-xs cursor-pointer disabled:opacity-60"
                                >
                                    {(role === ROLES.MEMBER ? memberSectors : SECTORS).map((s) => (
                                        <option key={s} value={s}>{tSector(s)}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="flex gap-2.5 pt-2">
                            <button type="submit" disabled={saving} className="v3-btn v3-btn-orange flex-1 py-3 font-display font-extrabold">
                                {saving ? t('processing') : (lang === 'mn' ? 'Профайл хадгалах →' : 'Save & Enter Portal →')}
                            </button>
                            <button type="button" onClick={onLogout} className="v3-btn py-3">
                                <LogOut size={15} />
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}

export function IdentityGate({ profiles, darkMode, onToggleTheme, lang, setLang, langOptions, t, tRole, tSector, onSignedIn, onRegistered }) {
    const [mode, setMode] = useState('login');
    const isLogin = mode === 'login';
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [schoolClass, setSchoolClass] = useState('');
    const [socialLink, setSocialLink] = useState('');
    const [role, setRole] = useState(ROLES.MEMBER);
    const [sector, setSector] = useState(SECTORS[0]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [resetNotice, setResetNotice] = useState('');
    const [rememberMe, setRememberMe] = useState(true);

    useEffect(() => {
        const saved = localStorage.getItem('khasu_saved_email');
        if (saved) {
            const stripped = saved.toLowerCase().endsWith(SCHOOL_EMAIL_DOMAIN)
                ? saved.slice(0, -SCHOOL_EMAIL_DOMAIN.length)
                : saved;
            setEmail(stripped);
            setRememberMe(true);
        }
    }, []);

    const handleRoleChange = (e) => {
        const newRole = e.target.value;
        setRole(newRole);
        if (newRole === ROLES.PRESIDENT) setSector('Global');
        else if (newRole === ROLES.HEAD_FINANCE) setSector('Finance & Marketing');
        else if (newRole === ROLES.HEAD_EVENTS) setSector('Events & Operations');
        else if (newRole === ROLES.HEAD_COMMUNITY) setSector('Community & Partnership');
        else if (newRole === ROLES.HEAD_MEDIA) setSector('Creative & Media');
        else if (sector === 'Global') setSector(SECTORS[0]);
    };

    const handleForgotPassword = async () => {
        setError('');
        setResetNotice('');
        const cleanEmail = formatSchoolEmail(email);
        if (!cleanEmail) {
            setError(lang === 'mn'
                ? 'Нууц үг сэргээхийн тулд эхлээд сургуулийн и-мэйл хаягаа оруулна уу.'
                : 'Please enter your school email address above first, then click Forgot Password.');
            return;
        }
        setLoading(true);
        try {
            await auth.sendPasswordResetEmail(cleanEmail);
            setResetNotice(lang === 'mn'
                ? `Нууц үг сэргээх холбоосыг ${cleanEmail} хаяг руу илгээлээ. И-мэйлээ (Spam хавтас орно) шалгана уу.`
                : `Password reset link sent to ${cleanEmail}. Check your inbox (and spam folder).`);
        } catch (err) {
            setError(friendlyAuthError(err, lang));
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setResetNotice('');
        setLoading(true);
        try {
            const cleanEmail = formatSchoolEmail(email);
            if (!cleanEmail) {
                throw new Error(lang === 'mn' ? 'Сургуулийн и-мэйл хаягаа оруулна уу.' : 'Please enter your school email.');
            }
            if (rememberMe) localStorage.setItem('khasu_saved_email', cleanEmail);
            else localStorage.removeItem('khasu_saved_email');

            if (!isLogin) {
                if (!isValidLatinFullName(name)) {
                    throw new Error(lang === 'mn'
                        ? 'Овог нэрээ бүтнээр нь зөвхөн латин үсгээр бичнэ үү (жишээ нь: Bilguun Ganzorig — кирилл үсэг ашиглахгүй).'
                        : 'Please enter your complete First and Last name in Latin letters only (e.g. Bilguun Ganzorig — no Cyrillic).');
                }
                if (!cleanEmail.toLowerCase().endsWith(SCHOOL_EMAIL_DOMAIN)) {
                    throw new Error('Only @orkhonschool.edu.mn emails are allowed to register.');
                }
                const exists = profiles.some((p) => p.email && p.email.toLowerCase() === cleanEmail.toLowerCase());
                if (exists) throw new Error('Email already registered. Please sign in.');
                const digitsOnly = phone.replace(/\D/g, '');
                if (digitsOnly.length < 6 || !schoolClass.trim()) {
                    throw new Error(lang === 'mn'
                        ? 'Утасны дугаар (дор хаяж 6 орон) болон ангиа заавал оруулна уу.'
                        : 'A valid phone number (at least 6 digits) and School Class are mandatory.');
                }
                if (password.length < 6) {
                    throw new Error(lang === 'mn'
                        ? 'Нууц үг дор хаяж 6 тэмдэгттэй байх ёстой.'
                        : 'Password must be at least 6 characters.');
                }
                if (password !== confirmPassword) {
                    throw new Error(lang === 'mn'
                        ? 'Хоёр нууц үг таарахгүй байна. Ижил нууц үг оруулна уу.'
                        : 'Passwords do not match. Please enter the same password in both fields.');
                }
                const cred = await auth.createUserWithEmailAndPassword(cleanEmail, password);
                if (role === ROLES.PRESIDENT) {
                    const presSnap = await db.collection('profiles').where('role', '==', ROLES.PRESIDENT).get();
                    const activePresCount = presSnap.docs.filter((d) => d.data()?.status !== 'Removed').length;
                    if (activePresCount >= 2) {
                        try { await cred.user.delete(); } catch {}
                        throw new Error(lang === 'mn'
                            ? 'Клуб аль хэдийн 2 Ерөнхийлөгчтэй байна. Та Салбарын ахлагч эсвэл Гишүүнээр бүртгүүлнэ үү.'
                            : 'Registration blocked: The club already has 2 Presidents. Please register as a Sector Head or Member.');
                    }
                }
                await db.collection('profiles').doc(cred.user.uid).set({
                    userId: cred.user.uid,
                    name: name.trim().replace(/\s+/g, ' '),
                    nickname: '',
                    email: cleanEmail,
                    phone: phone.trim(),
                    instagram: normalizeSocialUrl(socialLink),
                    schoolClass: schoolClass.trim().toUpperCase(),
                    role,
                    sector: role === ROLES.MEMBER && sector === 'Global' ? SECTORS[0] : sector,
                    status: 'Active',
                    joinedAt: Date.now()
                });
                try {
                    await cred.user.sendEmailVerification();
                } catch (verifyErr) {
                    console.warn('Could not send verification email immediately:', verifyErr);
                }
                if (onRegistered) onRegistered();
            } else {
                const cred = await auth.signInWithEmailAndPassword(cleanEmail, password);
                if (onSignedIn && cred?.user) {
                    await onSignedIn(cred.user);
                }
            }
        } catch (err) {
            setError(friendlyAuthError(err, lang));
        } finally {
            setLoading(false);
        }
    };

    const showcaseSectors = SECTORS.filter((s) => s !== 'Global');
    const authSwitchOptions = [
        { value: 'login', label: t('signIn') },
        { value: 'register', label: t('register') }
    ];

    return (
        <div className="min-h-screen flex flex-col relative z-10 overflow-x-clip">
            <header
                className="sticky top-0 z-20 backdrop-blur-md border-b"
                style={{
                    background: darkMode ? 'rgba(6, 11, 26, 0.72)' : 'rgba(195, 223, 248, 0.72)',
                    borderColor: 'var(--line)'
                }}
            >
                <div className="max-w-[1220px] mx-auto px-4 sm:px-5 h-16 sm:h-[72px] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <img src="./logo.jpg" alt="Orkhon KhaSu Interact Club Logo" className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover bg-white p-0.5 shadow" />
                        <div className="min-w-0">
                            <div className="font-display font-extrabold text-sm sm:text-base tracking-tight truncate">
                                {t('clubName')}
                            </div>
                            <div className="text-[11px] font-semibold truncate" style={{ color: 'var(--faint)' }}>
                                {t('schoolSub')}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <LiquidTabs options={langOptions} value={lang} onChange={setLang} size="sm" variant="orange" />
                        <SunMoonToggle darkMode={darkMode} onToggle={onToggleTheme} />
                        <button
                            type="button"
                            onClick={() => { setMode(isLogin ? 'register' : 'login'); setError(''); setConfirmPassword(''); }}
                            className="v3-btn v3-btn-orange text-xs sm:text-sm sm:min-w-[104px] hidden sm:inline-flex"
                        >
                            {isLogin ? t('joinClub') : t('signIn')}
                        </button>
                    </div>
                </div>
            </header>

            <main className="flex-1 max-w-[1220px] w-full mx-auto px-5 py-10 md:py-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
                    <div className="lg:col-span-7 space-y-8">
                        <div>
                            <span
                                className="v3-pill mb-4 font-display uppercase tracking-widest text-[11px]"
                                style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}
                            >
                                ✦ {t('serviceMotto')}
                            </span>
                            <h1 className="font-display font-black text-4xl sm:text-6xl xl:text-[64px] leading-[0.95] tracking-[-0.04em]">
                                {t('heroHeadline1')}<br />
                                <span style={{ color: 'var(--brand)' }}>{t('heroHeadline2')}</span>{' '}
                                <span style={{ color: 'var(--orange)' }}>{t('heroHeadline3')}</span>
                            </h1>
                            <p className="mt-5 text-base sm:text-lg max-w-xl leading-relaxed font-medium" style={{ color: 'var(--muted)' }}>
                                {t('heroLede')}
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {showcaseSectors.map((sec, idx) => {
                                const meta = SECTOR_META[sec];
                                return (
                                    <div
                                        key={sec}
                                        className="rounded-[22px] p-5 transition-transform hover:-translate-y-0.5 shadow-md"
                                        style={{ background: meta.color, color: meta.textOnSolid }}
                                    >
                                        <div className="font-mono text-xs font-bold opacity-80 mb-1">0{idx + 1}</div>
                                        <div className="font-display font-extrabold text-sm sm:text-base leading-snug mb-1.5">
                                            {tSector(sec)}
                                        </div>
                                        <p className="text-xs leading-relaxed opacity-90 font-medium">
                                            {lang === 'mn' ? meta.descMn : meta.descEn}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="lg:col-span-5">
                        <div className="v3-card p-7 sm:p-8">
                            <div className="mb-6">
                                <LiquidTabs
                                    options={authSwitchOptions}
                                    value={mode}
                                    onChange={(v) => { setMode(v); setError(''); setConfirmPassword(''); }}
                                    fullWidth
                                    variant="navy"
                                />
                            </div>

                            <h2 className="font-display font-extrabold text-2xl tracking-tight mb-1">
                                {isLogin ? t('memberPortal') : t('joinInteract')}
                            </h2>
                            <p className="text-sm font-medium mb-6" style={{ color: 'var(--muted)' }}>
                                {isLogin ? t('signInSub') : t('registerSub')}
                            </p>

                            {error && (
                                <div className="p-3.5 rounded-2xl mb-5 text-xs font-bold" style={{ background: 'var(--bad-soft)', color: 'var(--bad)' }}>
                                    {error}
                                </div>
                            )}
                            {resetNotice && (
                                <div className="p-3.5 rounded-2xl mb-5 text-xs font-bold" style={{ background: 'var(--good-soft)', color: 'var(--good)' }}>
                                    {resetNotice}
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-4">
                                {!isLogin && (
                                    <div>
                                        <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                                            {t('fullName')} <span className="font-normal opacity-75">(Latin · First &amp; Last)</span>
                                        </label>
                                        <input required type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Bilguun Ganzorig" className="v3-input" />
                                        <p className="text-[10.5px] mt-1 font-medium" style={{ color: 'var(--faint)' }}>
                                            {lang === 'mn'
                                                ? 'Овог нэрээ бүтнээр нь зөвхөн латин үсгээр бичнэ үү (жишээ нь: Bilguun Ganzorig).'
                                                : 'Complete First & Last name in Latin letters only (no Cyrillic).'}
                                        </p>
                                    </div>
                                )}

                                <div>
                                    <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>{t('schoolEmail')}</label>
                                    <div className="relative flex items-center">
                                        <input
                                            required
                                            type="text"
                                            inputMode="email"
                                            autoCapitalize="none"
                                            autoCorrect="off"
                                            spellCheck="false"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="bilguun.g2016"
                                            className={`v3-input font-mono ${!email.includes('@') ? 'pr-[168px]' : ''}`}
                                        />
                                        {!email.includes('@') && (
                                            <span
                                                className="pointer-events-none absolute right-2.5 px-2 py-1 rounded-lg font-mono text-[11px] font-bold select-none"
                                                style={{ background: 'var(--surface2)', color: 'var(--muted)' }}
                                            >
                                                {SCHOOL_EMAIL_DOMAIN}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[10.5px] mt-1 font-medium" style={{ color: 'var(--faint)' }}>
                                        {lang === 'mn'
                                            ? 'Зөвхөн эхний хэсгийг (ж.нь: bilguun.g2016) бичихэд хангалттай — @orkhonschool.edu.mn автоматаар нэмэгдэнэ.'
                                            : 'Just type your username (e.g. bilguun.g2016) — @orkhonschool.edu.mn is added automatically.'}
                                    </p>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>{t('password')}</label>
                                    <PeelPasswordInput
                                        required
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        minLength={isLogin ? undefined : 6}
                                        autoComplete={isLogin ? 'current-password' : 'new-password'}
                                        lang={lang}
                                    />
                                </div>

                                {!isLogin && (
                                    <>
                                        <div>
                                            <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                                                {lang === 'mn' ? 'Нууц үг давтах' : 'Confirm Password'}
                                            </label>
                                            <PeelPasswordInput
                                                required
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                minLength={6}
                                                autoComplete="new-password"
                                                lang={lang}
                                                invalid={confirmPassword.length > 0 && confirmPassword !== password}
                                            />
                                            {confirmPassword.length > 0 && (
                                                <p
                                                    className="text-[11px] mt-1 font-bold"
                                                    style={{
                                                        color: confirmPassword !== password
                                                            ? 'var(--crimson)'
                                                            : (password.length >= 6 ? 'var(--good)' : 'var(--muted)')
                                                    }}
                                                >
                                                    {confirmPassword !== password
                                                        ? (lang === 'mn' ? 'Нууц үг таарахгүй байна.' : 'Passwords do not match.')
                                                        : (password.length >= 6
                                                            ? (lang === 'mn' ? '✓ Нууц үг таарлаа.' : '✓ Passwords match.')
                                                            : (lang === 'mn' ? 'Нууц үг дор хаяж 6 тэмдэгттэй байх ёстой.' : 'Password must be at least 6 characters.'))}
                                                </p>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>{t('phone')} *</label>
                                                <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="99112233" className="v3-input font-mono" />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>{t('schoolClass')} *</label>
                                                <input required type="text" value={schoolClass} onChange={(e) => setSchoolClass(e.target.value)} placeholder="11A" className="v3-input uppercase" />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>
                                                {lang === 'mn' ? 'Instagram / Facebook холбоос (заавал биш)' : 'Instagram / Facebook Link (optional)'}
                                            </label>
                                            <input
                                                type="text"
                                                value={socialLink}
                                                onChange={(e) => setSocialLink(e.target.value)}
                                                placeholder="https://instagram.com/username or facebook.com/..."
                                                className="v3-input font-mono text-xs"
                                            />
                                        </div>

                                        <div className="space-y-1.5">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>{t('role')}</label>
                                                    <select value={role} onChange={handleRoleChange} className="v3-input text-xs cursor-pointer">
                                                        {Object.values(ROLES).map((r) => (
                                                            <option key={r} value={r}>{tRole(r)}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>{t('sector')}</label>
                                                    <select
                                                        value={sector}
                                                        onChange={(e) => setSector(e.target.value)}
                                                        disabled={role !== ROLES.MEMBER}
                                                        className="v3-input text-xs cursor-pointer disabled:opacity-60"
                                                    >
                                                        {(role === ROLES.MEMBER ? showcaseSectors : SECTORS).map((s) => (
                                                            <option key={s} value={s}>{tSector(s)}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                            <p className="text-[10.5px] font-medium" style={{ color: 'var(--faint)' }}>
                                                {lang === 'mn'
                                                    ? 'Ерөнхийлөгч дээд тал нь 2 байх ба Ерөнхийлөгч/Ахлагчийн салбар автоматаар тохируулагдана.'
                                                    : 'Max 2 Presidents allowed; sector auto-assigns for Presidents & Sector Heads.'}
                                            </p>
                                        </div>
                                    </>
                                )}

                                <div className="flex items-center justify-between gap-2 pt-1">
                                    <label className="flex items-center gap-2.5 cursor-pointer">
                                        <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="w-4 h-4 rounded accent-[#F97316] cursor-pointer" />
                                        <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>{t('rememberEmail')}</span>
                                    </label>
                                    {isLogin && (
                                        <button
                                            type="button"
                                            onClick={handleForgotPassword}
                                            disabled={loading}
                                            className="text-xs font-bold hover:underline cursor-pointer"
                                            style={{ color: 'var(--orange)' }}
                                        >
                                            {lang === 'mn' ? 'Нууц үгээ мартсан уу?' : 'Forgot password?'}
                                        </button>
                                    )}
                                </div>

                                <button type="submit" disabled={loading} className="v3-btn v3-btn-orange w-full py-3.5 text-sm font-display font-extrabold mt-2">
                                    {loading ? t('processing') : (isLogin ? t('enterPortal') : t('createAccount'))}
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </main>

            <div className="max-w-[1220px] w-full mx-auto px-4 sm:px-5 pb-6">
                <SiteFooter t={t} lang={lang} />
            </div>
        </div>
    );
}

export function BannedScreen({ onLogout, t }) {
    return (
        <div className="min-h-screen flex items-center justify-center p-6 relative z-10">
            <div className="v3-card max-w-md w-full p-8 text-center space-y-5">
                <div className="w-16 h-16 rounded-full mx-auto flex items-center justify-center bg-[#DC2626] text-white">
                    <ShieldAlert size={34} />
                </div>
                <h1 className="font-display font-black text-2xl">{t('accessRevoked')}</h1>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {t('accessRevokedDesc')}
                </p>
                <button onClick={onLogout} className="v3-btn v3-btn-orange w-full py-3">
                    <LogOut size={16} /> {t('signOut')}
                </button>
            </div>
        </div>
    );
}
