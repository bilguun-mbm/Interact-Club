import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import {
    ShieldAlert, Calendar, CheckCircle, LogOut, Users, Menu, ChevronLeft, ChevronRight,
    Flag, Instagram, Award, Home, Bell
} from 'lucide-react';
import { auth, db } from './firebase.js';
import {
    ROLES, TIERS, TRANSLATIONS, ROLE_LABELS_MN, SECTOR_LABELS_MN,
    isRevoked, computeAttendanceStats
} from './constants.js';
import { InteractiveSkyCanvas } from './components/SkyCanvas.jsx';
import { LiquidTabs, SunMoonToggle, RadialThemeOverlay, SiteFooter, WelcomeOverlay } from './components/LiquidUI.jsx';
import { IdentityGate, ProfileRecoveryCard, BannedScreen, VerifyEmailGate } from './components/AuthGate.jsx';
import { DashboardView } from './views/DashboardView.jsx';
import { EventsView, EventDetailsModal } from './views/EventsView.jsx';
import { CertificatesView } from './views/CertificatesView.jsx';
import { MembersDirectoryView, MemberProfileModal } from './views/MembersView.jsx';
import { SupportView, AdminView, TreasuryModal } from './views/AdminView.jsx';
import { ProfileView, ImagePreviewModal } from './views/ProfileView.jsx';

export function App() {
    const [user, setUser] = useState(null);
    const [emailVerified, setEmailVerified] = useState(false);
    const [profile, setProfile] = useState(null);
    const [loadingAuth, setLoadingAuth] = useState(true);
    const [profileLoading, setProfileLoading] = useState(false);
    const [authProfileError, setAuthProfileError] = useState('');
    const [showWelcome, setShowWelcome] = useState(false);

    const [lang, setLang] = useState(() => localStorage.getItem('khasu_lang') || 'en');
    const [langPhase, setLangPhase] = useState('idle');
    const [langDir, setLangDir] = useState(1);
    const langTimersRef = useRef([]);

    useEffect(() => {
        localStorage.setItem('khasu_lang', lang);
        document.documentElement.lang = lang;
    }, [lang]);

    const switchLang = (next) => {
        if (next === lang) return;
        langTimersRef.current.forEach((id) => clearTimeout(id));
        langTimersRef.current = [];
        setLangDir(next === 'mn' ? 1 : -1);
        setLangPhase('out');
        const t1 = setTimeout(() => {
            setLang(next);
            // Wait 2 frames while invisible so text widths settle cleanly before flying in (zero micro-shake)
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    setLangPhase('in');
                });
            });
        }, 240);
        const t2 = setTimeout(() => {
            setLangPhase('idle');
        }, 740);
        langTimersRef.current = [t1, t2];
    };

    const t = (key) => (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || TRANSLATIONS.en[key] || key;
    const tRole = (role) => (lang === 'mn' ? (ROLE_LABELS_MN[role] || role) : role);
    const tSector = (sec) => (lang === 'mn' ? (SECTOR_LABELS_MN[sec] || sec) : sec);
    const tTier = (idx) => {
        const tier = TIERS[idx] || TIERS[0];
        return lang === 'mn' ? tier.nameMn : tier.nameEn;
    };

    const [profiles, setProfiles] = useState([]);
    const [treasury, setTreasury] = useState([]);
    const [hours, setHours] = useState([]);
    const [events, setEvents] = useState([]);
    const [reports, setReports] = useState([]);
    const [eventIdeas, setEventIdeas] = useState([]);
    const [eventRecruitments, setEventRecruitments] = useState([]);
    const [news, setNews] = useState([]);
    const [reminders, setReminders] = useState([]);
    const [meetings, setMeetings] = useState([]);
    const [excuses, setExcuses] = useState([]);
    const [feedbacks, setFeedbacks] = useState([]);
    const [adminNav, setAdminNav] = useState({ subTab: 'attendance', seq: 0 });
    const [showNotifMenu, setShowNotifMenu] = useState(false);
    const [notifPerm, setNotifPerm] = useState(() => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'));
    const notifMenuRef = useRef(null);

    const [certSigners, setCertSigners] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem('khasu_cert_signers')) || { president1: '', president2: '', socialWorker: '' };
        } catch {
            return { president1: '', president2: '', socialWorker: '' };
        }
    });

    const [activeTab, setActiveTab] = useState('home');
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [darkMode, setDarkMode] = useState(() => localStorage.getItem('khasu_theme') === 'dark');
    const [themeTransition, setThemeTransition] = useState(null);

    const [showTreasuryModal, setShowTreasuryModal] = useState(false);
    const [viewingMemberProfile, setViewingMemberProfile] = useState(null);
    const [viewingImageModal, setViewingImageModal] = useState(null);
    const [selectedEventModal, setSelectedEventModal] = useState(null);
    const [toastMsg, setToastMsg] = useState('');

    const notify = (msg) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg((prev) => (prev === msg ? '' : prev)), 3200);
    };

    useEffect(() => {
        document.documentElement.classList.toggle('dark', darkMode);
        localStorage.setItem('khasu_theme', darkMode ? 'dark' : 'light');
    }, [darkMode]);

    const resolveUserProfile = async (u) => {
        if (!u) {
            setProfile(null);
            setProfileLoading(false);
            setAuthProfileError('');
            return null;
        }
        setProfileLoading(true);
        setAuthProfileError('');
        const withTimeout = (promise, ms = 10000) => Promise.race([
            promise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('Connection timed out while loading your profile. Please check your internet or retry.')), ms))
        ]);
        try {
            const directDoc = await withTimeout(db.collection('profiles').doc(u.uid).get());
            if (directDoc.exists) {
                const found = { id: directDoc.id, ...directDoc.data() };
                setProfile(found);
                setProfileLoading(false);
                return found;
            }
            const byUidSnap = await withTimeout(db.collection('profiles').where('userId', '==', u.uid).limit(1).get());
            if (!byUidSnap.empty) {
                const d = byUidSnap.docs[0];
                const found = { id: d.id, ...d.data() };
                setProfile(found);
                setProfileLoading(false);
                return found;
            }
            if (u.email) {
                const byEmailSnap = await withTimeout(db.collection('profiles').where('email', '==', u.email).limit(1).get());
                if (!byEmailSnap.empty) {
                    const d = byEmailSnap.docs[0];
                    const found = { id: d.id, ...d.data() };
                    setProfile(found);
                    setProfileLoading(false);
                    return found;
                }
            }
            setProfile(null);
            setProfileLoading(false);
            return null;
        } catch (err) {
            console.warn('Profile resolution error:', err);
            setAuthProfileError(err?.message || String(err));
            setProfileLoading(false);
            return null;
        }
    };

    useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged(async (u) => {
            if (u) {
                setUser(u);
                setEmailVerified(!!u.emailVerified);
                setLoadingAuth(false);
                if (u.emailVerified) {
                    await resolveUserProfile(u);
                }
            } else {
                setUser(null);
                setEmailVerified(false);
                setProfile(null);
                setProfileLoading(false);
                setAuthProfileError('');
                setActiveTab('home');
                setLoadingAuth(false);
            }
        });
        return () => unsubscribe();
    }, []);

    useEffect(() => {
        if (!user || !emailVerified) return;
        const unsubs = [];
        const mapSnap = (snap) => snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        const onSnapErr = (label) => (err) => console.warn(`Firestore [${label}] listener error:`, err);

        unsubs.push(db.collection('profiles').onSnapshot((snap) => {
            const data = mapSnap(snap);
            setProfiles(data);
            const myProfile = data.find((p) =>
                p.userId === user.uid ||
                p.id === user.uid ||
                (user.email && p.email && p.email.toLowerCase() === user.email.toLowerCase())
            );
            if (myProfile) {
                setProfile(myProfile);
                setProfileLoading(false);
                setAuthProfileError('');
            }
        }, (err) => {
            console.warn('Firestore [profiles] listener error:', err);
            setAuthProfileError((prev) => prev || err?.message || String(err));
        }));
        unsubs.push(db.collection('treasury').orderBy('timestamp', 'desc').onSnapshot((snap) => setTreasury(mapSnap(snap)), onSnapErr('treasury')));
        unsubs.push(db.collection('hours').orderBy('timestamp', 'desc').onSnapshot((snap) => setHours(mapSnap(snap)), onSnapErr('hours')));
        unsubs.push(db.collection('events').orderBy('timestamp', 'desc').onSnapshot((snap) => setEvents(mapSnap(snap)), onSnapErr('events')));
        unsubs.push(db.collection('reports').orderBy('timestamp', 'desc').onSnapshot((snap) => setReports(mapSnap(snap)), onSnapErr('reports')));
        unsubs.push(db.collection('eventIdeas').orderBy('timestamp', 'desc').onSnapshot((snap) => setEventIdeas(mapSnap(snap)), onSnapErr('eventIdeas')));
        unsubs.push(db.collection('eventRecruitments').orderBy('timestamp', 'desc').onSnapshot((snap) => setEventRecruitments(mapSnap(snap)), onSnapErr('eventRecruitments')));
        unsubs.push(db.collection('news').orderBy('timestamp', 'desc').onSnapshot((snap) => setNews(mapSnap(snap)), onSnapErr('news')));
        unsubs.push(db.collection('reminders').where('userId', '==', user.uid).onSnapshot((snap) => setReminders(mapSnap(snap)), onSnapErr('reminders')));
        unsubs.push(db.collection('meetings').orderBy('timestamp', 'desc').onSnapshot(
            (snap) => setMeetings(mapSnap(snap)),
            onSnapErr('meetings')
        ));
        unsubs.push(db.collection('excuses').orderBy('timestamp', 'desc').onSnapshot(
            (snap) => setExcuses(mapSnap(snap)),
            onSnapErr('excuses')
        ));
        unsubs.push(db.collection('settings').doc('certificates').onSnapshot(
            (doc) => {
                if (doc.exists) {
                    const data = doc.data();
                    setCertSigners((prev) => {
                        const merged = {
                            president1: data.president1 ?? prev.president1,
                            president2: data.president2 ?? prev.president2,
                            socialWorker: data.socialWorker ?? prev.socialWorker
                        };
                        localStorage.setItem('khasu_cert_signers', JSON.stringify(merged));
                        return merged;
                    });
                }
            },
            () => {}
        ));

        return () => unsubs.forEach((unsub) => unsub());
    }, [user, emailVerified]);

    const saveCertSigners = async (nextSigners) => {
        setCertSigners(nextSigners);
        localStorage.setItem('khasu_cert_signers', JSON.stringify(nextSigners));
        try {
            await db.collection('settings').doc('certificates').set({
                ...nextSigners,
                updatedAt: Date.now(),
                updatedBy: profile?.name || ''
            }, { merge: true });
        } catch {
            // LocalStorage already saved
        }
        notify(lang === 'mn' ? 'Гарын үсгийн нэрс хадгалагдлаа!' : 'Certificate signer names saved!');
    };

    const liveSelectedEvent = useMemo(() => {
        if (!selectedEventModal) return null;
        return events.find((e) => e.id === selectedEventModal.id) || null;
    }, [selectedEventModal, events]);

    const handleLogout = async () => { await auth.signOut(); };

    const isPresident = profile?.role === ROLES.PRESIDENT;
    const isHead = Boolean(profile?.role?.startsWith('Head'));
    const isFinance = profile?.role === ROLES.HEAD_FINANCE;
    const canModifyTreasury = isPresident || isFinance;

    const attendanceStats = useMemo(() => computeAttendanceStats(profiles, meetings), [profiles, meetings]);
    const redZoneMembers = useMemo(() => (
        profiles.filter((p) => {
            if (isRevoked(p) || p.role === ROLES.PRESIDENT) return false;
            const st = attendanceStats[p.userId || p.id];
            return st && st.absent >= 3;
        })
    ), [profiles, attendanceStats]);

    const deleteMemberPermanently = async (targetProfile, silent = false) => {
        if (!isPresident) {
            alert('Unauthorized: Only the President can permanently purge members.');
            return;
        }
        if (targetProfile.role === ROLES.PRESIDENT) {
            alert('Security Restriction: Presidents cannot delete fellow Presidents.');
            return;
        }
        const targetUserId = targetProfile.userId || targetProfile.id;
        const targetDocId = targetProfile.id || targetProfile.userId;
        const targetName = targetProfile.name || 'this member';

        if (!silent) {
            const confirmMsg = `PERMANENT DELETION WARNING:\n\nAre you sure you want to completely erase ${targetName} from the database?\n\nThis will purge their profile, service hours, pitch proposals, event registrations, attendance records, excuses, and reports with NO TRACE.\n\nThis action cannot be undone.`;
            if (!window.confirm(confirmMsg)) return;
        }

        try {
            await db.collection('profiles').doc(targetDocId).delete();
            if (targetUserId && targetUserId !== targetDocId) {
                await db.collection('profiles').doc(targetUserId).delete().catch(() => {});
            }

            const recSnap = await db.collection('eventRecruitments').get();
            const batch1 = db.batch();
            recSnap.forEach((doc) => {
                const data = doc.data();
                if (data.applicants && (data.applicants.includes(targetUserId) || data.applicants.includes(targetDocId))) {
                    batch1.update(doc.ref, {
                        applicants: data.applicants.filter((id) => id !== targetUserId && id !== targetDocId)
                    });
                }
            });
            await batch1.commit();

            const hoursSnap = await db.collection('hours').where('userId', '==', targetUserId).get();
            const batch2 = db.batch();
            hoursSnap.forEach((doc) => batch2.delete(doc.ref));
            await batch2.commit();

            const remSnap = await db.collection('reminders').where('userId', '==', targetUserId).get();
            const batch3 = db.batch();
            remSnap.forEach((doc) => batch3.delete(doc.ref));
            await batch3.commit();

            const ideaSnap = await db.collection('eventIdeas').where('authorId', '==', targetUserId).get();
            const batch4 = db.batch();
            ideaSnap.forEach((doc) => batch4.delete(doc.ref));
            await batch4.commit();

            const repSnap1 = await db.collection('reports').where('reportedUserId', '==', targetUserId).get();
            const repSnap2 = await db.collection('reports').where('reportedUserId', '==', targetDocId).get();
            const repSnap3 = await db.collection('reports').where('reporterId', '==', targetUserId).get();
            const batch5 = db.batch();
            repSnap1.forEach((doc) => batch5.delete(doc.ref));
            repSnap2.forEach((doc) => batch5.delete(doc.ref));
            repSnap3.forEach((doc) => batch5.delete(doc.ref));
            await batch5.commit();

            const excSnap = await db.collection('excuses').where('userId', '==', targetUserId).get().catch(() => null);
            if (excSnap) {
                const batch6 = db.batch();
                excSnap.forEach((doc) => batch6.delete(doc.ref));
                await batch6.commit();
            }
            const mtgSnap = await db.collection('meetings').get().catch(() => null);
            if (mtgSnap) {
                const batch7 = db.batch();
                let changed = false;
                mtgSnap.forEach((doc) => {
                    const recs = doc.data().records || {};
                    if (recs[targetUserId]) {
                        batch7.update(doc.ref, { [`records.${targetUserId}`]: firebase.firestore.FieldValue.delete() });
                        changed = true;
                    }
                });
                if (changed) await batch7.commit();
            }

            if (viewingMemberProfile && (viewingMemberProfile.userId === targetUserId || viewingMemberProfile.id === targetDocId)) {
                setViewingMemberProfile(null);
            }
            if (!silent) notify(`${targetName} permanently removed.`);
        } catch (err) {
            console.error('Purge error:', err);
            if (!silent) alert('Error purging member: ' + err.message);
        }
    };

    const handleToggleTheme = (e) => {
        if (themeTransition) return;
        const x = e?.clientX || window.innerWidth - 80;
        const y = e?.clientY || 32;
        const isGoingDark = !darkMode;
        setThemeTransition({ x, y, toDark: isGoingDark, expanded: false, fading: false });
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                setThemeTransition((prev) => (prev ? { ...prev, expanded: true } : null));
            });
        });
        setTimeout(() => {
            setDarkMode(isGoingDark);
            setThemeTransition((prev) => (prev ? { ...prev, fading: true } : null));
        }, 760);
        setTimeout(() => {
            setThemeTransition(null);
        }, 1000);
    };

    const pendingHoursCount = useMemo(() => hours.filter((h) => h.status === 'Pending').length, [hours]);
    const pendingIdeasCount = useMemo(() => eventIdeas.filter((i) => i.status === 'Pending').length, [eventIdeas]);
    const openReportsCount = useMemo(() => reports.filter((r) => r.status === 'Open').length, [reports]);
    const pendingExcusesCount = useMemo(() => excuses.filter((e) => e.status === 'Pending').length, [excuses]);
    const currentBalance = useMemo(() => treasury.reduce((acc, curr) => acc + Number(curr.amount || 0), 0), [treasury]);

    useEffect(() => {
        if (!user || !emailVerified || !isPresident) {
            setFeedbacks([]);
            return;
        }
        const unsub = db.collection('feedbacks').orderBy('timestamp', 'desc').onSnapshot(
            (snap) => setFeedbacks(snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }))),
            (err) => console.warn('Firestore [feedbacks] listener error:', err)
        );
        return () => unsub();
    }, [user, emailVerified, isPresident]);

    useEffect(() => {
        if (!showNotifMenu) return;
        const onDocClick = (e) => {
            if (notifMenuRef.current && !notifMenuRef.current.contains(e.target)) {
                setShowNotifMenu(false);
            }
        };
        document.addEventListener('mousedown', onDocClick);
        return () => document.removeEventListener('mousedown', onDocClick);
    }, [showNotifMenu]);

    const officerNotifications = useMemo(() => {
        if (!isPresident && !isHead) return [];
        const items = [];
        if (pendingHoursCount > 0) {
            items.push({
                id: 'hours',
                count: pendingHoursCount,
                title: lang === 'mn' ? 'Хүлээгдэж буй үйлчилгээний цаг' : 'Pending Service Hours',
                sub: lang === 'mn' ? `${pendingHoursCount} гишүүний цагийн хүсэлт` : `${pendingHoursCount} hour request(s) awaiting approval`,
                tone: 'orange',
                tab: 'home',
                scrollId: 'pending-hours-panel'
            });
        }
        if (isPresident && pendingExcusesCount > 0) {
            items.push({
                id: 'excuses',
                count: pendingExcusesCount,
                title: lang === 'mn' ? 'Чөлөөний хүсэлтүүд' : 'Attendance Excuse Requests',
                sub: lang === 'mn' ? `${pendingExcusesCount} хүсэлт шийдвэр хүлээж байна` : `${pendingExcusesCount} excuse request(s) pending review`,
                tone: 'orange',
                tab: 'admin',
                subTab: 'attendance'
            });
        }
        if (redZoneMembers.length > 0) {
            items.push({
                id: 'redzone',
                count: redZoneMembers.length,
                title: lang === 'mn' ? 'Улаан бүсийн анхааруулга' : 'RED ZONE Attendance Alert',
                sub: lang === 'mn' ? `${redZoneMembers.length} гишүүн 3+ таслалттай` : `${redZoneMembers.length} member(s) have 3+ unexcused absences`,
                tone: 'crimson',
                tab: 'admin',
                subTab: 'attendance'
            });
        }
        if (isPresident && pendingIdeasCount > 0) {
            items.push({
                id: 'ideas',
                count: pendingIdeasCount,
                title: lang === 'mn' ? 'Шинэ арга хэмжээний санаа' : 'Event Idea Pitches',
                sub: lang === 'mn' ? `${pendingIdeasCount} санаа хяналт хүлээж байна` : `${pendingIdeasCount} member pitch(es) to review`,
                tone: 'brand',
                tab: 'events'
            });
        }
        if (isPresident && openReportsCount > 0) {
            items.push({
                id: 'reports',
                count: openReportsCount,
                title: lang === 'mn' ? 'Албан ёсны гомдол' : 'Official Misconduct Reports',
                sub: lang === 'mn' ? `${openReportsCount} нээлттэй гомдол` : `${openReportsCount} open report(s) requiring action`,
                tone: 'crimson',
                tab: 'admin',
                subTab: 'reports'
            });
        }
        if (isPresident && feedbacks.length > 0) {
            items.push({
                id: 'feedbacks',
                count: feedbacks.length,
                title: lang === 'mn' ? 'Системийн санал хүсэлт' : 'Dev Feedback Inbox',
                sub: lang === 'mn' ? `${feedbacks.length} санал ирсэн байна` : `${feedbacks.length} developer feedback message(s)`,
                tone: 'brand',
                tab: 'admin',
                subTab: 'feedbacks'
            });
        }
        return items;
    }, [isPresident, isHead, lang, pendingHoursCount, pendingExcusesCount, redZoneMembers.length, pendingIdeasCount, openReportsCount, feedbacks.length]);

    const totalNotifCount = useMemo(
        () => officerNotifications.reduce((acc, item) => acc + item.count, 0),
        [officerNotifications]
    );

    const prevNotifCountsRef = useRef(null);
    const notifHydratedAtRef = useRef(0);
    useEffect(() => {
        if (!user || !emailVerified || (!isPresident && !isHead)) {
            prevNotifCountsRef.current = null;
            notifHydratedAtRef.current = 0;
            return;
        }
        if (!notifHydratedAtRef.current) {
            notifHydratedAtRef.current = Date.now();
        }
        const curr = {
            hours: pendingHoursCount,
            excuses: isPresident ? pendingExcusesCount : 0,
            ideas: isPresident ? pendingIdeasCount : 0,
            reports: isPresident ? openReportsCount : 0,
            feedbacks: isPresident ? feedbacks.length : 0
        };
        const prev = prevNotifCountsRef.current;
        prevNotifCountsRef.current = curr;
        // Ignore initial Firestore snapshot burst during first 2.5 seconds
        if (!prev || Date.now() - notifHydratedAtRef.current < 2500) return;

        const alerts = [];
        if (curr.hours > prev.hours) alerts.push(lang === 'mn' ? 'Шинэ үйлчилгээний цагийн хүсэлт ирлээ!' : 'New service hour request received!');
        if (curr.excuses > prev.excuses) alerts.push(lang === 'mn' ? 'Шинэ чөлөөний хүсэлт ирлээ!' : 'New attendance excuse request received!');
        if (curr.ideas > prev.ideas) alerts.push(lang === 'mn' ? 'Шинэ арга хэмжээний санаа ирлээ!' : 'New event idea pitch submitted!');
        if (curr.reports > prev.reports) alerts.push(lang === 'mn' ? 'Шинэ гомдол бүртгэгдлээ!' : 'New misconduct report filed!');
        if (curr.feedbacks > prev.feedbacks) alerts.push(lang === 'mn' ? 'Шинэ системийн санал хүсэлт ирлээ!' : 'New developer feedback received!');

        if (alerts.length > 0) {
            const msg = alerts.join(' ');
            notify(msg);
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                try {
                    new Notification('Orkhon KhaSu Interact Club', { body: msg, icon: './logo.jpg' });
                } catch {}
            }
        }
    }, [user, emailVerified, isPresident, isHead, lang, pendingHoursCount, pendingExcusesCount, pendingIdeasCount, openReportsCount, feedbacks.length]);

    const handleEnableBrowserNotifs = async () => {
        if (typeof Notification === 'undefined') {
            notify(lang === 'mn' ? 'Энэ хөтөч мэдэгдэл дэмжихгүй байна.' : 'Browser notifications are not supported here.');
            return;
        }
        try {
            const res = await Notification.requestPermission();
            setNotifPerm(res);
            if (res === 'granted') {
                notify(lang === 'mn' ? 'Хөтчийн мэдэгдэл идэвхжлээ!' : 'Browser alerts enabled!');
            } else if (res === 'denied') {
                notify(lang === 'mn' ? 'Хөтчийн тохиргооноос мэдэгдлийг зөвшөөрнө үү.' : 'Alerts blocked — enable in browser site settings.');
            }
        } catch {}
    };

    const handleNavigateNotif = (item) => {
        setShowNotifMenu(false);
        if (item.tab === 'admin') {
            setAdminNav((prev) => ({ subTab: item.subTab || 'attendance', seq: prev.seq + 1 }));
            setActiveTab('admin');
        } else {
            setActiveTab(item.tab);
            if (item.scrollId) {
                setTimeout(() => {
                    const el = document.getElementById(item.scrollId);
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 120);
            }
        }
    };

    const adminBadgeCount = isPresident
        ? openReportsCount + pendingExcusesCount + redZoneMembers.length + feedbacks.length
        : redZoneMembers.length;

    const navItems = useMemo(() => [
        {
            id: 'home',
            label: t('navHome'),
            mobileLabel: t('mHome'),
            Icon: Home,
            badge: (isPresident || isHead) && pendingHoursCount > 0 ? pendingHoursCount : 0
        },
        {
            id: 'events',
            label: t('navEvents'),
            mobileLabel: t('mEvents'),
            Icon: Calendar,
            badge: isPresident && pendingIdeasCount > 0 ? pendingIdeasCount : 0
        },
        {
            id: 'certificates',
            label: t('navCerts'),
            mobileLabel: t('mCerts'),
            Icon: Award,
            badge: 0
        },
        {
            id: 'members',
            label: t('navMembers'),
            mobileLabel: t('mMembers'),
            Icon: Users,
            badge: 0
        },
        {
            id: 'support',
            label: t('navSupport'),
            mobileLabel: t('mSupport'),
            Icon: Flag,
            badge: 0
        },
        ...((isPresident || isHead) ? [{
            id: 'admin',
            label: t('navAdmin'),
            mobileLabel: t('mAdmin'),
            Icon: ShieldAlert,
            badge: adminBadgeCount
        }] : [])
    ], [lang, isPresident, isHead, pendingHoursCount, pendingIdeasCount, adminBadgeCount]);

    // Sidebar Orange Water-Droplet Pill (rAF Constant-Volume Spring + Live Drag Scrubbing)
    const navListRef = useRef(null);
    const itemRefs = useRef({});
    const sidePillRef = useRef(null);
    const sidePhysRef = useRef({ y: 0, vy: 0, h: 46, ty: 0, th: 46, init: false, visible: false, raf: 0 });
    const sideDragRef = useRef({ active: false, moved: false, startY: 0, pointerId: null });
    const [isSideDragging, setIsSideDragging] = useState(false);

    const activeTabRef = useRef(activeTab);
    activeTabRef.current = activeTab;

    const startSideSpring = () => {
        const p = sidePhysRef.current;
        if (p.raf) return;
        const step = () => {
            const dy = p.ty - p.y;
            p.vy = (p.vy + dy * 0.19) * 0.74;
            p.y += p.vy;
            p.h += (p.th - p.h) * 0.28;

            // Smooth bounded liquid stretch (never expands too large across distant tabs)
            const stretchY = 1 + Math.min(0.16, Math.abs(p.vy) * 0.0065);
            const scaleX = 1 / Math.sqrt(stretchY);

            if (sidePillRef.current) {
                sidePillRef.current.style.height = `${p.h}px`;
                sidePillRef.current.style.opacity = p.visible ? '1' : '0';
                sidePillRef.current.style.transform = `translate3d(0, ${p.y}px, 0) scaleX(${scaleX}) scaleY(${stretchY})`;
            }

            if (sideDragRef.current.active || Math.abs(dy) > 0.25 || Math.abs(p.vy) > 0.18 || Math.abs(p.th - p.h) > 0.25) {
                p.raf = requestAnimationFrame(step);
            } else {
                p.y = p.ty;
                p.h = p.th;
                p.vy = 0;
                p.raf = 0;
                if (sidePillRef.current) {
                    sidePillRef.current.style.height = `${p.h}px`;
                    sidePillRef.current.style.opacity = p.visible ? '1' : '0';
                    sidePillRef.current.style.transform = `translate3d(0, ${p.y}px, 0) scaleX(1) scaleY(1)`;
                }
            }
        };
        p.raf = requestAnimationFrame(step);
    };

    const measureSidePill = (snap = false) => {
        const btn = itemRefs.current[activeTabRef.current];
        const p = sidePhysRef.current;
        if (btn && navListRef.current) {
            if (!sideDragRef.current.active) {
                p.ty = btn.offsetTop;
                p.th = btn.offsetHeight;
            }
            p.visible = true;
            if (!p.init || (snap && !p.raf && !sideDragRef.current.active)) {
                p.y = p.ty;
                p.h = p.th;
                p.vy = 0;
                p.init = true;
                if (sidePillRef.current) {
                    sidePillRef.current.style.height = `${p.h}px`;
                    sidePillRef.current.style.opacity = '1';
                    sidePillRef.current.style.transform = `translate3d(0, ${p.y}px, 0)`;
                }
            } else {
                startSideSpring();
            }
        } else {
            p.visible = false;
            if (sidePillRef.current) sidePillRef.current.style.opacity = '0';
        }
    };

    // Active tab change: ALWAYS flow smoothly via spring!
    useLayoutEffect(() => {
        measureSidePill(false);
    }, [activeTab]);

    // Layout/mount/resize/fonts: snap ONLY when idle (never interrupts an active tab glide)
    useEffect(() => {
        let sRaf1 = 0;
        let sRaf2 = 0;
        sRaf1 = requestAnimationFrame(() => {
            sRaf2 = requestAnimationFrame(() => measureSidePill(true));
        });
        const sTimer = setTimeout(() => measureSidePill(true), 200);
        let sRo = null;
        if (typeof ResizeObserver !== 'undefined' && navListRef.current) {
            sRo = new ResizeObserver(() => measureSidePill(true));
            sRo.observe(navListRef.current);
        }
        let sFontsCancelled = false;
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                if (!sFontsCancelled) measureSidePill(true);
            });
        }
        const onResize = () => measureSidePill(true);
        window.addEventListener('resize', onResize);
        return () => {
            sFontsCancelled = true;
            window.removeEventListener('resize', onResize);
            if (sRo) sRo.disconnect();
            if (sRaf1) cancelAnimationFrame(sRaf1);
            if (sRaf2) cancelAnimationFrame(sRaf2);
            clearTimeout(sTimer);
        };
    }, [sidebarOpen, navItems.length, user, profile, lang]);

    useEffect(() => () => {
        if (sidePhysRef.current.raf) {
            cancelAnimationFrame(sidePhysRef.current.raf);
            sidePhysRef.current.raf = 0;
        }
    }, []);

    const handleSidePointerDown = (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (!navListRef.current) return;
        const tabBtn = e.target.closest ? e.target.closest('[data-tab-id]') : null;
        // Do NOT capture pointer on pointerdown — wait until actual drag (>6px) so normal button clicks work natively!
        sideDragRef.current = {
            active: true,
            moved: false,
            captured: false,
            startY: e.clientY,
            pointerId: e.pointerId,
            startTab: tabBtn?.dataset?.tabId || null
        };
    };

    const handleSidePointerMove = (e) => {
        const d = sideDragRef.current;
        if (!d.active || !navListRef.current) return;
        if (!d.moved && Math.abs(e.clientY - d.startY) <= 6) return;
        if (!d.moved) {
            d.moved = true;
            setIsSideDragging(true);
            try {
                navListRef.current.setPointerCapture(d.pointerId);
                d.captured = true;
            } catch {}
        }
        const navRect = navListRef.current.getBoundingClientRect();
        const firstBtn = itemRefs.current[navItems[0]?.id];
        const lastBtn = itemRefs.current[navItems[navItems.length - 1]?.id];
        if (!firstBtn || !lastBtn) return;

        const p = sidePhysRef.current;
        const minY = firstBtn.offsetTop;
        const maxY = lastBtn.offsetTop;
        const desiredY = Math.max(minY, Math.min(maxY, e.clientY - navRect.top - p.h / 2));
        p.ty = desiredY;
        p.visible = true;
        startSideSpring();

        const centerY = desiredY + p.h / 2;
        for (const item of navItems) {
            const b = itemRefs.current[item.id];
            if (b && centerY >= b.offsetTop && centerY <= b.offsetTop + b.offsetHeight) {
                if (activeTab !== item.id) setActiveTab(item.id);
                break;
            }
        }
    };

    const handleSidePointerUp = () => {
        const d = sideDragRef.current;
        if (!d.active) return;
        const wasDragged = d.moved;
        const tappedTab = d.startTab;
        const wasCaptured = d.captured;
        d.active = false;
        d.captured = false;
        setIsSideDragging(false);
        if (wasCaptured) {
            try { navListRef.current?.releasePointerCapture(d.pointerId); } catch {}
        }

        if (!wasDragged && tappedTab) {
            if (activeTabRef.current !== tappedTab) setActiveTab(tappedTab);
            d.moved = false;
            return;
        }

        // Snap spring cleanly onto active tab button after drag
        const btn = itemRefs.current[activeTabRef.current];
        if (btn) {
            sidePhysRef.current.ty = btn.offsetTop;
            sidePhysRef.current.th = btn.offsetHeight;
            startSideSpring();
        }
        if (wasDragged) {
            setTimeout(() => { sideDragRef.current.moved = false; }, 60);
        } else {
            d.moved = false;
        }
    };

    // Mobile Bottom Dock rAF Sliding Orange Water Pill + Touch-Drag Scrubbing
    const dockRef = useRef(null);
    const dockBtnRefs = useRef({});
    const dockPillRef = useRef(null);
    const dockPhysRef = useRef({ x: 0, vx: 0, w: 54, tx: 0, tw: 54, h: 48, top: 6, init: false, visible: false, raf: 0 });
    const dockDragRef = useRef({ active: false, moved: false, startX: 0, pointerId: null });

    const startDockSpring = () => {
        const p = dockPhysRef.current;
        if (p.raf) return;
        const step = () => {
            const dx = p.tx - p.x;
            const dw = p.tw - p.w;
            p.vx = (p.vx + dx * 0.20) * 0.74;
            p.x += p.vx;
            p.w += dw * 0.28;
            const stretchX = 1 + Math.min(0.16, Math.abs(p.vx) * 0.0075);
            const scaleY = 1 / Math.sqrt(stretchX);
            if (dockPillRef.current) {
                dockPillRef.current.style.width = `${Math.max(32, p.w)}px`;
                dockPillRef.current.style.height = `${p.h}px`;
                dockPillRef.current.style.opacity = p.visible ? '1' : '0';
                dockPillRef.current.style.transform = `translate3d(${p.x}px, ${p.top}px, 0) scaleX(${stretchX}) scaleY(${scaleY})`;
            }
            if (dockDragRef.current.active || Math.abs(dx) > 0.25 || Math.abs(p.vx) > 0.18 || Math.abs(dw) > 0.25) {
                p.raf = requestAnimationFrame(step);
            } else {
                p.x = p.tx; p.w = p.tw; p.vx = 0; p.raf = 0;
                if (dockPillRef.current) {
                    dockPillRef.current.style.width = `${p.w}px`;
                    dockPillRef.current.style.height = `${p.h}px`;
                    dockPillRef.current.style.opacity = p.visible ? '1' : '0';
                    dockPillRef.current.style.transform = `translate3d(${p.x}px, ${p.top}px, 0) scaleX(1) scaleY(1)`;
                }
            }
        };
        p.raf = requestAnimationFrame(step);
    };

    const measureDock = (snap = false) => {
        const btn = dockBtnRefs.current[activeTabRef.current];
        const p = dockPhysRef.current;
        if (btn && dockRef.current) {
            if (!dockDragRef.current.active) {
                p.tx = btn.offsetLeft;
                p.tw = btn.offsetWidth;
                p.h = btn.offsetHeight;
                p.top = btn.offsetTop;
            }
            p.visible = true;
            if (!p.init || (snap && !p.raf && !dockDragRef.current.active)) {
                p.x = p.tx; p.w = p.tw; p.vx = 0; p.init = true;
                if (dockPillRef.current) {
                    dockPillRef.current.style.width = `${p.w}px`;
                    dockPillRef.current.style.height = `${p.h}px`;
                    dockPillRef.current.style.opacity = '1';
                    dockPillRef.current.style.transform = `translate3d(${p.x}px, ${p.top}px, 0)`;
                }
            } else {
                startDockSpring();
            }
        } else {
            p.visible = false;
            if (dockPillRef.current) dockPillRef.current.style.opacity = '0';
        }
    };

    useLayoutEffect(() => {
        measureDock(false);
    }, [activeTab]);

    useEffect(() => {
        let dRaf1 = 0;
        let dRaf2 = 0;
        dRaf1 = requestAnimationFrame(() => {
            dRaf2 = requestAnimationFrame(() => measureDock(true));
        });
        const dTimer = setTimeout(() => measureDock(true), 200);
        let dRo = null;
        if (typeof ResizeObserver !== 'undefined' && dockRef.current) {
            dRo = new ResizeObserver(() => measureDock(true));
            dRo.observe(dockRef.current);
        }
        let dFontsCancelled = false;
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                if (!dFontsCancelled) measureDock(true);
            });
        }
        const onResize = () => measureDock(true);
        window.addEventListener('resize', onResize);
        return () => {
            dFontsCancelled = true;
            window.removeEventListener('resize', onResize);
            if (dRo) dRo.disconnect();
            if (dRaf1) cancelAnimationFrame(dRaf1);
            if (dRaf2) cancelAnimationFrame(dRaf2);
            clearTimeout(dTimer);
        };
    }, [navItems.length, user, profile, lang]);

    useEffect(() => () => {
        if (dockPhysRef.current.raf) { cancelAnimationFrame(dockPhysRef.current.raf); dockPhysRef.current.raf = 0; }
    }, []);

    const handleDockPointerDown = (e) => {
        if (!dockRef.current) return;
        const tabBtn = e.target.closest ? e.target.closest('[data-tab-id]') : null;
        dockDragRef.current = {
            active: true,
            moved: false,
            captured: false,
            startX: e.clientX,
            pointerId: e.pointerId,
            startTab: tabBtn?.dataset?.tabId || null
        };
    };

    const handleDockPointerMove = (e) => {
        const d = dockDragRef.current;
        if (!d.active || !dockRef.current) return;
        if (!d.moved && Math.abs(e.clientX - d.startX) <= 6) return;
        if (!d.moved) {
            d.moved = true;
            try {
                dockRef.current.setPointerCapture(d.pointerId);
                d.captured = true;
            } catch {}
        }
        const rect = dockRef.current.getBoundingClientRect();
        const firstBtn = dockBtnRefs.current[navItems[0]?.id];
        const lastBtn = dockBtnRefs.current[navItems[navItems.length - 1]?.id];
        if (!firstBtn || !lastBtn) return;
        const p = dockPhysRef.current;
        const desiredX = Math.max(firstBtn.offsetLeft, Math.min(lastBtn.offsetLeft, e.clientX - rect.left - p.w / 2));
        p.tx = desiredX;
        p.visible = true;
        startDockSpring();
        const centerX = desiredX + p.w / 2;
        for (const item of navItems) {
            const b = dockBtnRefs.current[item.id];
            if (b && centerX >= b.offsetLeft && centerX <= b.offsetLeft + b.offsetWidth) {
                if (activeTab !== item.id) setActiveTab(item.id);
                break;
            }
        }
    };

    const handleDockPointerUp = () => {
        const d = dockDragRef.current;
        if (!d.active) return;
        const wasDragged = d.moved;
        const tappedTab = d.startTab;
        const wasCaptured = d.captured;
        d.active = false;
        d.captured = false;
        if (wasCaptured) {
            try { dockRef.current?.releasePointerCapture(d.pointerId); } catch {}
        }
        if (!wasDragged && tappedTab) {
            if (activeTabRef.current !== tappedTab) setActiveTab(tappedTab);
            d.moved = false;
            return;
        }
        const btn = dockBtnRefs.current[activeTabRef.current];
        if (btn) {
            dockPhysRef.current.tx = btn.offsetLeft;
            dockPhysRef.current.tw = btn.offsetWidth;
            startDockSpring();
        }
        if (wasDragged) setTimeout(() => { dockDragRef.current.moved = false; }, 60);
        else d.moved = false;
    };

    const langOptions = [
        { value: 'en', label: 'EN' },
        { value: 'mn', label: 'МН' }
    ];

    if (loadingAuth) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center gap-4 relative">
                <InteractiveSkyCanvas darkMode={darkMode} />
                <div className="relative z-10 flex flex-col items-center gap-4">
                    <img src="./logo.jpg" alt="Interact Logo" className="w-20 h-20 rounded-full object-cover bg-white p-1 shadow-xl animate-pulse" />
                    <p className="font-display font-extrabold text-sm tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                        {t('connecting')}
                    </p>
                </div>
            </div>
        );
    }

    if (!user) {
        return (
            <>
                <InteractiveSkyCanvas darkMode={darkMode} />
                <RadialThemeOverlay transition={themeTransition} />
                {langPhase !== 'idle' && <div className="lang-scan-beam" aria-hidden="true" />}
                <div
                    className={`lang-stage ${langPhase === 'out' ? 'lang-out' : langPhase === 'in' ? 'lang-in' : ''}`}
                    style={{ '--lang-dir': langDir }}
                >
                    <IdentityGate
                        profiles={profiles}
                        darkMode={darkMode}
                        onToggleTheme={handleToggleTheme}
                        lang={lang}
                        setLang={switchLang}
                        langOptions={langOptions}
                        t={t}
                        tRole={tRole}
                        tSector={tSector}
                        onSignedIn={async (u) => {
                            setEmailVerified(!!u.emailVerified);
                            if (u.emailVerified) await resolveUserProfile(u);
                        }}
                        onRegistered={() => setShowWelcome(true)}
                    />
                </div>
            </>
        );
    }

    if (!emailVerified) {
        return (
            <>
                <InteractiveSkyCanvas darkMode={darkMode} />
                <RadialThemeOverlay transition={themeTransition} />
                <VerifyEmailGate
                    user={user}
                    lang={lang}
                    t={t}
                    onVerified={async (refreshedUser) => {
                        setEmailVerified(true);
                        await resolveUserProfile(refreshedUser);
                    }}
                    onLogout={handleLogout}
                />
            </>
        );
    }

    if (!profile && profileLoading) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center gap-4 relative p-6">
                <InteractiveSkyCanvas darkMode={darkMode} />
                <div className="v3-card relative z-10 p-8 max-w-sm w-full flex flex-col items-center gap-4 text-center">
                    <img src="./logo.jpg" alt="Interact Logo" className="w-16 h-16 rounded-full object-cover bg-white p-1 shadow-lg animate-pulse" />
                    <p className="font-display font-extrabold text-sm tracking-wide" style={{ color: 'var(--ink)' }}>
                        {lang === 'mn' ? 'Таны гишүүний мэдээллийг ачаалж байна...' : 'Loading your club profile...'}
                    </p>
                    <p className="text-xs font-mono" style={{ color: 'var(--faint)' }}>{user.email}</p>
                    <button type="button" onClick={handleLogout} className="v3-btn text-xs mt-1">
                        <LogOut size={14} /> {t('signOut')}
                    </button>
                </div>
            </div>
        );
    }

    if (!profile) {
        return (
            <>
                <InteractiveSkyCanvas darkMode={darkMode} />
                <RadialThemeOverlay transition={themeTransition} />
                <ProfileRecoveryCard
                    user={user}
                    error={authProfileError}
                    lang={lang}
                    t={t}
                    tRole={tRole}
                    tSector={tSector}
                    onRetry={() => resolveUserProfile(user)}
                    onProfileCreated={(created) => {
                        setProfile(created);
                        setAuthProfileError('');
                        setProfileLoading(false);
                    }}
                    onLogout={handleLogout}
                />
            </>
        );
    }

    if (isRevoked(profile)) {
        return (
            <>
                <InteractiveSkyCanvas darkMode={darkMode} />
                <BannedScreen onLogout={handleLogout} t={t} />
            </>
        );
    }

    const activeLabel = activeTab === 'profile'
        ? t('navProfile')
        : (navItems.find((n) => n.id === activeTab)?.label || t('navHome'));

    return (
        <>
            <InteractiveSkyCanvas darkMode={darkMode} />
            <RadialThemeOverlay transition={themeTransition} />
            {langPhase !== 'idle' && <div className="lang-scan-beam" aria-hidden="true" />}

            {showWelcome && (
                <WelcomeOverlay
                    name={profile.name}
                    lang={lang}
                    onContinue={() => setShowWelcome(false)}
                />
            )}

            <div
                className={`min-h-screen flex flex-col md:flex-row relative overflow-x-clip lang-stage ${langPhase === 'out' ? 'lang-out' : langPhase === 'in' ? 'lang-in' : ''}`}
                style={{ '--lang-dir': langDir }}
            >

            {/* DESKTOP DEEP DARK BLUE SIDEBAR */}
            <aside
                className="hidden md:flex flex-col shrink-0 sticky top-0 h-screen z-30 transition-all duration-300 shadow-2xl"
                style={{
                    width: sidebarOpen ? '266px' : '86px',
                    background: 'linear-gradient(180deg, var(--navy) 0%, #0A1230 100%)',
                    color: '#F8FAFF',
                    borderRight: '1px solid rgba(255,255,255,0.08)'
                }}
            >
                <div className="p-4 pt-5 flex items-center justify-between gap-2">
                    <div className={`flex items-center gap-3 min-w-0 ${!sidebarOpen ? 'justify-center w-full' : ''}`}>
                        <img
                            src="./logo.jpg"
                            alt="Interact Club Logo"
                            className="w-11 h-11 rounded-full object-cover bg-white p-0.5 shrink-0 shadow-md"
                        />
                        {sidebarOpen && (
                            <div className="min-w-0">
                                <div className="font-display font-extrabold text-sm tracking-tight truncate text-white">
                                    {t('clubShort')}
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#A9B8DF] truncate">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] inline-block shrink-0" />
                                    {lang === 'mn' ? 'Орхон ХаСү' : 'Orkhon KhaSu'}
                                </div>
                            </div>
                        )}
                    </div>
                    {sidebarOpen && (
                        <button
                            onClick={() => setSidebarOpen(false)}
                            className="p-2 rounded-full text-[#A9B8DF] hover:text-white hover:bg-white/10 transition-colors shrink-0"
                            title="Collapse sidebar"
                        >
                            <ChevronLeft size={18} />
                        </button>
                    )}
                </div>

                {!sidebarOpen && (
                    <div className="px-4 pb-2 flex justify-center">
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="p-2 rounded-full text-[#A9B8DF] hover:text-white hover:bg-white/10 transition-colors"
                            title="Expand sidebar"
                        >
                            <Menu size={18} />
                        </button>
                    </div>
                )}

                <div className="flex-1 overflow-y-auto px-3 py-3 v3-scroll">
                    {sidebarOpen && (
                        <div className="px-3 pb-2 font-display text-[10px] font-bold uppercase tracking-[0.14em] text-[#7D91C2]">
                            {t('portalNav')}
                        </div>
                    )}
                    <nav
                        ref={navListRef}
                        onPointerDown={handleSidePointerDown}
                        onPointerMove={handleSidePointerMove}
                        onPointerUp={handleSidePointerUp}
                        onPointerCancel={handleSidePointerUp}
                        className={`relative flex flex-col gap-1.5 select-none ${isSideDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
                        style={{ touchAction: 'none' }}
                        role="tablist"
                    >
                        <div
                            ref={sidePillRef}
                            aria-hidden="true"
                            className="liquid-pill liquid-pill-gloss sidebar-flow-bar"
                            style={{
                                left: 0,
                                right: 0,
                                top: 0,
                                height: '46px',
                                opacity: 0,
                                background: 'linear-gradient(135deg, #FF8A2B 0%, #F97316 100%)',
                                boxShadow: '0 8px 24px rgba(249, 115, 22, 0.42)'
                            }}
                        />

                        {navItems.map((item) => {
                            const isActive = activeTab === item.id;
                            return (
                                <button
                                    key={item.id}
                                    data-tab-id={item.id}
                                    ref={(el) => { itemRefs.current[item.id] = el; }}
                                    type="button"
                                    role="tab"
                                    aria-selected={isActive}
                                    onClick={() => { if (!sideDragRef.current.moved) setActiveTab(item.id); }}
                                    title={!sidebarOpen ? item.label : undefined}
                                    className={`relative z-10 flex items-center w-full rounded-full transition-colors duration-200 font-bold text-sm
                                        ${isSideDragging ? 'cursor-grabbing' : (isActive ? 'cursor-grab' : 'cursor-pointer')}
                                        ${sidebarOpen ? 'px-4 py-3 justify-between' : 'p-3 justify-center'}
                                        ${isActive ? 'text-white' : 'text-[#CED8F4] hover:text-white hover:bg-white/5'}`}
                                >
                                    <span className="flex items-center gap-3 min-w-0">
                                        <item.Icon size={18} className="shrink-0" strokeWidth={isActive ? 2.6 : 2.1} />
                                        {sidebarOpen && <span className="truncate font-bold">{item.label}</span>}
                                    </span>
                                    {sidebarOpen && item.badge > 0 && (
                                        <span
                                            className="px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0"
                                            style={{
                                                background: isActive ? '#121C42' : '#DC2626',
                                                color: '#FFFFFF'
                                            }}
                                        >
                                            {item.badge}
                                        </span>
                                    )}
                                    {!sidebarOpen && item.badge > 0 && (
                                        <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#DC2626] ring-2 ring-[#121C42]" />
                                    )}
                                </button>
                            );
                        })}
                    </nav>
                </div>

                <div className="p-3 space-y-2.5 border-t border-white/10">
                    <a
                        href="https://www.instagram.com/orkhonkhasu_interactclub_?utm_source=ig_web_button_share_sheet&mdxt=ZDNlZDc0MzIxNw=="
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex items-center justify-center gap-2 rounded-full py-2.5 px-3 text-xs font-extrabold text-white transition-opacity hover:opacity-90 bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#F77737] ${!sidebarOpen ? 'px-0' : ''}`}
                        title="Instagram"
                    >
                        <Instagram size={16} />
                        {sidebarOpen && <span>Instagram</span>}
                    </a>

                    <button
                        onClick={() => setActiveTab('profile')}
                        title={t('navProfile')}
                        className={`w-full flex items-center rounded-full p-2 transition-all text-left cursor-pointer ${sidebarOpen ? 'gap-3' : 'justify-center'} ${activeTab === 'profile' ? 'bg-white/15 ring-2 ring-[#F97316]' : 'hover:bg-white/10'}`}
                    >
                        <div
                            className="w-10 h-10 rounded-full flex items-center justify-center font-display font-extrabold text-sm overflow-hidden shrink-0"
                            style={{ background: '#F97316', color: '#FFFFFF' }}
                        >
                            {profile.avatar ? (
                                <img src={profile.avatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                                (profile.nickname || profile.name || '?').charAt(0).toUpperCase()
                            )}
                        </div>
                        {sidebarOpen && (
                            <div className="min-w-0 flex-1">
                                <div className="text-sm font-extrabold text-white truncate">
                                    {profile.nickname || profile.name}
                                </div>
                                <div className="text-[11px] font-semibold text-[#A9B8DF] truncate">
                                    {tRole(profile.role)}
                                </div>
                            </div>
                        )}
                    </button>
                </div>
            </aside>

            {/* MAIN CONTENT SHELL */}
            <div className="flex-1 flex flex-col min-w-0 relative z-10">
                <header
                    className="sticky top-0 z-20 h-14 md:h-auto px-3 md:px-8 md:py-3 flex items-center justify-between gap-2 backdrop-blur-md border-b"
                    style={{
                        background: darkMode ? 'rgba(6, 11, 26, 0.72)' : 'rgba(195, 223, 248, 0.72)',
                        borderColor: 'var(--line)'
                    }}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        <img
                            src="./logo.jpg"
                            alt="Logo"
                            className="w-8 h-8 rounded-full object-cover bg-white p-0.5 md:hidden shrink-0"
                        />
                        <div className="font-display font-extrabold text-sm sm:text-lg tracking-tight truncate">
                            {activeLabel}
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <LiquidTabs
                            options={langOptions}
                            value={lang}
                            onChange={switchLang}
                            size="sm"
                            variant="orange"
                        />

                        <button
                            type="button"
                            onClick={() => canModifyTreasury && setShowTreasuryModal(true)}
                            title={canModifyTreasury ? t('clickManage') : t('treasury')}
                            className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-extrabold sm:min-w-[146px] transition-transform ${canModifyTreasury ? 'cursor-pointer hover:-translate-y-0.5' : 'cursor-default'}`}
                            style={{
                                background: 'var(--surface)',
                                border: '1.5px solid var(--line-2)',
                                color: 'var(--ink)'
                            }}
                        >
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: 'var(--orange)' }} />
                            <span className="hidden sm:inline text-[10px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{t('treasury')}</span>
                            <span className="font-mono font-bold">₮{currentBalance.toLocaleString()}</span>
                        </button>

                        {(isPresident || isHead) && (
                            <div className="relative" ref={notifMenuRef}>
                                <button
                                    type="button"
                                    onClick={() => setShowNotifMenu((prev) => !prev)}
                                    title={lang === 'mn' ? 'Мэдэгдлүүд' : 'Notifications'}
                                    aria-label={lang === 'mn' ? 'Мэдэгдлүүд' : 'Notifications'}
                                    className="relative p-2.5 rounded-full transition-transform hover:-translate-y-0.5 cursor-pointer flex items-center justify-center"
                                    style={{
                                        background: totalNotifCount > 0 ? 'var(--orange-soft)' : 'var(--surface)',
                                        border: `1.5px solid ${totalNotifCount > 0 ? 'var(--orange)' : 'var(--line-2)'}`,
                                        color: totalNotifCount > 0 ? 'var(--orange)' : 'var(--ink)'
                                    }}
                                >
                                    <Bell size={16} />
                                    {totalNotifCount > 0 && (
                                        <span
                                            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center shadow"
                                            style={{ background: 'var(--crimson)', color: '#FFFFFF' }}
                                        >
                                            {totalNotifCount > 99 ? '99+' : totalNotifCount}
                                        </span>
                                    )}
                                </button>

                                {showNotifMenu && (
                                    <div
                                        className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl p-3.5 shadow-2xl z-50 border space-y-2.5"
                                        style={{ background: 'var(--surface-solid)', borderColor: 'var(--line-2)' }}
                                    >
                                        <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--line)' }}>
                                            <div className="font-display font-extrabold text-sm flex items-center gap-2">
                                                <Bell size={15} style={{ color: 'var(--orange)' }} />
                                                {lang === 'mn' ? 'Мэдэгдэл ба хүсэлтүүд' : 'Live Notifications'}
                                            </div>
                                            {notifPerm === 'default' && (
                                                <button
                                                    type="button"
                                                    onClick={handleEnableBrowserNotifs}
                                                    className="text-[10px] font-extrabold px-2.5 py-1 rounded-full cursor-pointer"
                                                    style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}
                                                >
                                                    {lang === 'mn' ? 'Мэдэгдэл асаах' : 'Enable Alerts'}
                                                </button>
                                            )}
                                            {notifPerm === 'granted' && (
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'var(--good-soft)', color: 'var(--good)' }}>
                                                    {lang === 'mn' ? 'Идэвхтэй' : 'Alerts On'}
                                                </span>
                                            )}
                                        </div>

                                        {officerNotifications.length === 0 ? (
                                            <div className="py-5 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                                                {lang === 'mn' ? 'Одоогоор хүлээгдэж буй хүсэлт алга.' : 'All caught up — no pending member requests.'}
                                            </div>
                                        ) : (
                                            <div className="space-y-1.5 max-h-72 overflow-y-auto v3-scroll">
                                                {officerNotifications.map((item) => (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        onClick={() => handleNavigateNotif(item)}
                                                        className="w-full text-left p-2.5 rounded-xl flex items-center justify-between gap-2.5 transition-colors cursor-pointer v3-card-soft hover:opacity-90"
                                                    >
                                                        <div className="min-w-0">
                                                            <div className="text-xs font-extrabold truncate">{item.title}</div>
                                                            <div className="text-[11px] font-medium truncate mt-0.5" style={{ color: 'var(--muted)' }}>{item.sub}</div>
                                                        </div>
                                                        <span
                                                            className="shrink-0 min-w-[24px] h-6 px-2 rounded-full text-[11px] font-extrabold flex items-center justify-center"
                                                            style={{
                                                                background: item.tone === 'crimson' ? 'var(--crimson)' : item.tone === 'orange' ? 'var(--orange)' : 'var(--brand)',
                                                                color: '#FFFFFF'
                                                            }}
                                                        >
                                                            {item.count}
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <SunMoonToggle darkMode={darkMode} onToggle={handleToggleTheme} />

                        <button
                            onClick={() => setActiveTab('profile')}
                            className="md:hidden w-9 h-9 rounded-full flex items-center justify-center font-display font-extrabold text-xs overflow-hidden shrink-0"
                            style={{ background: 'var(--orange)', color: '#FFFFFF' }}
                            title={t('navProfile')}
                        >
                            {profile.avatar ? (
                                <img src={profile.avatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                                (profile.nickname || profile.name || '?').charAt(0).toUpperCase()
                            )}
                        </button>

                        <button
                            onClick={handleLogout}
                            className="hidden sm:inline-flex p-2.5 rounded-full transition-colors cursor-pointer"
                            style={{ background: 'var(--bad-soft)', color: 'var(--bad)' }}
                            title={t('signOut')}
                            aria-label={t('signOut')}
                        >
                            <LogOut size={17} />
                        </button>
                    </div>
                </header>

                <main className="flex-1 w-full max-w-[1160px] mx-auto px-3.5 md:px-8 pt-5 md:pt-6 pb-28 md:pb-12 flex flex-col">
                    <div key={activeTab} className="flex-1 tab-stage">
                    {activeTab === 'home' && (
                        <DashboardView
                            treasuryBalance={currentBalance}
                            hours={hours}
                            profiles={profiles}
                            profile={profile}
                            events={events}
                            news={news}
                            reminders={reminders}
                            meetings={meetings}
                            excuses={excuses}
                            redZoneMembers={redZoneMembers}
                            pendingExcusesCount={pendingExcusesCount}
                            myAttendanceStat={attendanceStats[profile.userId || profile.id]}
                            isPresident={isPresident}
                            isHead={isHead}
                            canModifyTreasury={canModifyTreasury}
                            onOpenTreasury={() => setShowTreasuryModal(true)}
                            onOpenMemberProfile={setViewingMemberProfile}
                            onOpenImageModal={setViewingImageModal}
                            onSelectEvent={setSelectedEventModal}
                            onGoAdmin={() => setActiveTab('admin')}
                            officerNotifications={officerNotifications}
                            totalNotifCount={totalNotifCount}
                            notifPerm={notifPerm}
                            onEnableBrowserNotifs={handleEnableBrowserNotifs}
                            onNavigateNotif={handleNavigateNotif}
                            notify={notify}
                            lang={lang}
                            t={t}
                            tSector={tSector}
                            tTier={tTier}
                        />
                    )}

                    {activeTab === 'events' && (
                        <EventsView
                            events={events}
                            eventIdeas={eventIdeas}
                            eventRecruitments={eventRecruitments}
                            profile={profile}
                            isPresident={isPresident}
                            isHead={isHead}
                            onSelectEvent={setSelectedEventModal}
                            notify={notify}
                            lang={lang}
                            t={t}
                            tSector={tSector}
                        />
                    )}

                    {activeTab === 'certificates' && (
                        <CertificatesView
                            profiles={profiles}
                            hours={hours}
                            profile={profile}
                            isPresident={isPresident}
                            isHead={isHead}
                            certSigners={certSigners}
                            onSaveSigners={saveCertSigners}
                            notify={notify}
                            lang={lang}
                            t={t}
                            tRole={tRole}
                            tSector={tSector}
                            tTier={tTier}
                        />
                    )}

                    {activeTab === 'members' && (
                        <MembersDirectoryView
                            profiles={profiles}
                            hours={hours}
                            attendanceStats={attendanceStats}
                            onOpenMemberProfile={setViewingMemberProfile}
                            isPresident={isPresident}
                            onDeleteMember={deleteMemberPermanently}
                            lang={lang}
                            t={t}
                            tRole={tRole}
                            tSector={tSector}
                        />
                    )}

                    {activeTab === 'support' && (
                        <SupportView
                            profile={profile}
                            profiles={profiles}
                            isPresident={isPresident}
                            onGoAdminReports={() => {
                                setAdminNav((prev) => ({ subTab: 'reports', seq: prev.seq + 1 }));
                                setActiveTab('admin');
                            }}
                            notify={notify}
                            t={t}
                            tRole={tRole}
                        />
                    )}

                    {activeTab === 'admin' && (isPresident || isHead) && (
                        <AdminView
                            profiles={profiles}
                            meetings={meetings}
                            excuses={excuses}
                            attendanceStats={attendanceStats}
                            redZoneMembers={redZoneMembers}
                            isPresident={isPresident}
                            canModifyTreasury={canModifyTreasury}
                            reports={reports}
                            feedbacks={feedbacks}
                            adminNav={adminNav}
                            treasuryBalance={currentBalance}
                            treasuryRecords={treasury}
                            currentUser={profile}
                            eventRecruitments={eventRecruitments}
                            onOpenMemberProfile={setViewingMemberProfile}
                            onDeleteMember={deleteMemberPermanently}
                            notify={notify}
                            lang={lang}
                            t={t}
                            tRole={tRole}
                            tSector={tSector}
                        />
                    )}

                    {activeTab === 'profile' && (
                        <ProfileView
                            profile={profile}
                            hours={hours}
                            onLogout={handleLogout}
                            notify={notify}
                            lang={lang}
                            t={t}
                            tRole={tRole}
                            tSector={tSector}
                            tTier={tTier}
                        />
                    )}
                    </div>
                    <SiteFooter t={t} lang={lang} />
                </main>
            </div>
            </div>

            {/* MOBILE FLOATING NAVY BOTTOM DOCK (rAF Sliding Water Pill + Touch-Drag Scrubbing) */}
            <nav
                ref={dockRef}
                onPointerDown={handleDockPointerDown}
                onPointerMove={handleDockPointerMove}
                onPointerUp={handleDockPointerUp}
                onPointerCancel={handleDockPointerUp}
                className="md:hidden fixed left-2.5 right-2.5 z-40 rounded-full p-1.5 flex items-center justify-between shadow-2xl select-none"
                style={{
                    bottom: 'calc(10px + env(safe-area-inset-bottom, 0px))',
                    background: 'var(--navy)',
                    color: '#A9B8DF',
                    touchAction: 'none',
                    border: '1px solid rgba(255,255,255,0.12)'
                }}
                aria-label="Mobile navigation"
            >
                <div
                    ref={dockPillRef}
                    aria-hidden="true"
                    className="liquid-pill liquid-pill-gloss"
                    style={{
                        left: 0,
                        top: 0,
                        opacity: 0,
                        background: 'linear-gradient(135deg, #FF8A2B 0%, #F97316 100%)',
                        boxShadow: '0 6px 18px rgba(249, 115, 22, 0.42)'
                    }}
                />
                {navItems.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                        <button
                            key={item.id}
                            data-tab-id={item.id}
                            type="button"
                            ref={(el) => { dockBtnRefs.current[item.id] = el; }}
                            onClick={() => { if (!dockDragRef.current.moved) setActiveTab(item.id); }}
                            className="relative z-10 flex-1 min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 rounded-full transition-colors"
                            style={{ color: isActive ? '#FFFFFF' : '#A9B8DF' }}
                        >
                            <item.Icon size={17} strokeWidth={isActive ? 2.5 : 2} />
                            <span className="text-[9.5px] font-bold leading-none truncate max-w-full">
                                {item.mobileLabel || item.label}
                            </span>
                            {item.badge > 0 && (
                                <span className="absolute top-1 right-1.5 w-2 h-2 rounded-full bg-[#DC2626] ring-1 ring-[#121C42]" />
                            )}
                        </button>
                    );
                })}
            </nav>

            {/* MODALS */}
            {showTreasuryModal && canModifyTreasury && (
                <TreasuryModal
                    onClose={() => setShowTreasuryModal(false)}
                    profile={profile}
                    balance={currentBalance}
                    treasuryRecords={treasury}
                    notify={notify}
                    t={t}
                />
            )}

            {viewingMemberProfile && (
                <MemberProfileModal
                    profile={viewingMemberProfile}
                    hours={hours}
                    attendanceStat={attendanceStats[viewingMemberProfile.userId || viewingMemberProfile.id]}
                    onClose={() => setViewingMemberProfile(null)}
                    isPresident={isPresident}
                    onDeleteMember={deleteMemberPermanently}
                    t={t}
                    tRole={tRole}
                    tSector={tSector}
                />
            )}

            {viewingImageModal && (
                <ImagePreviewModal
                    data={viewingImageModal}
                    onClose={() => setViewingImageModal(null)}
                />
            )}

            {liveSelectedEvent && (
                <EventDetailsModal
                    event={liveSelectedEvent}
                    eventRecruitments={eventRecruitments}
                    profile={profile}
                    profiles={profiles}
                    onClose={() => setSelectedEventModal(null)}
                    onOpenMemberProfile={setViewingMemberProfile}
                    notify={notify}
                    lang={lang}
                    tSector={tSector}
                />
            )}

            {toastMsg && (
                <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[120] anim-fade-up">
                    <div
                        className="px-5 py-3 rounded-full font-bold text-sm shadow-xl flex items-center gap-2"
                        style={{ background: 'var(--navy)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.12)' }}
                    >
                        <CheckCircle size={16} style={{ color: '#FF8A2B' }} />
                        <span>{toastMsg}</span>
                    </div>
                </div>
            )}
        </>
    );
}
