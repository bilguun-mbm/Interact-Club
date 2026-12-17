import React, { useState, useMemo, useEffect } from 'react';
import {
    ShieldAlert, Calendar, CheckCircle, XCircle, Users, Flag, Plus,
    Trash2, Send, AlertTriangle, MessageSquare, FileText, Edit3
} from 'lucide-react';
import { db } from '../firebase.js';
import { ROLES, SECTORS, isRevoked, formatReadableDate } from '../constants.js';
import { LiquidTabs, useDraftState } from '../components/LiquidUI.jsx';

export function SupportView({ profile, profiles, isPresident, onGoAdminReports, notify, t, tRole }) {
    const [reportedUser, setReportedUser, clearReportedUser] = useDraftState('report_user', '');
    const [reason, setReason, clearReason] = useDraftState('report_reason', '');
    const [reportSuccess, setReportSuccess] = useState(false);
    const [feedbackText, setFeedbackText, clearFeedbackText] = useDraftState('dev_feedback', '');
    const [sendingFeedback, setSendingFeedback] = useState(false);

    const activeProfiles = useMemo(() => profiles.filter((p) => !isRevoked(p) && p.userId !== profile.userId), [profiles, profile.userId]);

    const handleSubmitReport = async (e) => {
        e.preventDefault();
        if (!reportedUser || !reason.trim()) return;
        const target = profiles.find((p) => p.id === reportedUser || p.userId === reportedUser);
        if (!target) return;
        await db.collection('reports').add({
            reportedUserId: target.userId || target.id, reportedUserName: target.name,
            reporterId: profile.userId, reporterName: profile.name, reason: reason.trim(), status: 'Open', timestamp: Date.now()
        });
        clearReportedUser(); clearReason(); setReportSuccess(true);
        notify('Report submitted.');
        setTimeout(() => setReportSuccess(false), 3500);
    };

    const handleSubmitFeedback = async (e) => {
        e.preventDefault();
        if (!feedbackText.trim()) return;
        setSendingFeedback(true);
        await db.collection('feedbacks').add({
            text: feedbackText.trim(), authorId: profile.userId, authorName: profile.name, email: profile.email, timestamp: Date.now()
        });
        clearFeedbackText(); setSendingFeedback(false);
        notify('Feedback received. Thank you!');
    };

    return (
        <div className="space-y-7 anim-fade-up">
            <div>
                <div className="font-display text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--orange)' }}>{t('communityPortal')}</div>
                <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mt-0.5">{t('navSupport')}</h1>
            </div>

            <div className={`grid grid-cols-1 ${!isPresident ? 'lg:grid-cols-2' : 'max-w-2xl'} gap-6 items-start`}>
                {!isPresident && (
                    <section className="v3-card p-6 sm:p-7 space-y-5 border-2" style={{ borderColor: 'var(--crimson)' }}>
                        <div>
                            <h2 className="font-display font-extrabold text-2xl flex items-center gap-2.5" style={{ color: 'var(--crimson)' }}>
                                <Flag size={22} /> {t('reportMisconduct')}
                            </h2>
                            <p className="text-xs font-bold mt-3 p-3.5 rounded-2xl leading-relaxed" style={{ background: 'var(--crimson-soft)', color: 'var(--crimson)' }}>
                                {t('reportWarning')}
                            </p>
                        </div>
                        {reportSuccess && <div className="p-3.5 rounded-2xl text-xs font-extrabold text-center" style={{ background: 'var(--good-soft)', color: 'var(--good)' }}>Submitted.</div>}
                        <form onSubmit={handleSubmitReport} className="space-y-4">
                            <select required value={reportedUser} onChange={(e) => setReportedUser(e.target.value)} className="v3-input cursor-pointer">
                                <option value="">Select Member...</option>
                                {activeProfiles.map((p) => <option key={p.id || p.userId} value={p.userId || p.id}>{p.name} ({tRole(p.role)})</option>)}
                            </select>
                            <textarea required placeholder="Describe the incident objectively..." value={reason} onChange={(e) => setReason(e.target.value)} className="v3-input h-32" />
                            <button type="submit" className="v3-btn v3-btn-crimson w-full py-3.5">{t('submitReport')}</button>
                        </form>
                    </section>
                )}

                <section className="v3-card p-6 sm:p-7 space-y-5">
                    <div>
                        <h2 className="font-display font-extrabold text-2xl flex items-center gap-2.5">
                            <MessageSquare size={22} style={{ color: 'var(--brand)' }} /> {t('devFeedback')}
                        </h2>
                        <p className="text-sm font-medium mt-1.5" style={{ color: 'var(--muted)' }}>{t('devFeedbackSub')}</p>
                    </div>
                    <form onSubmit={handleSubmitFeedback} className="space-y-4">
                        <textarea required value={feedbackText} onChange={(e) => setFeedbackText(e.target.value)} placeholder="..." className="v3-input h-36" />
                        <button type="submit" disabled={sendingFeedback} className="v3-btn v3-btn-orange w-full py-3.5">
                            <Send size={15} /> {sendingFeedback ? '...' : t('sendDevelopers')}
                        </button>
                    </form>
                    {isPresident && (
                        <div className="pt-4 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--line)' }}>
                            <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>{t('tabReports')}</span>
                            <button onClick={onGoAdminReports} className="v3-btn v3-btn-pri text-xs py-2 px-4">Open →</button>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
}


export function AdminView({
    profiles, hours = [], meetings, excuses, attendanceStats, redZoneMembers,
    isPresident, canModifyTreasury, reports, feedbacks = [], adminNav,
    treasuryBalance, treasuryRecords, currentUser,
    eventRecruitments, onOpenMemberProfile, onDeleteMember,
    notify, lang, t, tRole, tSector
}) {
    const [subTab, setSubTab] = useState(adminNav?.subTab || 'attendance');

    useEffect(() => {
        if (adminNav?.subTab) {
            setSubTab(adminNav.subTab);
        }
    }, [adminNav?.seq]);

    const [selectedUsers, setSelectedUsers] = useState([]);
    const [lastChecked, setLastChecked] = useState(null);
    const [bulkSector, setBulkSector] = useState('');
    const [bulkHours, setBulkHours] = useState('');

    const [meetingTitle, setMeetingTitle, clearMeetingTitle] = useDraftState('mtg_title', '');
    const [meetingDate, setMeetingDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [meetingScope, setMeetingScope] = useDraftState('mtg_scope', 'Global');
    const [selectedMeetingId, setSelectedMeetingId] = useState('');
    const [editingMeetingId, setEditingMeetingId] = useState(null);
    const [editMeetingForm, setEditMeetingForm] = useState({ title: '', date: '', sector: 'Global' });
    const [attSectorFilter, setAttSectorFilter] = useState('All');

    const activeNonPres = useMemo(() => (
        profiles.filter((p) => !isRevoked(p) && p.role !== ROLES.PRESIDENT)
    ), [profiles]);

    const targetProfiles = useMemo(() => (
        profiles.filter((p) => !isRevoked(p) && (p.userId === currentUser.userId || p.role !== ROLES.PRESIDENT))
    ), [profiles, currentUser.userId]);

    const openReports = useMemo(() => reports.filter((r) => r.status === 'Open'), [reports]);
    const pendingExcuses = useMemo(() => excuses.filter((e) => e.status === 'Pending'), [excuses]);

    const selectedMeeting = useMemo(() => {
        if (meetings.length === 0) return null;
        return meetings.find((m) => m.id === selectedMeetingId) || meetings[0];
    }, [meetings, selectedMeetingId]);

    const adminTabOptions = [
        { value: 'attendance', label: t('tabAttendance'), badge: (isPresident ? pendingExcuses.length : 0) + redZoneMembers.length },
        { value: 'roster', label: t('tabRoster') },
        ...(isPresident ? [
            { value: 'reports', label: t('tabReports'), badge: openReports.length },
            { value: 'feedbacks', label: t('devFeedback'), badge: feedbacks.length }
        ] : [])
    ];

    const handleResolveFeedback = async (id) => {
        try {
            await db.collection('feedbacks').doc(id).delete();
            notify(lang === 'mn' ? 'Санал хүсэлтийг шийдвэрлэлээ.' : 'Feedback marked as resolved.');
        } catch (err) {
            notify(err?.message || 'Could not remove feedback.');
        }
    };

    const handleCreateMeeting = async (e) => {
        e.preventDefault();
        if (!meetingTitle.trim() || !meetingDate) return;
        const initialRecords = {};
        excuses
            .filter((ex) => ex.status === 'Accepted' && ex.meetingDate === meetingDate)
            .forEach((ex) => {
                initialRecords[ex.userId] = {
                    status: 'Excused',
                    note: `Accepted excuse: ${ex.reason}`,
                    updatedAt: Date.now(),
                    by: ex.reviewedBy || currentUser.name
                };
            });
        const docRef = await db.collection('meetings').add({
            title: meetingTitle.trim(),
            date: meetingDate,
            sector: meetingScope,
            createdBy: currentUser.userId,
            createdByName: currentUser.name,
            updatedBy: currentUser.userId,
            updatedByName: currentUser.name,
            records: initialRecords,
            timestamp: Date.now()
        });
        setSelectedMeetingId(docRef.id);
        clearMeetingTitle();
        notify(lang === 'mn' ? 'Хурал үүсгэгдлээ!' : 'Meeting session created!');
    };

    const handleSaveMeetingEdit = async (id) => {
        await db.collection('meetings').doc(id).update({
            title: editMeetingForm.title.trim(),
            date: editMeetingForm.date,
            sector: editMeetingForm.sector || 'Global',
            updatedBy: currentUser.userId,
            updatedByName: currentUser.name
        });
        setEditingMeetingId(null);
        notify('Meeting updated.');
    };

    const handleDeleteMeeting = async (id) => {
        if (window.confirm('Delete this meeting and its attendance sheet?')) {
            await db.collection('meetings').doc(id).delete();
            if (selectedMeetingId === id) setSelectedMeetingId('');
            notify('Meeting deleted.');
        }
    };

    const handleMarkAttendance = async (meetingId, uid, status) => {
        if (!status) {
            await db.collection('meetings').doc(meetingId).update({
                [`records.${uid}`]: firebase.firestore.FieldValue.delete(),
                updatedBy: currentUser.userId,
                updatedByName: currentUser.name
            });
        } else {
            await db.collection('meetings').doc(meetingId).update({
                [`records.${uid}`]: {
                    status,
                    updatedAt: Date.now(),
                    by: currentUser.name
                },
                updatedBy: currentUser.userId,
                updatedByName: currentUser.name
            });
        }
    };

    const handleAcceptExcuse = async (ex) => {
        if (!isPresident) return;
        await db.collection('excuses').doc(ex.id).update({
            status: 'Accepted',
            reviewedBy: currentUser.name,
            reviewedAt: Date.now()
        });
        const targetMeeting = (ex.meetingId && meetings.find((m) => m.id === ex.meetingId))
            || meetings.find((m) => m.date === ex.meetingDate);
        if (targetMeeting) {
            await db.collection('meetings').doc(targetMeeting.id).update({
                [`records.${ex.userId}`]: {
                    status: 'Excused',
                    note: `Excused (Accepted by ${currentUser.name}): ${ex.reason}`,
                    updatedAt: Date.now(),
                    by: currentUser.name
                },
                updatedBy: currentUser.userId,
                updatedByName: currentUser.name
            });
        }
        notify(lang === 'mn' ? `${ex.userName}-ийн чөлөө батлагдаж ирцэд Чөлөөтэй гэж бүртгэгдлээ.` : `Excuse accepted — ${ex.userName} automatically marked Excused!`);
    };

    const handleDeclineExcuse = async (ex) => {
        if (!isPresident) return;
        await db.collection('excuses').doc(ex.id).update({
            status: 'Declined',
            reviewedBy: currentUser.name,
            reviewedAt: Date.now()
        });
        notify(lang === 'mn' ? 'Чөлөөний хүсэлтээс татгалзлаа (ирцэд өөрчлөлт оруулаагүй).' : 'Excuse declined silently (attendance unchanged).');
    };

    const handleExcuseOneAbsence = async (uid, meetingId) => {
        if (!isPresident) return;
        await db.collection('meetings').doc(meetingId).update({
            [`records.${uid}`]: {
                status: 'Excused',
                note: `Excused from Red Zone by President ${currentUser.name}`,
                updatedAt: Date.now(),
                by: currentUser.name
            }
        });
        notify('Absence excused.');
    };

    const handleExcuseAllRedZone = async (member) => {
        if (!isPresident) return;
        const uid = member.userId || member.id;
        const absMeetings = attendanceStats[uid]?.absentMeetings || [];
        if (absMeetings.length === 0) return;
        await Promise.all(absMeetings.map((m) => db.collection('meetings').doc(m.id).update({
            [`records.${uid}`]: {
                status: 'Excused',
                note: `Cleared from Red Zone by President ${currentUser.name}`,
                updatedAt: Date.now(),
                by: currentUser.name
            }
        })));
        notify(`${member.name} excused and cleared from Red Zone.`);
    };

    const handleRevokeSingle = async (member) => {
        if (!isPresident) return;
        if (!window.confirm(`Revoke portal access for ${member.name}?`)) return;
        const uid = member.userId || member.id;
        await db.collection('profiles').doc(member.id || uid).update({ status: 'Removed' });
        const recsToUpdate = (eventRecruitments || []).filter((r) => r.applicants && r.applicants.includes(uid));
        for (const r of recsToUpdate) {
            await db.collection('eventRecruitments').doc(r.id).update({ applicants: r.applicants.filter((id) => id !== uid) });
        }
        notify(`Access revoked for ${member.name}.`);
    };

    const handleSendEmail = (targetEmail, subject, body) => {
        window.location.href = `mailto:${targetEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}\n\n--\nSent by ${currentUser.name}, ${currentUser.role}\nKhaSu Interact Club`;
    };

    const handleDismissReport = async (reportId) => {
        await db.collection('reports').doc(reportId).update({ status: 'Dismissed' });
        notify('Report dismissed.');
    };

    const handleCheck = (e, userId, index) => {
        let next = [...selectedUsers];
        if (e.shiftKey && lastChecked !== null) {
            const start = Math.min(index, lastChecked);
            const end = Math.max(index, lastChecked);
            targetProfiles.slice(start, end + 1).map((p) => p.userId).filter((uid) => uid !== currentUser.userId)
                .forEach((id) => { if (!next.includes(id)) next.push(id); });
        } else {
            if (next.includes(userId)) next = next.filter((id) => id !== userId);
            else next.push(userId);
        }
        setSelectedUsers(next);
        setLastChecked(index);
    };

    const toggleAll = (e) => {
        if (e.target.checked) setSelectedUsers(targetProfiles.map((p) => p.userId).filter((uid) => uid !== currentUser.userId));
        else setSelectedUsers([]);
    };

    const handleBulkBan = async () => {
        if (!window.confirm(`Revoke access for ${selectedUsers.length} selected users?`)) return;
        for (const uid of selectedUsers) {
            if (uid === currentUser.userId) continue;
            const target = profiles.find((p) => p.userId === uid || p.id === uid);
            await db.collection('profiles').doc(target?.id || uid).update({ status: 'Removed' });
            const recsToUpdate = (eventRecruitments || []).filter((r) => r.applicants && r.applicants.includes(uid));
            for (const r of recsToUpdate) {
                await db.collection('eventRecruitments').doc(r.id).update({ applicants: r.applicants.filter((id) => id !== uid) });
            }
        }
        setSelectedUsers([]);
        notify('Access revoked for selected members.');
    };

    const handleBulkPurge = async () => {
        if (!isPresident) return;
        const filtered = selectedUsers.filter((uid) => uid !== currentUser.userId);
        if (!window.confirm(`PERMANENTLY PURGE ${filtered.length} member(s) with NO TRACE?`)) return;
        for (const uid of filtered) {
            const target = profiles.find((p) => p.userId === uid || p.id === uid);
            if (target) await onDeleteMember(target, true);
        }
        setSelectedUsers([]);
        notify('Selected members purged.');
    };

    const handleBulkSectorChange = async () => {
        if (!bulkSector || selectedUsers.length === 0) return;
        await Promise.all(selectedUsers.map((uid) => {
            const target = profiles.find((p) => p.userId === uid || p.id === uid);
            return db.collection('profiles').doc(target?.id || uid).update({ sector: bulkSector });
        }));
        setSelectedUsers([]); setBulkSector('');
        notify('Sectors updated.');
    };

    const handleBulkHoursAdjust = async () => {
        if (!bulkHours || selectedUsers.length === 0) return;
        await Promise.all(selectedUsers.map((uid) => {
            const p = profiles.find((x) => x.userId === uid || x.id === uid);
            return db.collection('hours').add({
                userId: uid, userName: p ? p.name : 'Member', amount: Number(bulkHours),
                description: `Admin Adjustment by ${currentUser.name}`, status: 'Approved', timestamp: Date.now()
            });
        }));
        setSelectedUsers([]); setBulkHours('');
        notify('Hours adjusted.');
    };

    const handleMarkAllPresent = async () => {
        if (!selectedMeeting || attMembersList.length === 0) return;
        const updates = {
            updatedBy: currentUser.userId,
            updatedByName: currentUser.name
        };
        const now = Date.now();
        let count = 0;
        for (const m of attMembersList) {
            const uid = m.userId || m.id;
            const cur = (selectedMeeting.records || {})[uid]?.status;
            if (cur === 'Excused') continue;
            updates[`records.${uid}`] = { status: 'Present', updatedAt: now, by: currentUser.name };
            count++;
        }
        if (count === 0) return;
        await db.collection('meetings').doc(selectedMeeting.id).update(updates);
        notify(lang === 'mn' ? `${count} гишүүнийг Ирсэн гэж тэмдэглэлээ.` : `Marked ${count} member(s) Present.`);
    };

    const handleChangeMemberRole = async (member, newRole) => {
        if (!isPresident) return;
        const uid = member.userId || member.id;
        let nextSector = member.sector || SECTORS[0];
        if (newRole === ROLES.PRESIDENT) nextSector = 'Global';
        else if (newRole === ROLES.HEAD_FINANCE) nextSector = 'Finance & Marketing';
        else if (newRole === ROLES.HEAD_EVENTS) nextSector = 'Events & Operations';
        else if (newRole === ROLES.HEAD_COMMUNITY) nextSector = 'Community & Partnership';
        else if (newRole === ROLES.HEAD_MEDIA) nextSector = 'Creative & Media';
        else if (nextSector === 'Global') nextSector = SECTORS[0];
        await db.collection('profiles').doc(member.id || uid).update({ role: newRole, sector: nextSector });
        notify(lang === 'mn' ? `${member.name}-ийн албан тушаал шинэчлэгдлээ.` : `Updated ${member.name}'s role to ${newRole}.`);
    };

    const attMembersList = useMemo(() => (
        activeNonPres.filter((m) => attSectorFilter === 'All' || m.sector === attSectorFilter)
    ), [activeNonPres, attSectorFilter]);

    const attSectorOptions = [
        { value: 'All', label: t('all') },
        ...SECTORS.filter((s) => s !== 'Global').map((s) => ({ value: s, label: tSector(s) }))
    ];

    return (
        <div className="space-y-7 anim-fade-up">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div>
                    <div className="font-display text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--orange)' }}>{t('officerCommand')}</div>
                    <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mt-0.5">{t('navAdmin')}</h1>
                </div>
                <LiquidTabs options={adminTabOptions} value={subTab} onChange={setSubTab} variant="navy" />
            </div>

            <div key={subTab} className="tab-stage">
            {subTab === 'attendance' && (
                <div className="space-y-6">
                    {/* RED ZONE COMMAND PANEL */}
                    <section
                        className={`v3-card p-6 border-2 space-y-4 ${redZoneMembers.length > 0 ? 'red-zone-pulse' : ''}`}
                        style={{ borderColor: redZoneMembers.length > 0 ? 'var(--crimson)' : 'var(--line)' }}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="font-display font-extrabold text-lg sm:text-xl flex items-center gap-2" style={{ color: 'var(--crimson)' }}>
                                <AlertTriangle size={22} /> {t('redZonePanel')} ({redZoneMembers.length})
                            </h2>
                            {redZoneMembers.length > 0 && (
                                <span className="v3-pill bg-[#DC2626] text-white font-display uppercase text-[10px]">
                                    3+ Absences
                                </span>
                            )}
                        </div>

                        {redZoneMembers.length === 0 ? (
                            <div className="v3-card-soft p-5 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                                {t('redZoneEmpty')}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {redZoneMembers.map((m) => {
                                    const uid = m.userId || m.id;
                                    const st = attendanceStats[uid] || { absent: 0, absentMeetings: [] };
                                    return (
                                        <div
                                            key={uid}
                                            className="p-4 rounded-2xl border-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                                            style={{ background: 'var(--crimson-soft)', borderColor: 'var(--crimson)' }}
                                        >
                                            <div className="space-y-1.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <button onClick={() => onOpenMemberProfile(m)} className="font-display font-extrabold text-base hover:underline">
                                                        {m.name}
                                                    </button>
                                                    <span className="v3-pill bg-[#DC2626] text-white">{st.absent} {t('absent')}</span>
                                                    <span className="text-xs font-bold" style={{ color: 'var(--muted)' }}>
                                                        {tSector(m.sector)} · {m.schoolClass}
                                                    </span>
                                                </div>
                                                <div className="flex flex-wrap gap-1.5">
                                                    {st.absentMeetings.map((am) => (
                                                        <span key={am.id} className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full" style={{ background: 'var(--surface-solid)' }}>
                                                            <span>{am.title} ({formatReadableDate(am.date, lang)})</span>
                                                            {isPresident && (
                                                                <button
                                                                    onClick={() => handleExcuseOneAbsence(uid, am.id)}
                                                                    className="text-[10px] font-extrabold underline cursor-pointer"
                                                                    style={{ color: 'var(--good)' }}
                                                                >
                                                                    {t('excuseOne')}
                                                                </button>
                                                            )}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>

                                            {isPresident && (
                                                <div className="flex flex-wrap gap-2 shrink-0">
                                                    <button onClick={() => handleExcuseAllRedZone(m)} className="v3-btn v3-btn-good text-xs py-2 px-3.5">
                                                        <CheckCircle size={14} /> {t('excuseFromRedZone')}
                                                    </button>
                                                    <button onClick={() => handleRevokeSingle(m)} className="v3-btn text-xs py-2 px-3.5" style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}>
                                                        {t('revokeAccess')}
                                                    </button>
                                                    <button onClick={() => onDeleteMember(m)} className="v3-btn v3-btn-crimson text-xs py-2 px-3.5">
                                                        <Trash2 size={14} /> {t('purgeNoTrace')}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    {/* EXCUSE PERMISSION REQUESTS QUEUE */}
                    <section className="v3-card p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="font-display font-extrabold text-lg sm:text-xl flex items-center gap-2">
                                <FileText size={20} style={{ color: 'var(--orange)' }} /> {t('excuseQueue')} ({pendingExcuses.length})
                            </h2>
                        </div>
                        {pendingExcuses.length === 0 ? (
                            <div className="v3-card-soft p-5 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                                {t('noPendingExcuses')}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {pendingExcuses.map((ex) => (
                                    <div key={ex.id} className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <div className="font-extrabold text-sm">{ex.userName}</div>
                                                <div className="text-xs font-bold" style={{ color: 'var(--brand)' }}>
                                                    {ex.meetingTitle} · <span className="font-mono">{formatReadableDate(ex.meetingDate, lang)}</span>
                                                </div>
                                            </div>
                                            <span className="v3-pill" style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}>{t('pending')}</span>
                                        </div>
                                        <p className="text-xs font-medium p-3 rounded-xl v3-card-soft leading-relaxed">{ex.reason}</p>
                                        {isPresident && (
                                            <div className="flex gap-2">
                                                <button onClick={() => handleAcceptExcuse(ex)} className="v3-btn v3-btn-good flex-1 text-xs py-2">
                                                    <CheckCircle size={14} /> {t('acceptExcuse')}
                                                </button>
                                                <button onClick={() => handleDeclineExcuse(ex)} className="v3-btn v3-btn-bad flex-1 text-xs py-2">
                                                    <XCircle size={14} /> {t('declineExcuse')}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* CREATE MEETING + MEETING SELECTOR + EDITABLE ATTENDANCE SHEET */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-4 space-y-5">
                            <section className="v3-card p-5 space-y-3.5">
                                <h3 className="font-display font-extrabold text-base">{t('createMeeting')}</h3>
                                <form onSubmit={handleCreateMeeting} className="space-y-3">
                                    <input required type="text" value={meetingTitle} onChange={(e) => setMeetingTitle(e.target.value)} placeholder={t('meetingTitlePh')} className="v3-input text-xs" />
                                    <input required type="date" value={meetingDate} onChange={(e) => setMeetingDate(e.target.value)} className="v3-input font-mono text-xs" />
                                    <select value={meetingScope} onChange={(e) => setMeetingScope(e.target.value)} className="v3-input text-xs cursor-pointer">
                                        <option value="Global">{t('scopeAll')}</option>
                                        {SECTORS.filter((s) => s !== 'Global').map((s) => <option key={s} value={s}>{tSector(s)}</option>)}
                                    </select>
                                    <button type="submit" className="v3-btn v3-btn-orange w-full text-xs py-2.5">
                                        <Plus size={15} /> {t('createMeetingBtn')}
                                    </button>
                                </form>
                            </section>

                            <section className="v3-card p-5 space-y-3">
                                <h3 className="font-display font-extrabold text-sm">{t('meetingsList')}</h3>
                                <div className="space-y-2 max-h-80 overflow-y-auto v3-scroll">
                                    {meetings.map((m) => {
                                        const isSel = selectedMeeting && selectedMeeting.id === m.id;
                                        if (editingMeetingId === m.id) {
                                            return (
                                                <div key={m.id} className="p-3 rounded-2xl v3-card-soft space-y-2 border-2" style={{ borderColor: 'var(--orange)' }}>
                                                    <input value={editMeetingForm.title} onChange={(e) => setEditMeetingForm({ ...editMeetingForm, title: e.target.value })} className="v3-input py-1.5 text-xs" />
                                                    <input type="date" value={editMeetingForm.date} onChange={(e) => setEditMeetingForm({ ...editMeetingForm, date: e.target.value })} className="v3-input py-1.5 font-mono text-xs" />
                                                    <select value={editMeetingForm.sector} onChange={(e) => setEditMeetingForm({ ...editMeetingForm, sector: e.target.value })} className="v3-input py-1.5 text-xs cursor-pointer">
                                                        {SECTORS.map((s) => <option key={s} value={s}>{s === 'Global' ? t('scopeAll') : tSector(s)}</option>)}
                                                    </select>
                                                    <div className="flex gap-1.5">
                                                        <button onClick={() => handleSaveMeetingEdit(m.id)} className="v3-btn v3-btn-good flex-1 py-1.5 text-[11px]">Save</button>
                                                        <button onClick={() => setEditingMeetingId(null)} className="v3-btn flex-1 py-1.5 text-[11px]">Cancel</button>
                                                    </div>
                                                </div>
                                            );
                                        }
                                        return (
                                            <div
                                                key={m.id}
                                                onClick={() => setSelectedMeetingId(m.id)}
                                                className="p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-2"
                                                style={{
                                                    background: isSel ? 'var(--navy)' : 'var(--surface-solid)',
                                                    color: isSel ? '#FFFFFF' : 'var(--ink)',
                                                    borderColor: isSel ? 'var(--orange)' : 'var(--line)'
                                                }}
                                            >
                                                <div className="min-w-0">
                                                    <div className="font-extrabold text-xs truncate">{m.title}</div>
                                                    <div className="font-mono text-[10px] opacity-75 mt-0.5">{formatReadableDate(m.date, lang)}</div>
                                                </div>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); setEditingMeetingId(m.id); setEditMeetingForm({ title: m.title, date: m.date, sector: m.sector || 'Global' }); }}
                                                        className="p-1.5 rounded-full hover:bg-white/15"
                                                        title="Edit meeting"
                                                    >
                                                        <Edit3 size={13} />
                                                    </button>
                                                    {(isPresident || m.createdBy === currentUser.userId) && (
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); handleDeleteMeeting(m.id); }}
                                                            className="p-1.5 rounded-full hover:bg-white/15 text-[#F87171]"
                                                            title="Delete meeting"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {meetings.length === 0 && <div className="v3-card-soft p-5 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>{t('noMeetings')}</div>}
                                </div>
                            </section>
                        </div>

                        <section className="lg:col-span-8 v3-card p-6 space-y-4">
                            {selectedMeeting ? (
                                <>
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--line)' }}>
                                        <div>
                                            <div className="font-display text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--orange)' }}>
                                                {t('attendanceSheet')}
                                            </div>
                                            <h3 className="font-display font-extrabold text-xl mt-0.5">{selectedMeeting.title}</h3>
                                            <div className="font-mono text-xs" style={{ color: 'var(--muted)' }}>
                                                {formatReadableDate(selectedMeeting.date, lang)} · {selectedMeeting.updatedByName ? `Updated by ${selectedMeeting.updatedByName}` : ''}
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={handleMarkAllPresent}
                                                className="v3-btn v3-btn-good text-[11px] py-1.5 px-3.5 shrink-0"
                                            >
                                                <CheckCircle size={13} /> {lang === 'mn' ? 'Бүгдийг ирсэн болгох' : 'Mark All Present'}
                                            </button>
                                            <LiquidTabs options={attSectorOptions} value={attSectorFilter} onChange={setAttSectorFilter} size="sm" variant="orange" />
                                        </div>
                                    </div>

                                    <div className="space-y-2.5 max-h-[560px] overflow-y-auto v3-scroll pr-1">
                                        {attMembersList.map((m) => {
                                            const uid = m.userId || m.id;
                                            const currentRec = (selectedMeeting.records || {})[uid];
                                            const curStatus = currentRec?.status || '';
                                            const totalAbs = attendanceStats[uid]?.absent || 0;
                                            return (
                                                <div
                                                    key={uid}
                                                    className="p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                                    style={{
                                                        background: totalAbs >= 3 ? 'var(--crimson-soft)' : 'var(--surface-solid)',
                                                        borderColor: totalAbs >= 3 ? 'var(--crimson)' : 'var(--line)'
                                                    }}
                                                >
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <button onClick={() => onOpenMemberProfile(m)} className="font-extrabold text-sm hover:underline">
                                                                {m.name}
                                                            </button>
                                                            <span className="text-[11px] font-mono" style={{ color: 'var(--faint)' }}>{m.schoolClass}</span>
                                                            {totalAbs >= 3 ? (
                                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#DC2626] text-white">
                                                                    RED ZONE ({totalAbs})
                                                                </span>
                                                            ) : (
                                                                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full v3-card-soft" style={{ color: totalAbs === 2 ? 'var(--orange)' : 'var(--faint)' }}>
                                                                    {totalAbs}/3 {t('absent')}
                                                                </span>
                                                            )}
                                                        </div>
                                                        {currentRec?.note && (
                                                            <div className="text-[11px] font-medium mt-0.5 truncate" style={{ color: 'var(--muted)' }}>
                                                                {currentRec.note}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                                                        {[
                                                            { st: 'Present', label: t('present'), activeBg: '#15803D' },
                                                            { st: 'Absent', label: t('absent'), activeBg: '#DC2626' },
                                                            { st: 'Excused', label: t('excused'), activeBg: '#F97316' }
                                                        ].map((btn) => {
                                                            const active = curStatus === btn.st;
                                                            return (
                                                                <button
                                                                    key={btn.st}
                                                                    onClick={() => handleMarkAttendance(selectedMeeting.id, uid, active ? '' : btn.st)}
                                                                    className="px-3 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer"
                                                                    style={{
                                                                        background: active ? btn.activeBg : 'var(--surface2)',
                                                                        color: active ? '#FFFFFF' : 'var(--muted)'
                                                                    }}
                                                                >
                                                                    {btn.label}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {attMembersList.length === 0 && (
                                            <div className="v3-card-soft p-8 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                                                No active non-President members in this filter.
                                            </div>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <div className="v3-card-soft p-10 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                                    {t('noMeetings')}
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            )}

            {subTab === 'roster' && (
                <section className="v3-card p-6 sm:p-7 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display font-extrabold text-xl">{t('tabRoster')}</h2>
                        <span className="font-mono text-xs font-bold" style={{ color: 'var(--muted)' }}>
                            {selectedUsers.length} Selected · {targetProfiles.length} Total
                        </span>
                    </div>

                    {isPresident && (
                        <div className="v3-card-soft p-4 flex flex-wrap gap-4 items-end">
                            <div>
                                <label className="block text-[10px] font-display font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Mass Sector Shift</label>
                                <div className="flex gap-2">
                                    <select value={bulkSector} onChange={(e) => setBulkSector(e.target.value)} className="v3-input py-2 text-xs w-48">
                                        <option value="">Select Sector...</option>
                                        {SECTORS.map((s) => <option key={s} value={s}>{tSector(s)}</option>)}
                                    </select>
                                    <button onClick={handleBulkSectorChange} disabled={selectedUsers.length === 0} className="v3-btn v3-btn-pri text-xs py-2 px-4">Apply</button>
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-display font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--muted)' }}>Adjust Hours (+/-)</label>
                                <div className="flex gap-2">
                                    <input type="number" step="0.5" value={bulkHours} onChange={(e) => setBulkHours(e.target.value)} placeholder="2.5" className="v3-input py-2 text-xs font-mono w-24" />
                                    <button onClick={handleBulkHoursAdjust} disabled={selectedUsers.length === 0} className="v3-btn v3-btn-orange text-xs py-2 px-4">Log</button>
                                </div>
                            </div>
                            <div className="ml-auto flex flex-wrap gap-2">
                                <button onClick={handleBulkBan} disabled={selectedUsers.length === 0} className="v3-btn text-xs py-2 px-4" style={{ background: 'var(--warn-soft)', color: 'var(--warn)' }}>
                                    {t('revokeAccess')} ({selectedUsers.length})
                                </button>
                                <button onClick={handleBulkPurge} disabled={selectedUsers.length === 0} className="v3-btn v3-btn-crimson text-xs py-2 px-4">
                                    <Trash2 size={14} /> {t('purgeNoTrace')}
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="overflow-x-auto v3-scroll rounded-2xl border" style={{ borderColor: 'var(--line)' }}>
                        <table className="w-full text-left border-collapse min-w-[780px]">
                            <thead>
                                <tr className="border-b font-display text-[10px] uppercase tracking-wider" style={{ borderColor: 'var(--line)', background: 'var(--surface2)', color: 'var(--faint)' }}>
                                    {isPresident && <th className="p-3.5 w-10 text-center"><input type="checkbox" onChange={toggleAll} className="accent-[#F97316] w-4 h-4 cursor-pointer" /></th>}
                                    <th className="p-3.5">Name</th>
                                    <th className="p-3.5">Role</th>
                                    <th className="p-3.5">Sector</th>
                                    <th className="p-3.5">Phone &amp; Class</th>
                                    <th className="p-3.5">Hours</th>
                                    <th className="p-3.5">Absences</th>
                                    <th className="p-3.5">Contact</th>
                                    {isPresident && <th className="p-3.5 text-center">Action</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {targetProfiles.map((p, index) => {
                                    const uid = p.userId || p.id;
                                    const isSelected = selectedUsers.includes(uid);
                                    const isSelf = (uid === currentUser.userId || p.id === currentUser.userId);
                                    const abs = attendanceStats[uid]?.absent || 0;
                                    const hrs = hours.filter((h) => h.userId === uid && h.status === 'Approved').reduce((a, b) => a + Number(b.amount || 0), 0);
                                    return (
                                        <tr key={uid} className="border-b text-xs" style={{ borderColor: 'var(--line)', background: isSelected ? 'var(--orange-soft)' : 'transparent' }}>
                                            {isPresident && (
                                                <td className="p-3.5 text-center">
                                                    {!isSelf && <input type="checkbox" checked={isSelected} onChange={(e) => handleCheck(e, uid, index)} className="accent-[#F97316] w-4 h-4 cursor-pointer" />}
                                                </td>
                                            )}
                                            <td className="p-3.5 font-extrabold">
                                                <button onClick={() => onOpenMemberProfile(p)} className="hover:underline text-left">
                                                    {p.name} {p.nickname && <span className="font-mono font-normal" style={{ color: 'var(--faint)' }}>({p.nickname})</span>}
                                                </button>
                                            </td>
                                            <td className="p-3.5 font-bold" style={{ color: 'var(--orange)' }}>
                                                {isPresident && !isSelf ? (
                                                    <select
                                                        value={p.role}
                                                        onChange={(e) => handleChangeMemberRole(p, e.target.value)}
                                                        className="v3-input py-1 px-2 text-[11px] font-bold cursor-pointer max-w-[180px]"
                                                        aria-label={`Change role for ${p.name}`}
                                                    >
                                                        {Object.values(ROLES).map((r) => (
                                                            <option key={r} value={r}>{tRole(r)}</option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    tRole(p.role)
                                                )}
                                            </td>
                                            <td className="p-3.5 font-semibold">{tSector(p.sector)}</td>
                                            <td className="p-3.5 font-mono">
                                                <div>📞 {p.phone || 'N/A'}</div>
                                                <div style={{ color: 'var(--faint)' }}>🏫 {p.schoolClass || 'N/A'}</div>
                                            </td>
                                            <td className="p-3.5 font-mono font-bold" style={{ color: 'var(--orange)' }}>{hrs}h</td>
                                            <td className="p-3.5">
                                                {p.role !== ROLES.PRESIDENT && abs >= 3 ? (
                                                    <span className="v3-pill bg-[#DC2626] text-white">RED ZONE ({abs})</span>
                                                ) : (
                                                    <span className="font-mono font-bold" style={{ color: 'var(--muted)' }}>{abs}/3</span>
                                                )}
                                            </td>
                                            <td className="p-3.5">
                                                <button onClick={() => handleSendEmail(p.email, 'KhaSu Interact Update', '')} className="font-mono hover:underline" style={{ color: 'var(--brand)' }}>{p.email}</button>
                                            </td>
                                            {isPresident && (
                                                <td className="p-3.5 text-center">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button onClick={() => onOpenMemberProfile(p)} className="p-2 rounded-full" style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }} title="Edit profile & hours"><Edit3 size={14} /></button>
                                                        {p.role !== ROLES.PRESIDENT && (
                                                            <button onClick={() => onDeleteMember(p)} className="p-2 rounded-full" style={{ background: 'var(--bad-soft)', color: 'var(--bad)' }}><Trash2 size={14} /></button>
                                                        )}
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            {subTab === 'reports' && isPresident && (
                <section className="v3-card p-6 sm:p-7 space-y-5">
                    <h2 className="font-display font-extrabold text-xl" style={{ color: 'var(--crimson)' }}>
                        {t('tabReports')} ({openReports.length})
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {openReports.map((r) => (
                            <div key={r.id} className="rounded-2xl p-5 border-2 space-y-3" style={{ background: 'var(--surface-solid)', borderColor: 'var(--crimson)' }}>
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--faint)' }}>Filed by: {r.reporterName}</div>
                                        <div className="font-extrabold text-sm mt-0.5">Target: <span style={{ color: 'var(--crimson)' }}>{r.reportedUserName}</span></div>
                                    </div>
                                    <button onClick={() => handleDismissReport(r.id)} className="v3-btn text-xs py-1.5 px-3">Dismiss</button>
                                </div>
                                <p className="text-xs font-mono p-3.5 rounded-xl v3-card-soft">{r.reason}</p>
                            </div>
                        ))}
                        {openReports.length === 0 && <div className="md:col-span-2 v3-card-soft p-8 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>No open reports.</div>}
                    </div>
                </section>
            )}

            {subTab === 'feedbacks' && isPresident && (
                <section className="v3-card p-6 sm:p-7 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display font-extrabold text-xl flex items-center gap-2" style={{ color: 'var(--brand)' }}>
                            <MessageSquare size={20} /> {t('devFeedback')} ({feedbacks.length})
                        </h2>
                        <span className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                            {lang === 'mn' ? 'Support хуудаснаас ирсэн бүх санал хүсэлт' : 'All messages sent from the Support page'}
                        </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {feedbacks.map((fb) => (
                            <div key={fb.id} className="rounded-2xl p-5 border space-y-3" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line-2)' }}>
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <div className="font-extrabold text-sm truncate">{fb.authorName || 'Member'}</div>
                                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                                            {fb.email && (
                                                <a href={`mailto:${fb.email}`} className="underline hover:opacity-80 truncate" style={{ color: 'var(--brand)' }}>
                                                    {fb.email}
                                                </a>
                                            )}
                                            {fb.timestamp && <span>· {formatReadableDate(fb.timestamp)}</span>}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleResolveFeedback(fb.id)}
                                        className="v3-btn text-xs py-1.5 px-3 shrink-0"
                                        style={{ background: 'var(--good-soft)', color: 'var(--good)' }}
                                    >
                                        <CheckCircle size={13} /> {lang === 'mn' ? 'Шийдсэн' : 'Resolve'}
                                    </button>
                                </div>
                                <p className="text-xs sm:text-sm font-medium p-3.5 rounded-xl v3-card-soft whitespace-pre-wrap leading-relaxed">{fb.text}</p>
                            </div>
                        ))}
                        {feedbacks.length === 0 && (
                            <div className="md:col-span-2 v3-card-soft p-8 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                                {lang === 'mn' ? 'Одоогоор системийн санал хүсэлт алга.' : 'No developer feedback yet.'}
                            </div>
                        )}
                    </div>
                </section>
            )}
            </div>
        </div>
    );
}

// ==========================================
// 16. TREASURY LEDGER PANEL & MODAL
// ==========================================
export function TreasuryLedgerPanel({ profile, balance, treasuryRecords, notify, t }) {
    const [amount, setAmount] = useState('');
    const [desc, setDesc] = useState('');
    const [type, setType] = useState('credit');

    const handleTransaction = async (e) => {
        e.preventDefault();
        if (!amount || !desc.trim()) return;
        const finalAmount = type === 'credit' ? Math.abs(Number(amount)) : -Math.abs(Number(amount));
        await db.collection('treasury').add({
            amount: finalAmount, description: desc.trim(), authorId: profile.userId, authorName: profile.name, timestamp: Date.now()
        });
        setAmount(''); setDesc('');
        notify('Treasury entry recorded.');
    };

    return (
        <section className="v3-card p-6 sm:p-7 space-y-6">
            <div className="rounded-[24px] p-6 text-center" style={{ background: 'var(--navy)', color: '#FFFFFF' }}>
                <div className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#C9D4F5]">{t('totalReserve')}</div>
                <div className="font-display font-black text-4xl sm:text-5xl text-[#FF8A2B] mt-2 font-mono">₮{balance.toLocaleString()}</div>
            </div>
            <form onSubmit={handleTransaction} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <select value={type} onChange={(e) => setType(e.target.value)} className="v3-input sm:col-span-3 cursor-pointer">
                    <option value="credit">Credit (+)</option>
                    <option value="debit">Debit (-)</option>
                </select>
                <input required type="number" step="100" min="100" placeholder="Amount (₮)" value={amount} onChange={(e) => setAmount(e.target.value)} className="v3-input font-mono sm:col-span-3" />
                <input required type="text" placeholder="Description" value={desc} onChange={(e) => setDesc(e.target.value)} className="v3-input sm:col-span-4" />
                <button type="submit" className="v3-btn v3-btn-orange sm:col-span-2">Log</button>
            </form>
            <div className="space-y-2 max-h-72 overflow-y-auto v3-scroll pr-1">
                {treasuryRecords.map((tr) => (
                    <div key={tr.id} className="flex items-center justify-between gap-3 p-4 rounded-2xl border" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                        <div>
                            <div className="font-extrabold text-sm">{tr.description}</div>
                            <div className="font-mono text-[11px]" style={{ color: 'var(--faint)' }}>By {tr.authorName}</div>
                        </div>
                        <span className="font-mono font-extrabold text-base shrink-0" style={{ color: Number(tr.amount) < 0 ? 'var(--bad)' : 'var(--good)' }}>
                            {Number(tr.amount) > 0 ? '+' : ''}₮{Number(tr.amount).toLocaleString()}
                        </span>
                    </div>
                ))}
                {treasuryRecords.length === 0 && <div className="v3-card-soft p-6 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>No transactions yet.</div>}
            </div>
        </section>
    );
}

export function TreasuryModal({ onClose, profile, balance, treasuryRecords, notify, t }) {
    return (
        <div className="fixed inset-0 bg-[#050917]/70 backdrop-blur-sm flex items-end sm:items-center justify-center z-[100] p-0 sm:p-4" onClick={onClose}>
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto v3-scroll rounded-t-[28px] sm:rounded-[28px] relative anim-fade-up" onClick={(e) => e.stopPropagation()}>
                <button onClick={onClose} className="absolute top-5 right-5 z-10 p-2 rounded-full bg-white/15 text-white hover:bg-white/25"><XCircle size={22} /></button>
                <TreasuryLedgerPanel profile={profile} balance={balance} treasuryRecords={treasuryRecords} notify={notify} t={t} />
            </div>
        </div>
    );
}
