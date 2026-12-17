import React, { useState, useMemo, useEffect } from 'react';
import { Search, Download, Trash2, XCircle, Mail, Phone, Instagram, Edit3, Clock, Plus } from 'lucide-react';
import { db } from '../firebase.js';
import { ROLES, SECTORS, SECTOR_META, isRevoked, getMemberAccent, normalizeSocialUrl } from '../constants.js';
import { LiquidTabs } from '../components/LiquidUI.jsx';
import { CertificatesView } from './CertificatesView.jsx';

export function MembersDirectoryView({
    profiles, hours, attendanceStats, profile, isPresident, isHead,
    certSigners, onSaveSigners, onOpenMemberProfile, onDeleteMember,
    notify, lang, t, tRole, tSector, tTier
}) {
    const [memberTab, setMemberTab] = useState('directory');
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedSector, setSelectedSector] = useState('All');
    const [selectedClass, setSelectedClass] = useState('All');
    const [sortBy, setSortBy] = useState('hours_desc');
    const [viewMode, setViewMode] = useState(isPresident ? 'spreadsheet' : 'cards');

    const memberTabOptions = [
        { value: 'directory', label: t('navMembers') },
        { value: 'certificates', label: t('navCerts') }
    ];

    const isMn = lang === 'mn';
    const activeMembers = useMemo(() => profiles.filter((p) => !isRevoked(p)), [profiles]);

    const classOptions = useMemo(() => {
        const set = new Set();
        activeMembers.forEach((p) => {
            const cls = String(p.schoolClass || '').trim().toUpperCase();
            if (cls) set.add(cls);
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    }, [activeMembers]);

    const enrichedMembers = useMemo(() => {
        const q = searchTerm.toLowerCase().trim();
        const list = activeMembers
            .map((m) => {
                const uid = m.userId || m.id;
                const hrs = hours
                    .filter((h) => h.userId === uid && h.status === 'Approved')
                    .reduce((a, b) => a + Number(b.amount || 0), 0);
                const stat = attendanceStats[uid] || { present: 0, excused: 0, absent: 0 };
                const abs = stat.absent || 0;
                const inRedZone = m.role !== ROLES.PRESIDENT && abs >= 3;
                const inWatch = m.role !== ROLES.PRESIDENT && abs === 2;
                const accent = getMemberAccent(m);
                return { ...m, _uid: uid, _hours: hrs, _stat: stat, _abs: abs, _inRedZone: inRedZone, _inWatch: inWatch, _accent: accent };
            })
            .filter((m) => {
                const matchQ = !q ||
                    (m.name && m.name.toLowerCase().includes(q)) ||
                    (m.nickname && m.nickname.toLowerCase().includes(q)) ||
                    (m.schoolClass && m.schoolClass.toLowerCase().includes(q)) ||
                    (m.email && m.email.toLowerCase().includes(q));
                const matchSec = selectedSector === 'All' || m.sector === selectedSector;
                const matchCls = !isPresident || selectedClass === 'All' || String(m.schoolClass || '').trim().toUpperCase() === selectedClass;
                return matchQ && matchSec && matchCls;
            });

        if (isPresident) {
            list.sort((a, b) => {
                if (sortBy === 'hours_desc') return b._hours - a._hours || (a.name || '').localeCompare(b.name || '');
                if (sortBy === 'hours_asc') return a._hours - b._hours || (a.name || '').localeCompare(b.name || '');
                if (sortBy === 'attention_desc') return b._abs - a._abs || a._hours - b._hours;
                if (sortBy === 'class_asc') return String(a.schoolClass || 'ZZZ').localeCompare(String(b.schoolClass || 'ZZZ'), undefined, { numeric: true }) || (a.name || '').localeCompare(b.name || '');
                if (sortBy === 'name_asc') return (a.name || '').localeCompare(b.name || '');
                return 0;
            });
        }
        return list;
    }, [activeMembers, hours, attendanceStats, searchTerm, selectedSector, selectedClass, sortBy, isPresident]);

    const sectorOptions = [
        { value: 'All', label: t('all') },
        ...SECTORS.map((s) => ({ value: s, label: tSector(s) }))
    ];

    const viewModeOptions = [
        { value: 'spreadsheet', label: isMn ? 'Хүснэгт' : 'Spreadsheet' },
        { value: 'cards', label: isMn ? 'Карт' : 'Cards' }
    ];

    const handleExportCsv = () => {
        const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const header = ['Name', 'Class', 'Sector', 'Role', 'Service Hours', 'Present', 'Excused', 'Unexcused Absences', 'Attention', 'Phone', 'Social', 'Email'];
        const rows = enrichedMembers.map((m) => [
            m.name || '',
            m.schoolClass || '',
            m.sector || '',
            m.role || '',
            m._hours,
            m._stat.present || 0,
            m._stat.excused || 0,
            m._abs,
            m._inRedZone ? 'RED ZONE' : m._inWatch ? 'WATCH' : 'OK',
            m.phone || '',
            m.instagram || '',
            m.email || ''
        ]);
        const csv = [header, ...rows].map((r) => r.map(escCsv).join(',')).join('\r\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Orkhon-KhaSu-Interact-Members-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const toggleHoursSort = () => setSortBy((prev) => (prev === 'hours_desc' ? 'hours_asc' : 'hours_desc'));

    return (
        <div className="space-y-6 anim-fade-up">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="font-display text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--orange)' }}>{t('directorySub')}</div>
                    <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mt-0.5">{t('clubMembers')}</h1>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                    <LiquidTabs options={memberTabOptions} value={memberTab} onChange={setMemberTab} size="sm" variant="orange" />
                    {memberTab === 'directory' && isPresident && (
                        <LiquidTabs options={viewModeOptions} value={viewMode} onChange={setViewMode} size="sm" variant="navy" />
                    )}
                    {memberTab === 'directory' && (
                        <span className="v3-pill" style={{ background: 'var(--navy)', color: '#FF8A2B' }}>
                            {enrichedMembers.length} {t('activeMembers')}
                        </span>
                    )}
                </div>
            </div>

            {memberTab === 'certificates' ? (
                <CertificatesView
                    profiles={profiles}
                    hours={hours}
                    profile={profile}
                    isPresident={isPresident}
                    isHead={isHead}
                    certSigners={certSigners}
                    onSaveSigners={onSaveSigners}
                    notify={notify}
                    lang={lang}
                    t={t}
                    tRole={tRole}
                    tSector={tSector}
                    tTier={tTier}
                />
            ) : (
            <>

            <section className="v3-card p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className={`relative ${isPresident ? 'md:col-span-5' : 'md:col-span-12'}`}>
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2" size={18} style={{ color: 'var(--faint)' }} />
                        <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder={t('searchMembersPh')} className="v3-input pl-11 pr-16" />
                        {searchTerm && (
                            <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold px-2.5 py-1 rounded-full v3-card-soft">
                                ×
                            </button>
                        )}
                    </div>

                    {isPresident && (
                        <>
                            <select
                                value={selectedClass}
                                onChange={(e) => setSelectedClass(e.target.value)}
                                className="v3-input text-xs font-bold md:col-span-2 cursor-pointer"
                                aria-label="Filter by class"
                            >
                                <option value="All">{isMn ? 'Бүх анги' : 'All Classes'}</option>
                                {classOptions.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>

                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                className="v3-input text-xs font-bold md:col-span-3 cursor-pointer"
                                aria-label="Sort members"
                            >
                                <option value="hours_desc">{isMn ? 'Цаг: Ихээс бага ↓' : 'Service Hours: High → Low ↓'}</option>
                                <option value="hours_asc">{isMn ? 'Цаг: Багаас их ↑' : 'Service Hours: Low → High ↑'}</option>
                                <option value="attention_desc">{isMn ? 'Анхаарал / Таслалт ↓' : 'Attention / Absences ↓'}</option>
                                <option value="class_asc">{isMn ? 'Ангиар (A → Z)' : 'Class (A → Z)'}</option>
                                <option value="name_asc">{isMn ? 'Нэрээр (A → Z)' : 'Name (A → Z)'}</option>
                            </select>

                            <button
                                type="button"
                                onClick={handleExportCsv}
                                className="v3-btn v3-btn-orange text-xs md:col-span-2 py-2.5"
                                title="Export filtered spreadsheet as CSV"
                            >
                                <Download size={14} /> CSV
                            </button>
                        </>
                    )}
                </div>
                <LiquidTabs options={sectorOptions} value={selectedSector} onChange={setSelectedSector} size="sm" variant="orange" />
            </section>

            {isPresident && viewMode === 'spreadsheet' ? (
                <section className="v3-card overflow-hidden">
                    <div className="overflow-x-auto v3-scroll">
                        <table className="w-full text-left border-collapse min-w-[780px]">
                            <thead>
                                <tr className="border-b text-[11px] font-display font-extrabold uppercase tracking-wider" style={{ background: 'var(--surface2)', borderColor: 'var(--line)', color: 'var(--muted)' }}>
                                    <th className="py-3 px-4 w-10">#</th>
                                    <th className="py-3 px-3 cursor-pointer select-none hover:text-[var(--ink)]" onClick={() => setSortBy('name_asc')}>
                                        {isMn ? 'Гишүүн' : 'Member'} {sortBy === 'name_asc' && '↑'}
                                    </th>
                                    <th className="py-3 px-3 cursor-pointer select-none hover:text-[var(--ink)]" onClick={() => setSortBy('class_asc')}>
                                        {isMn ? 'Анги' : 'Class'} {sortBy === 'class_asc' && '↑'}
                                    </th>
                                    <th className="py-3 px-3">{isMn ? 'Салбар' : 'Sector'}</th>
                                    <th className="py-3 px-3 cursor-pointer select-none hover:text-[var(--ink)]" onClick={toggleHoursSort}>
                                        {isMn ? 'Цаг' : 'Hours'} {sortBy === 'hours_desc' ? '↓' : sortBy === 'hours_asc' ? '↑' : '↕'}
                                    </th>
                                    <th className="py-3 px-3 cursor-pointer select-none hover:text-[var(--ink)]" onClick={() => setSortBy('attention_desc')}>
                                        {isMn ? 'Ирц ба Анхаарал' : 'Attendance & Attention'} {sortBy === 'attention_desc' && '↓'}
                                    </th>
                                    <th className="py-3 px-3">{isMn ? 'Холбоо барих' : 'Contact'}</th>
                                    <th className="py-3 px-4 text-right">{isMn ? 'Үйлдэл' : 'Actions'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y text-xs" style={{ borderColor: 'var(--line)' }}>
                                {enrichedMembers.map((m, idx) => {
                                    const socialHref = m.instagram ? normalizeSocialUrl(m.instagram) : '';
                                    return (
                                        <tr
                                            key={m._uid}
                                            onClick={() => onOpenMemberProfile(m)}
                                            className="cursor-pointer transition-colors hover:bg-[var(--surface2)]/70"
                                            style={{ borderColor: 'var(--line)' }}
                                        >
                                            <td className="py-2.5 px-4 font-mono text-[11px] font-bold" style={{ color: 'var(--faint)' }}>{idx + 1}</td>
                                            <td className="py-2.5 px-3">
                                                <div className="flex items-center gap-2.5">
                                                    <div
                                                        className="w-8 h-8 rounded-xl flex items-center justify-center font-display font-extrabold text-xs text-white overflow-hidden shrink-0 shadow-sm"
                                                        style={{ background: m._accent }}
                                                    >
                                                        {m.avatar ? <img src={m.avatar} alt={m.name} className="w-full h-full object-cover" /> : (m.nickname || m.name || '?').charAt(0).toUpperCase()}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <div className="font-display font-extrabold text-[13px] truncate max-w-[190px]">{m.name}</div>
                                                        <div className="text-[10.5px] font-semibold truncate max-w-[190px]" style={{ color: 'var(--faint)' }}>{tRole(m.role)}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <span className="px-2 py-0.5 rounded-full font-mono font-bold text-[11px]" style={{ background: `${m._accent}1F`, color: m._accent }}>
                                                    {m.schoolClass || '—'}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 font-semibold" style={{ color: 'var(--muted)' }}>
                                                {tSector(m.sector)}
                                            </td>
                                            <td className="py-2.5 px-3 font-mono font-extrabold text-sm" style={{ color: m._hours < 0 ? 'var(--crimson)' : 'var(--brand)' }}>
                                                {m._hours} h
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--muted)' }}>
                                                        P:{m._stat.present || 0} · E:{m._stat.excused || 0} · <span style={{ color: m._abs >= 2 ? 'var(--crimson)' : 'inherit' }}>A:{m._abs}</span>
                                                    </span>
                                                    {m._inRedZone ? (
                                                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold bg-[#DC2626] text-white red-zone-pulse">RED ZONE</span>
                                                    ) : m._inWatch ? (
                                                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold" style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}>WATCH (2)</span>
                                                    ) : (
                                                        <span className="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold" style={{ background: 'var(--good-soft)', color: 'var(--good)' }}>OK</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                                                <div className="flex items-center gap-2 font-mono text-[11px]">
                                                    <span style={{ color: 'var(--muted)' }}>{m.phone || '—'}</span>
                                                    {socialHref && (
                                                        <a
                                                            href={socialHref}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-1.5 py-0.5 rounded-md font-sans text-[10px] font-bold hover:opacity-80"
                                                            style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}
                                                            title={socialHref}
                                                        >
                                                            IG/FB
                                                        </a>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-2.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => onOpenMemberProfile(m)}
                                                        className="px-2.5 py-1 rounded-full text-[11px] font-bold v3-card-soft hover:opacity-80"
                                                    >
                                                        {isMn ? 'Харах' : 'View'}
                                                    </button>
                                                    {m.role !== ROLES.PRESIDENT && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onDeleteMember(m)}
                                                            className="px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 hover:opacity-85"
                                                            style={{ background: 'var(--bad-soft)', color: 'var(--bad)' }}
                                                            title="Purge member permanently"
                                                        >
                                                            <Trash2 size={12} /> {isMn ? 'Устгах' : 'Purge'}
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {enrichedMembers.length === 0 && (
                                    <tr>
                                        <td colSpan="8" className="py-10 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                                            {isMn ? 'Тохирох гишүүн олдсонгүй.' : 'No members match this filter.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {enrichedMembers.map((m) => {
                        const accent = m._accent;
                        return (
                            <div
                                key={m._uid}
                                onClick={() => onOpenMemberProfile(m)}
                                className="v3-card p-5 cursor-pointer transition-all hover:-translate-y-1 flex flex-col justify-between gap-4 relative overflow-hidden"
                                style={{
                                    borderTopWidth: '5px',
                                    borderTopColor: m._inRedZone ? '#DC2626' : accent,
                                    boxShadow: `0 12px 32px ${accent}1F`
                                }}
                            >
                                <div
                                    aria-hidden="true"
                                    className="absolute -right-8 -top-8 w-28 h-28 rounded-full pointer-events-none opacity-15"
                                    style={{ background: accent, filter: 'blur(18px)' }}
                                />
                                <div className="flex items-start gap-3.5 relative z-10">
                                    <div
                                        className="w-12 h-12 rounded-2xl flex items-center justify-center font-display font-extrabold text-lg text-white overflow-hidden shrink-0 shadow-md"
                                        style={{ background: accent, boxShadow: `0 0 0 2px ${accent}40` }}
                                    >
                                        {m.avatar ? <img src={m.avatar} alt={m.name} className="w-full h-full object-cover" /> : (m.nickname || m.name || '?').charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                            <div className="font-display font-extrabold text-base truncate">{m.name}</div>
                                            {m._inRedZone && (
                                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-[#DC2626] text-white shrink-0">RED ZONE</span>
                                            )}
                                        </div>
                                        {m.nickname && <div className="text-xs font-bold truncate" style={{ color: accent }}>&ldquo;{m.nickname}&rdquo;</div>}
                                        <div className="text-[11px] font-bold truncate mt-1" style={{ color: 'var(--muted)' }}>{tRole(m.role)}</div>
                                    </div>
                                    {isPresident && m.role !== ROLES.PRESIDENT && (
                                        <button onClick={(e) => { e.stopPropagation(); onDeleteMember(m); }} className="p-2 rounded-full shrink-0" style={{ background: 'var(--bad-soft)', color: 'var(--bad)' }} title="Purge member">
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>
                                <div className="flex items-center justify-between pt-3 border-t text-xs font-bold relative z-10" style={{ borderColor: 'var(--line)' }}>
                                    <span className="v3-pill" style={{ background: `${accent}1E`, color: accent }}>{m.schoolClass || 'N/A'}</span>
                                    <span className="font-mono font-extrabold" style={{ color: accent }}>{m._hours} h</span>
                                </div>
                            </div>
                        );
                    })}
                    {enrichedMembers.length === 0 && <div className="sm:col-span-2 lg:col-span-3 v3-card-soft p-10 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>No members match.</div>}
                </div>
            )}
            </>
            )}
        </div>
    );
}

export function MemberProfileModal({ profile, hours, attendanceStat, onClose, isPresident, currentUser, onDeleteMember, notify, lang, t, tRole, tSector }) {
    const uid = profile.userId || profile.id;
    const memberHoursList = useMemo(() => (
        hours.filter((h) => h.userId === uid).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
    ), [hours, uid]);
    const userApprovedList = memberHoursList.filter((h) => h.status === 'Approved');
    const userApprovedHours = userApprovedList.reduce((acc, h) => acc + Number(h.amount || 0), 0);
    const secMeta = SECTOR_META[profile.sector] || SECTOR_META.Global;
    const accent = getMemberAccent(profile);
    const absCount = attendanceStat?.absent || 0;
    const socialHref = profile.instagram ? normalizeSocialUrl(profile.instagram) : '';
    const isMn = lang === 'mn';

    const [editingProfile, setEditingProfile] = useState(false);
    const [savingProfile, setSavingProfile] = useState(false);
    const [form, setForm] = useState({
        name: profile.name || '',
        nickname: profile.nickname || '',
        role: profile.role || ROLES.MEMBER,
        sector: profile.sector || SECTORS[0],
        schoolClass: profile.schoolClass || '',
        phone: profile.phone || '',
        instagram: profile.instagram || '',
        hobbies: profile.hobbies || '',
        skills: profile.skills || '',
        bio: profile.bio || ''
    });

    useEffect(() => {
        setForm({
            name: profile.name || '',
            nickname: profile.nickname || '',
            role: profile.role || ROLES.MEMBER,
            sector: profile.sector || SECTORS[0],
            schoolClass: profile.schoolClass || '',
            phone: profile.phone || '',
            instagram: profile.instagram || '',
            hobbies: profile.hobbies || '',
            skills: profile.skills || '',
            bio: profile.bio || ''
        });
    }, [profile]);

    const [giveAmount, setGiveAmount] = useState('');
    const [giveDesc, setGiveDesc] = useState('');
    const [editingHourId, setEditingHourId] = useState(null);
    const [editHourForm, setEditHourForm] = useState({ amount: '', description: '', status: 'Approved' });

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        if (!form.name.trim()) return;
        setSavingProfile(true);
        try {
            await db.collection('profiles').doc(profile.id || profile.userId).update({
                name: form.name.trim(),
                nickname: form.nickname.trim(),
                role: form.role,
                sector: form.sector,
                schoolClass: form.schoolClass.trim(),
                phone: form.phone.trim(),
                instagram: form.instagram.trim(),
                hobbies: form.hobbies.trim(),
                skills: form.skills.trim(),
                bio: form.bio.trim()
            });
            setEditingProfile(false);
            if (notify) notify(isMn ? 'Гишүүний мэдээлэл шинэчлэгдлээ.' : 'Member profile updated.');
        } finally {
            setSavingProfile(false);
        }
    };

    const handleGiveHours = async (e) => {
        e.preventDefault();
        const amt = Number(giveAmount);
        if (!amt || Number.isNaN(amt)) return;
        const desc = giveDesc.trim() || `Granted by ${currentUser?.name || 'President'}`;
        await db.collection('hours').add({
            userId: uid,
            userName: profile.name || 'Member',
            amount: amt,
            description: desc,
            status: 'Approved',
            timestamp: Date.now()
        });
        setGiveAmount('');
        setGiveDesc('');
        if (notify) notify(isMn ? 'Цаг амжилттай нэмэгдлээ.' : 'Hours added.');
    };

    const handleSaveHourEdit = async (hourId) => {
        const amt = Number(editHourForm.amount);
        if (!amt || Number.isNaN(amt) || !editHourForm.description.trim()) return;
        await db.collection('hours').doc(hourId).update({
            amount: amt,
            description: editHourForm.description.trim(),
            status: editHourForm.status
        });
        setEditingHourId(null);
        if (notify) notify(isMn ? 'Цагийн бүртгэл засагдлаа.' : 'Hour entry updated.');
    };

    const handleDeleteHour = async (hourId) => {
        if (!window.confirm(isMn ? 'Энэ цагийн бүртгэлийг устгах уу?' : 'Delete this hour entry?')) return;
        await db.collection('hours').doc(hourId).delete();
        if (notify) notify(isMn ? 'Цагийн бүртгэл устгагдлаа.' : 'Hour entry deleted.');
    };

    return (
        <div className="fixed inset-0 bg-[#050917]/70 backdrop-blur-sm flex items-end sm:items-center justify-center z-[100] p-0 sm:p-4" onClick={onClose}>
            <div className="v3-card w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl anim-fade-up rounded-b-none sm:rounded-b-[26px]" onClick={(e) => e.stopPropagation()}>
                <div className="p-6 flex items-center justify-between gap-3" style={{ background: `linear-gradient(135deg, var(--navy) 0%, ${accent} 140%)`, color: '#FFFFFF' }}>
                    <div className="min-w-0">
                        <span className="font-display text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF8A2B]">Member Dossier</span>
                        <h2 className="font-display font-extrabold text-xl sm:text-2xl truncate mt-0.5">{profile.name}</h2>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {isPresident && (
                            <button
                                type="button"
                                onClick={() => setEditingProfile((v) => !v)}
                                className="v3-btn text-xs py-2 px-3.5"
                                style={{ background: editingProfile ? 'var(--orange)' : 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}
                            >
                                <Edit3 size={14} /> {editingProfile ? (isMn ? 'Болих' : 'Cancel') : (isMn ? 'Засах' : 'Edit Profile')}
                            </button>
                        )}
                        {isPresident && profile.role !== ROLES.PRESIDENT && (
                            <button onClick={() => onDeleteMember(profile)} className="v3-btn v3-btn-crimson text-xs py-2 px-3.5"><Trash2 size={14} /> Purge</button>
                        )}
                        <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15"><XCircle size={24} /></button>
                    </div>
                </div>
                <div className="p-6 overflow-y-auto v3-scroll space-y-5">
                    {isPresident && editingProfile && (
                        <form onSubmit={handleSaveProfile} className="p-5 rounded-[22px] v3-card-soft border-2 space-y-3" style={{ borderColor: 'var(--orange)' }}>
                            <div className="font-display font-extrabold text-sm flex items-center gap-2" style={{ color: 'var(--orange)' }}>
                                <Edit3 size={15} /> {isMn ? 'Профайл засах (Зураг, өнгө, нууц үгээс бусад)' : 'Edit Member Profile (excluding photo, theme color & password)'}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Name</label>
                                    <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="v3-input py-2 text-xs" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Nickname</label>
                                    <input type="text" value={form.nickname} onChange={(e) => setForm({ ...form, nickname: e.target.value })} className="v3-input py-2 text-xs" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Role</label>
                                    <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="v3-input py-2 text-xs">
                                        {Object.values(ROLES).map((r) => <option key={r} value={r}>{tRole(r)}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Sector</label>
                                    <select value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} className="v3-input py-2 text-xs">
                                        <option value="Global">Global</option>
                                        {SECTORS.map((s) => <option key={s} value={s}>{tSector(s)}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Class</label>
                                    <input type="text" value={form.schoolClass} onChange={(e) => setForm({ ...form, schoolClass: e.target.value })} className="v3-input py-2 text-xs" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Phone</label>
                                    <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="v3-input py-2 text-xs" />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Instagram / Facebook</label>
                                    <input type="text" value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} className="v3-input py-2 text-xs" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Hobbies</label>
                                    <textarea value={form.hobbies} onChange={(e) => setForm({ ...form, hobbies: e.target.value })} className="v3-input py-2 text-xs h-16" />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Skills</label>
                                    <textarea value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} className="v3-input py-2 text-xs h-16" />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Bio</label>
                                    <textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="v3-input py-2 text-xs h-16" />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-1">
                                <button type="button" onClick={() => setEditingProfile(false)} className="v3-btn text-xs py-2 px-4">{isMn ? 'Болих' : 'Cancel'}</button>
                                <button type="submit" disabled={savingProfile} className="v3-btn v3-btn-orange text-xs py-2 px-5">{savingProfile ? '...' : (isMn ? 'Хадгалах' : 'Save Changes')}</button>
                            </div>
                        </form>
                    )}
                    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 p-5 rounded-[22px] v3-card-soft">
                        <div className="w-24 h-24 rounded-3xl flex items-center justify-center font-display font-black text-3xl text-white overflow-hidden shrink-0 shadow-lg" style={{ background: accent }}>
                            {profile.avatar ? <img src={profile.avatar} alt={profile.name} className="w-full h-full object-cover" /> : (profile.nickname || profile.name || '?').charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 text-center sm:text-left space-y-2">
                            <div>
                                <h3 className="font-display font-extrabold text-2xl">{profile.name}</h3>
                                {profile.nickname && <p className="text-sm font-bold" style={{ color: accent }}>&ldquo;{profile.nickname}&rdquo;</p>}
                            </div>
                            <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                                <span className="v3-pill" style={{ background: 'var(--navy)', color: '#FF8A2B' }}>{tRole(profile.role)}</span>
                                <span className="v3-pill" style={{ background: secMeta.color, color: secMeta.textOnSolid }}>{tSector(profile.sector)}</span>
                                {profile.schoolClass && <span className="v3-pill" style={{ background: `${accent}22`, color: accent }}>{profile.schoolClass}</span>}
                                {profile.role !== ROLES.PRESIDENT && absCount >= 3 && (
                                    <span className="v3-pill bg-[#DC2626] text-white">RED ZONE ({absCount} abs)</span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                        <div className="v3-card-soft p-4 text-center">
                            <div className="text-[10px] font-display font-bold uppercase tracking-wider" style={{ color: 'var(--faint)' }}>Hours</div>
                            <div className="font-display font-black text-2xl mt-1" style={{ color: accent }}>{userApprovedHours}</div>
                        </div>
                        <div className="v3-card-soft p-4 text-center">
                            <div className="text-[10px] font-display font-bold uppercase tracking-wider" style={{ color: 'var(--faint)' }}>{t('absent')}</div>
                            <div className="font-display font-black text-2xl mt-1" style={{ color: absCount >= 3 ? 'var(--crimson)' : 'var(--ink)' }}>{absCount}/3</div>
                        </div>
                        <div className="v3-card-soft p-4 text-center">
                            <div className="text-[10px] font-display font-bold uppercase tracking-wider" style={{ color: 'var(--faint)' }}>Joined</div>
                            <div className="font-mono text-xs font-bold mt-2.5">{profile.joinedAt ? new Date(profile.joinedAt).toLocaleDateString() : 'N/A'}</div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-4 rounded-2xl border" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                            <div className="text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 mb-1" style={{ color: 'var(--faint)' }}><Mail size={12} /> Email</div>
                            <a href={`mailto:${profile.email}`} className="font-mono text-xs font-bold hover:underline break-all" style={{ color: 'var(--brand)' }}>{profile.email}</a>
                        </div>
                        <div className="p-4 rounded-2xl border" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                            <div className="text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 mb-1" style={{ color: 'var(--faint)' }}><Phone size={12} /> Phone</div>
                            {profile.phone ? <a href={`tel:${profile.phone}`} className="font-mono text-xs font-bold hover:underline">{profile.phone}</a> : <span className="font-mono text-xs" style={{ color: 'var(--faint)' }}>N/A</span>}
                        </div>
                    </div>

                    {socialHref && (
                        <div className="p-4 rounded-2xl border flex items-center justify-between gap-3" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                            <div className="min-w-0">
                                <div className="text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1.5 mb-1" style={{ color: 'var(--faint)' }}><Instagram size={12} /> Instagram / Facebook</div>
                                <a href={socialHref} target="_blank" rel="noopener noreferrer" className="font-mono text-xs font-bold hover:underline break-all" style={{ color: accent }}>
                                    {socialHref}
                                </a>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-4 rounded-2xl border" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                            <div className="text-xs font-extrabold uppercase tracking-wider mb-1.5" style={{ color: 'var(--faint)' }}>Hobbies</div>
                            <p className="text-xs font-medium whitespace-pre-wrap" style={{ color: 'var(--muted)' }}>{profile.hobbies || '—'}</p>
                        </div>
                        <div className="p-4 rounded-2xl border" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                            <div className="text-xs font-extrabold uppercase tracking-wider mb-1.5" style={{ color: 'var(--faint)' }}>Skills</div>
                            <p className="text-xs font-medium whitespace-pre-wrap" style={{ color: 'var(--muted)' }}>{profile.skills || '—'}</p>
                        </div>
                    </div>

                    {isPresident && (
                        <div className="p-5 rounded-[22px] v3-card-soft space-y-3 border" style={{ borderColor: 'var(--line)' }}>
                            <div className="flex items-center justify-between gap-2">
                                <h4 className="font-display font-extrabold text-sm flex items-center gap-2">
                                    <Clock size={16} style={{ color: 'var(--orange)' }} /> {isMn ? 'Цаг олгох ба засах' : 'Give & Edit Volunteer Hours'}
                                </h4>
                                <span className="font-mono text-xs font-bold" style={{ color: 'var(--muted)' }}>{userApprovedHours}h total</span>
                            </div>
                            <form onSubmit={handleGiveHours} className="flex flex-col sm:flex-row gap-2">
                                <input type="number" step="0.5" required value={giveAmount} onChange={(e) => setGiveAmount(e.target.value)} placeholder="+/- Hrs" className="v3-input py-2 text-xs font-mono sm:w-24" />
                                <input type="text" value={giveDesc} onChange={(e) => setGiveDesc(e.target.value)} placeholder={isMn ? 'Тайлбар (заавал биш)...' : 'Reason / description...'} className="v3-input py-2 text-xs flex-1" />
                                <button type="submit" className="v3-btn v3-btn-orange text-xs py-2 px-4 shrink-0">
                                    <Plus size={14} /> {isMn ? 'Олгох' : 'Give Hours'}
                                </button>
                            </form>
                            {memberHoursList.length > 0 && (
                                <div className="space-y-1.5 max-h-48 overflow-y-auto v3-scroll pr-1">
                                    {memberHoursList.map((h) => (
                                        editingHourId === h.id ? (
                                            <div key={h.id} className="p-3 rounded-xl border-2 space-y-2" style={{ background: 'var(--surface-solid)', borderColor: 'var(--orange)' }}>
                                                <div className="flex flex-col sm:flex-row gap-2">
                                                    <input type="number" step="0.5" value={editHourForm.amount} onChange={(e) => setEditHourForm({ ...editHourForm, amount: e.target.value })} className="v3-input py-1.5 text-xs font-mono sm:w-20" />
                                                    <input type="text" value={editHourForm.description} onChange={(e) => setEditHourForm({ ...editHourForm, description: e.target.value })} className="v3-input py-1.5 text-xs flex-1" />
                                                    <select value={editHourForm.status} onChange={(e) => setEditHourForm({ ...editHourForm, status: e.target.value })} className="v3-input py-1.5 text-xs sm:w-28">
                                                        <option value="Approved">Approved</option>
                                                        <option value="Pending">Pending</option>
                                                        <option value="Rejected">Rejected</option>
                                                    </select>
                                                </div>
                                                <div className="flex gap-2 justify-end">
                                                    <button type="button" onClick={() => setEditingHourId(null)} className="v3-btn text-xs py-1 px-3">Cancel</button>
                                                    <button type="button" onClick={() => handleSaveHourEdit(h.id)} className="v3-btn v3-btn-good text-xs py-1 px-3">Save</button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div key={h.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                                                <div className="min-w-0">
                                                    <span className="font-mono font-bold mr-2" style={{ color: h.status === 'Approved' ? 'var(--good)' : h.status === 'Rejected' ? 'var(--crimson)' : 'var(--orange)' }}>
                                                        {Number(h.amount) > 0 ? `+${h.amount}` : h.amount}h
                                                    </span>
                                                    <span className="font-medium truncate">{h.description}</span>
                                                    <span className="ml-2 text-[10px] font-bold uppercase opacity-70">({h.status})</span>
                                                </div>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    <button type="button" onClick={() => { setEditingHourId(h.id); setEditHourForm({ amount: h.amount, description: h.description, status: h.status }); }} className="v3-btn p-1.5 text-xs"><Edit3 size={12} /></button>
                                                    <button type="button" onClick={() => handleDeleteHour(h.id)} className="v3-btn p-1.5 text-xs" style={{ color: 'var(--bad)' }}><Trash2 size={12} /></button>
                                                </div>
                                            </div>
                                        )
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
