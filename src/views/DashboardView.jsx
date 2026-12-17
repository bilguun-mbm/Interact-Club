import React, { useState, useMemo } from 'react';
import {
    Calendar, Clock, CheckCircle, XCircle, ChevronLeft, ChevronRight,
    Plus, Trash2, Camera, Bell, Send, AlertTriangle, Maximize2,
    FileText, MessageSquare, Award, Edit3
} from 'lucide-react';
import { db } from '../firebase.js';
import { ROLES, TIERS, SECTOR_META, getTierIndex, isRevoked, parseDateParts, dateSortValue, formatReadableDate } from '../constants.js';
import { useDraftState } from '../components/LiquidUI.jsx';

export function DashboardView({
    treasuryBalance, hours, profiles, profile, events, news, reminders,
    meetings, excuses, redZoneMembers, pendingExcusesCount, myAttendanceStat,
    isPresident, isHead, canModifyTreasury,
    onOpenTreasury, onOpenMemberProfile, onOpenImageModal, onSelectEvent, onGoAdmin,
    officerNotifications = [], totalNotifCount = 0, notifPerm, onEnableBrowserNotifs, onNavigateNotif,
    notify, lang, t, tSector, tTier
}) {
    const activeProfiles = useMemo(() => profiles.filter((p) => !isRevoked(p)), [profiles]);
    const activeUserIds = useMemo(() => activeProfiles.map((p) => p.userId), [activeProfiles]);

    const userApprovedHours = useMemo(() => (
        hours.filter((h) => h.userId === profile.userId && h.status === 'Approved')
            .reduce((acc, h) => acc + Number(h.amount || 0), 0)
    ), [hours, profile.userId]);

    const clubTotalHours = useMemo(() => (
        hours.filter((h) => h.status === 'Approved' && activeUserIds.includes(h.userId))
            .reduce((acc, h) => acc + Number(h.amount || 0), 0)
    ), [hours, activeUserIds]);

    const leaderboard = useMemo(() => {
        const allApproved = hours.filter((h) => h.status === 'Approved' && activeUserIds.includes(h.userId));
        const totals = allApproved.reduce((acc, h) => {
            acc[h.userId] = acc[h.userId] || { userId: h.userId, name: h.userName, total: 0 };
            acc[h.userId].total += Number(h.amount || 0);
            return acc;
        }, {});
        return Object.values(totals).sort((a, b) => b.total - a.total).slice(0, 5);
    }, [hours, activeUserIds]);

    const pendingHours = useMemo(() => hours.filter((h) => h.status === 'Pending'), [hours]);

    const [newsText, setNewsText, clearNewsText] = useDraftState('news_text', '');
    const [newsImage, setNewsImage, clearNewsImage] = useDraftState('news_image', null);
    const [commentInputs, setCommentInputs] = useDraftState('comment_inputs', {});

    // Inline editing states for announcements, comments, hours, excuses, reminders
    const [editingNewsId, setEditingNewsId] = useState(null);
    const [editNewsText, setEditNewsText] = useState('');
    const [editNewsImage, setEditNewsImage] = useState(null);
    const [editingComment, setEditingComment] = useState(null);
    const [editingHourId, setEditingHourId] = useState(null);
    const [editHourForm, setEditHourForm] = useState({ amount: '', description: '' });
    const [editingExcuseId, setEditingExcuseId] = useState(null);
    const [editExcuseForm, setEditExcuseForm] = useState({ meetingTitle: '', meetingDate: '', reason: '' });
    const [editingReminderId, setEditingReminderId] = useState(null);
    const [editReminderForm, setEditReminderForm] = useState({ text: '', date: '' });

    // Quick Service Actions on Home (Hours + Excuses + Private Reminders)
    const [hrAmount, setHrAmount, clearHrAmount] = useDraftState('hr_amount', '');
    const [hrDesc, setHrDesc, clearHrDesc] = useDraftState('hr_desc', '');
    const [remText, setRemText, clearRemText] = useDraftState('rem_text', '');
    const [remDate, setRemDate, clearRemDate] = useDraftState('rem_date', '');
    const [excMeetingId, setExcMeetingId, clearExcMeetingId] = useDraftState('exc_meeting', '');
    const [excCustomTitle, setExcCustomTitle, clearExcCustomTitle] = useDraftState('exc_title', '');
    const [excCustomDate, setExcCustomDate, clearExcCustomDate] = useDraftState('exc_date', '');
    const [excReason, setExcReason, clearExcReason] = useDraftState('exc_reason', '');

    const myHours = useMemo(() => hours.filter((h) => h.userId === profile.userId), [hours, profile.userId]);
    const myExcuses = useMemo(() => (excuses || []).filter((e) => e.userId === profile.userId), [excuses, profile.userId]);
    const sortedReminders = useMemo(() => [...reminders].sort((a, b) => dateSortValue(a.date) - dateSortValue(b.date)), [reminders]);

    const handleLogHours = async (e) => {
        e.preventDefault();
        if (!hrAmount || !hrDesc.trim()) return;
        await db.collection('hours').add({
            userId: profile.userId, userName: profile.name, amount: Number(hrAmount),
            description: hrDesc.trim(), status: 'Pending', timestamp: Date.now()
        });
        clearHrAmount(); clearHrDesc();
        notify(lang === 'mn' ? 'Цаг илгээгдлээ!' : 'Hours submitted for approval!');
    };

    const handleSaveHourEdit = async (id) => {
        const amt = Number(editHourForm.amount);
        if (!amt || amt <= 0 || !editHourForm.description.trim()) return;
        await db.collection('hours').doc(id).update({
            amount: amt,
            description: editHourForm.description.trim()
        });
        setEditingHourId(null);
        notify(lang === 'mn' ? 'Цагийн бүртгэл шинэчлэгдлээ!' : 'Hour log updated!');
    };

    const handleDeleteHour = async (id) => {
        if (!window.confirm(lang === 'mn' ? 'Энэ цагийн хүсэлтийг устгах уу?' : 'Delete this pending hour request?')) return;
        await db.collection('hours').doc(id).delete();
        notify(lang === 'mn' ? 'Цагийн хүсэлт устгагдлаа.' : 'Hour request deleted.');
    };

    const handleAddReminder = async (e) => {
        e.preventDefault();
        if (!remText.trim() || !remDate) return;
        await db.collection('reminders').add({ userId: profile.userId, text: remText.trim(), date: remDate, timestamp: Date.now() });
        clearRemText(); clearRemDate();
        notify(lang === 'mn' ? 'Сануулга нэмэгдлээ!' : 'Private reminder added!');
    };

    const handleSaveReminderEdit = async (id) => {
        if (!editReminderForm.text.trim() || !editReminderForm.date) return;
        await db.collection('reminders').doc(id).update({
            text: editReminderForm.text.trim(),
            date: editReminderForm.date
        });
        setEditingReminderId(null);
        notify(lang === 'mn' ? 'Сануулга шинэчлэгдлээ!' : 'Reminder updated!');
    };

    const handleDeleteReminder = async (id) => {
        await db.collection('reminders').doc(id).delete();
        notify('Reminder removed.');
    };

    const handleSubmitExcuse = async (e) => {
        e.preventDefault();
        if (!excReason.trim()) return;
        let mId = excMeetingId;
        let mTitle = excCustomTitle.trim();
        let mDate = excCustomDate;
        if (excMeetingId && excMeetingId !== '__custom__') {
            const found = (meetings || []).find((m) => m.id === excMeetingId);
            if (found) { mTitle = found.title; mDate = found.date; }
        } else {
            mId = '';
            if (!mTitle || !mDate) {
                alert(lang === 'mn' ? 'Хурлын нэр болон огноог оруулна уу.' : 'Please provide the meeting name and date.');
                return;
            }
        }
        await db.collection('excuses').add({
            meetingId: mId,
            meetingTitle: mTitle,
            meetingDate: mDate,
            userId: profile.userId,
            userName: profile.name,
            userSector: profile.sector,
            reason: excReason.trim(),
            status: 'Pending',
            timestamp: Date.now()
        });
        clearExcMeetingId(); clearExcCustomTitle(); clearExcCustomDate(); clearExcReason();
        notify(lang === 'mn' ? 'Чөлөөний хүсэлт илгээгдлээ!' : 'Excuse permission sent to the Presidents!');
    };

    const handleSaveExcuseEdit = async (id) => {
        if (!editExcuseForm.meetingTitle.trim() || !editExcuseForm.meetingDate || !editExcuseForm.reason.trim()) return;
        await db.collection('excuses').doc(id).update({
            meetingTitle: editExcuseForm.meetingTitle.trim(),
            meetingDate: editExcuseForm.meetingDate,
            reason: editExcuseForm.reason.trim()
        });
        setEditingExcuseId(null);
        notify(lang === 'mn' ? 'Чөлөөний хүсэлт шинэчлэгдлээ!' : 'Excuse request updated!');
    };

    const handleDeleteExcuse = async (id) => {
        if (!window.confirm(lang === 'mn' ? 'Энэ чөлөөний хүсэлтийг устгах уу?' : 'Delete this pending excuse request?')) return;
        await db.collection('excuses').doc(id).delete();
        notify(lang === 'mn' ? 'Чөлөөний хүсэлт устгагдлаа.' : 'Excuse request deleted.');
    };

    const handleApproveHour = async (id) => {
        await db.collection('hours').doc(id).update({ status: 'Approved' });
        notify(lang === 'mn' ? 'Үйлчилгээний цаг батлагдлаа!' : 'Volunteer hours approved!');
    };

    const handleDeclineHour = async (id) => {
        await db.collection('hours').doc(id).update({ status: 'Rejected' });
        notify(lang === 'mn' ? 'Үйлчилгээний цаг татгалзлаа.' : 'Volunteer hours declined.');
    };

    const compressImageFile = (file, onDone) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 1200;
                let scale = 1;
                if (img.width > MAX_WIDTH) scale = MAX_WIDTH / img.width;
                canvas.width = img.width * scale;
                canvas.height = img.height * scale;
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                onDone(canvas.toDataURL('image/jpeg', 0.7));
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    };

    const handleImageUpload = (e) => compressImageFile(e.target.files[0], setNewsImage);

    const handlePostNews = async (e) => {
        e.preventDefault();
        if (!newsText.trim() && !newsImage) return;
        await db.collection('news').add({
            text: newsText.trim(),
            imageUrl: newsImage,
            authorId: profile.userId,
            authorName: profile.name,
            comments: [],
            timestamp: Date.now()
        });
        clearNewsText(); clearNewsImage();
        const el = document.getElementById('news-file');
        if (el) el.value = '';
        notify(lang === 'mn' ? 'Зарлал нийтлэгдлээ!' : 'Announcement posted!');
    };

    const handleSaveNewsEdit = async (newsId) => {
        if (!editNewsText.trim() && !editNewsImage) return;
        await db.collection('news').doc(newsId).update({
            text: editNewsText.trim(),
            imageUrl: editNewsImage || null,
            editedAt: Date.now()
        });
        setEditingNewsId(null);
        notify(lang === 'mn' ? 'Зарлал шинэчлэгдлээ!' : 'Announcement updated!');
    };

    const handleDeleteNews = async (newsId) => {
        if (!isPresident) return;
        if (window.confirm('Delete this announcement permanently?')) {
            await db.collection('news').doc(newsId).delete();
            notify('Announcement deleted.');
        }
    };

    const handleAddComment = async (newsId, e) => {
        e.preventDefault();
        const text = (commentInputs[newsId] || '').trim();
        if (!text) return;
        const targetNews = news.find((n) => n.id === newsId);
        const newComment = {
            id: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            authorId: profile.userId,
            authorName: profile.nickname ? `${profile.name} (${profile.nickname})` : profile.name,
            text,
            timestamp: Date.now()
        };
        await db.collection('news').doc(newsId).update({
            comments: [...(targetNews?.comments || []), newComment]
        });
        setCommentInputs((prev) => ({ ...prev, [newsId]: '' }));
    };

    const handleSaveCommentEdit = async (newsId, commentId) => {
        const nextText = (editingComment?.text || '').trim();
        if (!nextText) return;
        const targetNews = news.find((n) => n.id === newsId);
        if (!targetNews) return;
        const updated = (targetNews.comments || []).map((c) =>
            c.id === commentId ? { ...c, text: nextText, editedAt: Date.now() } : c
        );
        await db.collection('news').doc(newsId).update({ comments: updated });
        setEditingComment(null);
        notify(lang === 'mn' ? 'Сэтгэгдэл шинэчлэгдлээ!' : 'Comment updated!');
    };

    const handleDeleteComment = async (newsId, commentId) => {
        const targetNews = news.find((n) => n.id === newsId);
        if (!targetNews) return;
        await db.collection('news').doc(newsId).update({
            comments: (targetNews.comments || []).filter((c) => c.id !== commentId)
        });
    };

    const tierIdx = getTierIndex(userApprovedHours);
    const nextTier = TIERS[tierIdx + 1];
    const firstName = (profile.nickname || profile.name || 'Member').split(' ')[0];
    const myAbsences = myAttendanceStat?.absent || 0;

    return (
        <div className="space-y-7 anim-fade-up">
            <section
                className="relative overflow-hidden rounded-[30px] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end shadow-xl"
                style={{ background: 'linear-gradient(135deg, #0D1638 0%, #1B2863 60%, #2B2D83 100%)', color: '#FFFFFF' }}
            >
                <img
                    src="./logo.jpg"
                    alt=""
                    aria-hidden="true"
                    className="absolute -right-12 -top-12 w-64 h-64 rounded-full opacity-[0.07] pointer-events-none select-none"
                />

                <div className="lg:col-span-7 relative z-10">
                    <span className="font-display text-xs font-extrabold uppercase tracking-[0.16em] text-[#FF8A2B]">
                        {t('hello')}, {firstName}
                    </span>
                    <h1 className="font-display font-black text-2xl sm:text-4xl tracking-tight mt-1 text-white">
                        {isPresident ? t('clubPulse') : t('yourImpact')}
                    </h1>

                    {isPresident ? (
                        <div className="mt-5 rounded-[22px] p-4 sm:p-5 bg-white/10 backdrop-blur-sm border border-white/15 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 font-display font-extrabold text-sm text-white">
                                    <Bell size={16} className="text-[#FF8A2B]" />
                                    {lang === 'mn' ? 'Шууд мэдэгдэл ба хүсэлтүүд' : 'Live Notifications & Requests'}
                                    <span
                                        className="px-2 py-0.5 rounded-full text-[11px] font-extrabold"
                                        style={{
                                            background: totalNotifCount > 0 ? '#F97316' : 'rgba(16, 185, 129, 0.28)',
                                            color: '#FFFFFF'
                                        }}
                                    >
                                        {totalNotifCount}
                                    </span>
                                </div>
                                {notifPerm === 'default' && onEnableBrowserNotifs && (
                                    <button
                                        type="button"
                                        onClick={onEnableBrowserNotifs}
                                        className="text-[11px] font-extrabold px-3 py-1 rounded-full cursor-pointer transition-colors"
                                        style={{ background: 'rgba(249, 115, 22, 0.28)', color: '#FFD7B3' }}
                                    >
                                        {lang === 'mn' ? 'Хөтчийн мэдэгдэл асаах' : 'Enable Browser Alerts'}
                                    </button>
                                )}
                                {notifPerm === 'granted' && (
                                    <span className="text-[11px] font-bold text-[#86EFAC]">
                                        ● {lang === 'mn' ? 'Шууд мэдэгдэл асаалттай' : 'Live alerts active'}
                                    </span>
                                )}
                            </div>

                            {officerNotifications.length === 0 ? (
                                <div className="rounded-2xl p-3.5 bg-white/5 border border-white/10 flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#C9D4F5]">
                                    <CheckCircle size={17} className="text-[#4ADE80] shrink-0" />
                                    {lang === 'mn'
                                        ? 'Бүх хүсэлт шийдвэрлэгдсэн — одоогоор шинэ мэдэгдэл алга.'
                                        : 'All caught up — no pending member requests right now.'}
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto v3-scroll pr-0.5">
                                    {officerNotifications.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() => onNavigateNotif && onNavigateNotif(item)}
                                            className="text-left rounded-2xl p-3 bg-white/10 hover:bg-white/15 border border-white/15 transition-colors cursor-pointer flex items-center justify-between gap-2.5"
                                        >
                                            <div className="min-w-0">
                                                <div className="text-xs font-extrabold text-white truncate">{item.title}</div>
                                                <div className="text-[11px] font-medium text-[#C9D4F5] truncate mt-0.5">{item.sub}</div>
                                            </div>
                                            <span
                                                className="shrink-0 min-w-[26px] h-6 px-2 rounded-full text-[11px] font-extrabold flex items-center justify-center text-white"
                                                style={{
                                                    background: item.tone === 'crimson' ? '#EF4444' : item.tone === 'orange' ? '#F97316' : '#6366F1'
                                                }}
                                            >
                                                {item.count}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    ) : (
                        <>
                            <div className="flex items-end gap-3.5 mt-5">
                                <span className="font-display font-black text-6xl sm:text-8xl leading-[0.86] tracking-[-0.05em] text-white">
                                    {userApprovedHours}
                                </span>
                                <div className="pb-1.5">
                                    <div className="font-display font-extrabold text-base sm:text-lg text-[#FF8A2B]">
                                        {t('approvedHrs')}
                                    </div>
                                    <div className="text-xs font-semibold text-[#C9D4F5]">
                                        {nextTier ? `${Math.max(0, nextTier.min - userApprovedHours)} ${t('toNextTier')} ${tTier(tierIdx + 1)}` : t('maxTier')}
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-6">
                                {TIERS.map((tier, i) => {
                                    const isCurrent = i === tierIdx;
                                    const isDone = i < tierIdx;
                                    return (
                                        <div
                                            key={tier.nameEn}
                                            className="rounded-full px-3 py-2 text-[11px] font-bold truncate text-center"
                                            style={{
                                                background: isCurrent ? '#F97316' : isDone ? 'rgba(249, 115, 22, 0.28)' : 'rgba(255, 255, 255, 0.1)',
                                                color: '#FFFFFF'
                                            }}
                                        >
                                            {tTier(i).split(' ')[0]} · {tier.min}h
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>

                <div className="lg:col-span-5 grid grid-cols-2 gap-3 relative z-10">
                    <div
                        onClick={() => canModifyTreasury && onOpenTreasury()}
                        className={`rounded-[22px] p-4 bg-white/10 backdrop-blur-sm border border-white/15 ${canModifyTreasury ? 'cursor-pointer hover:bg-white/15 transition-colors' : ''}`}
                    >
                        <div className="text-[11px] font-display font-bold uppercase tracking-wider text-[#C9D4F5]">
                            {t('treasury')}
                        </div>
                        <div className="font-display font-extrabold text-xl sm:text-2xl text-[#FF8A2B] mt-1.5 truncate font-mono">
                            ₮{treasuryBalance.toLocaleString()}
                        </div>
                        {canModifyTreasury && (
                            <div className="text-[11px] font-semibold text-[#A9B8DF] mt-1">{t('clickManage')}</div>
                        )}
                    </div>

                    <div className="rounded-[22px] p-4 bg-white/10 backdrop-blur-sm border border-white/15">
                        <div className="text-[11px] font-display font-bold uppercase tracking-wider text-[#C9D4F5]">
                            {t('activeMembers')}
                        </div>
                        <div className="font-display font-extrabold text-3xl text-white mt-1">
                            {activeProfiles.length}
                        </div>
                        <div className="text-[11px] font-semibold text-[#A9B8DF] mt-0.5">
                            {events.length} {t('clubEvents')}
                        </div>
                    </div>
                </div>
            </section>

            {!isPresident && myAbsences >= 2 && (
                <section
                    className={`rounded-[24px] p-5 border-2 flex items-start gap-3 ${myAbsences >= 3 ? 'red-zone-pulse' : ''}`}
                    style={{
                        background: myAbsences >= 3 ? 'var(--crimson-soft)' : 'var(--orange-soft)',
                        borderColor: myAbsences >= 3 ? 'var(--crimson)' : 'var(--orange)',
                        color: myAbsences >= 3 ? 'var(--crimson)' : 'var(--orange-ink)'
                    }}
                >
                    <AlertTriangle size={22} className="shrink-0 mt-0.5" />
                    <div className="text-sm font-bold leading-relaxed">
                        {myAbsences >= 3 ? t('redZoneMemberBanner') : t('redZoneWarning2')}
                    </div>
                </section>
            )}

            {(isPresident || isHead) && (redZoneMembers.length > 0 || (isPresident && pendingExcusesCount > 0)) && (
                <section
                    className="v3-card p-5 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    style={{ borderColor: redZoneMembers.length > 0 ? 'var(--crimson)' : 'var(--orange)' }}
                >
                    <div className="space-y-1">
                        <div className="font-display font-extrabold text-sm flex items-center gap-2" style={{ color: redZoneMembers.length > 0 ? 'var(--crimson)' : 'var(--orange)' }}>
                            <AlertTriangle size={18} /> {t('redZoneAlert')}
                        </div>
                        {redZoneMembers.length > 0 && (
                            <p className="text-xs font-bold">
                                {redZoneMembers.length} {t('redZoneMembersIn')}
                            </p>
                        )}
                        {isPresident && pendingExcusesCount > 0 && (
                            <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                                {pendingExcusesCount} {t('pendingExcusesBanner')}
                            </p>
                        )}
                    </div>
                    <button onClick={onGoAdmin} className="v3-btn v3-btn-orange text-xs shrink-0">
                        {t('openAttendance')}
                    </button>
                </section>
            )}

            {(isPresident || isHead) && pendingHours.length > 0 && (
                <section id="pending-hours-panel" className="v3-card p-6 border-2" style={{ borderColor: 'var(--orange)' }}>
                    <div className="flex items-center justify-between gap-2 mb-4">
                        <h2 className="font-display font-extrabold text-base sm:text-lg flex items-center gap-2">
                            <Clock size={19} style={{ color: 'var(--orange)' }} />
                            {t('pendingHoursTitle')} ({pendingHours.length})
                        </h2>
                        <span className="v3-pill" style={{ background: 'var(--orange)', color: '#FFFFFF' }}>
                            {t('actionRequired')}
                        </span>
                    </div>
                    <div className="space-y-2.5 max-h-60 overflow-y-auto v3-scroll pr-1">
                        {pendingHours.map((h) => (
                            editingHourId === h.id ? (
                                <div key={h.id} className="p-4 rounded-2xl v3-card-soft border-2 space-y-2.5" style={{ borderColor: 'var(--orange)' }}>
                                    <div className="font-extrabold text-xs">{h.userName}</div>
                                    <div className="flex flex-col sm:flex-row gap-2">
                                        <input type="number" min="0.5" step="0.5" value={editHourForm.amount} onChange={(e) => setEditHourForm({ ...editHourForm, amount: e.target.value })} className="v3-input py-1.5 text-xs font-mono sm:w-24" placeholder="Hrs" />
                                        <input type="text" value={editHourForm.description} onChange={(e) => setEditHourForm({ ...editHourForm, description: e.target.value })} className="v3-input py-1.5 text-xs flex-1" placeholder="Description" />
                                    </div>
                                    <div className="flex gap-2">
                                        <button type="button" onClick={() => handleSaveHourEdit(h.id)} className="v3-btn v3-btn-good text-xs py-1.5 px-3">Save</button>
                                        <button type="button" onClick={() => setEditingHourId(null)} className="v3-btn text-xs py-1.5 px-3">Cancel</button>
                                    </div>
                                </div>
                            ) : (
                                <div key={h.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl v3-card-soft">
                                    <div>
                                        <div className="font-extrabold text-sm">
                                            {h.userName}{' '}
                                            <span className="font-mono text-xs px-2 py-0.5 rounded-full ml-1" style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}>
                                                +{h.amount} h
                                            </span>
                                        </div>
                                        <p className="text-xs font-medium mt-1" style={{ color: 'var(--muted)' }}>{h.description}</p>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => { setEditingHourId(h.id); setEditHourForm({ amount: h.amount, description: h.description }); }}
                                            className="v3-btn p-2 text-xs"
                                            title={lang === 'mn' ? 'Засах' : 'Edit'}
                                        >
                                            <Edit3 size={14} />
                                        </button>
                                        <button onClick={() => handleApproveHour(h.id)} className="v3-btn v3-btn-pri text-xs">
                                            <CheckCircle size={15} /> {t('approve')}
                                        </button>
                                        <button onClick={() => handleDeclineHour(h.id)} className="v3-btn v3-btn-crimson text-xs">
                                            <XCircle size={15} /> {lang === 'mn' ? 'Татгалзах' : 'Decline'}
                                        </button>
                                    </div>
                                </div>
                            )
                        ))}
                    </div>
                </section>
            )}

            {/* QUICK SERVICE HUB ON HOME (Non-Presidents: Log Hours + My Attendance & Excuse) */}
            {!isPresident && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                    {/* Quick Log Volunteer Hours */}
                    <section className="v3-card p-5 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="font-display font-extrabold text-lg flex items-center gap-2">
                                <Clock size={18} style={{ color: 'var(--orange)' }} /> {t('logHours')}
                            </h2>
                            <span className="v3-pill v3-card-soft font-mono text-[11px]">
                                {myHours.length} logs
                            </span>
                        </div>
                        <form onSubmit={handleLogHours} className="flex flex-col sm:flex-row gap-2.5">
                            <input type="number" required min="0.5" step="0.5" placeholder="Hrs" value={hrAmount} onChange={(e) => setHrAmount(e.target.value)} className="v3-input font-mono sm:w-24" />
                            <input type="text" required placeholder={lang === 'mn' ? 'Үйл ажиллагааны тайлбар...' : 'Activity description...'} value={hrDesc} onChange={(e) => setHrDesc(e.target.value)} className="v3-input flex-1" />
                            <button type="submit" className="v3-btn v3-btn-orange px-5 shrink-0 text-xs">{t('submitHours')}</button>
                        </form>
                        {myHours.length > 0 && (
                            <div className="space-y-1.5 max-h-44 overflow-y-auto v3-scroll pr-1">
                                {myHours.slice(0, 8).map((h) => (
                                    editingHourId === h.id ? (
                                        <div key={h.id} className="p-2.5 rounded-xl v3-card-soft border-2 space-y-2" style={{ borderColor: 'var(--orange)' }}>
                                            <div className="flex gap-2">
                                                <input type="number" min="0.5" step="0.5" value={editHourForm.amount} onChange={(e) => setEditHourForm({ ...editHourForm, amount: e.target.value })} className="v3-input py-1 text-xs font-mono w-20" />
                                                <input type="text" value={editHourForm.description} onChange={(e) => setEditHourForm({ ...editHourForm, description: e.target.value })} className="v3-input py-1 text-xs flex-1" />
                                            </div>
                                            <div className="flex gap-1.5">
                                                <button type="button" onClick={() => handleSaveHourEdit(h.id)} className="v3-btn v3-btn-good py-1 px-2.5 text-[11px]">Save</button>
                                                <button type="button" onClick={() => setEditingHourId(null)} className="v3-btn py-1 px-2.5 text-[11px]">Cancel</button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div key={h.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs v3-card-soft">
                                            <span className="font-bold truncate">{h.description}</span>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <span className="font-mono font-bold">{h.amount}h</span>
                                                <span className="v3-pill py-0.5 px-2 text-[10px]" style={{ background: h.status === 'Approved' ? 'var(--good-soft)' : 'var(--orange-soft)', color: h.status === 'Approved' ? 'var(--good)' : 'var(--orange)' }}>
                                                    {h.status}
                                                </span>
                                                {h.status === 'Pending' && (
                                                    <>
                                                        <button type="button" onClick={() => { setEditingHourId(h.id); setEditHourForm({ amount: h.amount, description: h.description }); }} className="p-1 opacity-70 hover:opacity-100" title="Edit"><Edit3 size={12} /></button>
                                                        <button type="button" onClick={() => handleDeleteHour(h.id)} className="p-1 opacity-70 hover:opacity-100" style={{ color: 'var(--bad)' }} title="Delete"><Trash2 size={12} /></button>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    )
                                ))}
                            </div>
                        )}
                    </section>

                    {/* My Attendance & Send Excuse Permission */}
                    <section className="v3-card p-5 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <h2 className="font-display font-extrabold text-lg flex items-center gap-2">
                                <FileText size={18} style={{ color: 'var(--brand)' }} /> {t('submitExcuseTitle')}
                            </h2>
                            <div className="flex items-center gap-1.5 text-[11px] font-bold">
                                <span className="v3-pill py-0.5 px-2.5" style={{ background: 'var(--good-soft)', color: 'var(--good)' }}>{t('present')}: {myAttendanceStat?.present || 0}</span>
                                <span className="v3-pill py-0.5 px-2.5" style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}>{t('excused')}: {myAttendanceStat?.excused || 0}</span>
                                <span className="v3-pill py-0.5 px-2.5" style={{ background: myAbsences >= 3 ? '#DC2626' : 'var(--surface2)', color: myAbsences >= 3 ? '#FFFFFF' : 'var(--ink)' }}>{t('absent')}: {myAbsences}/3</span>
                            </div>
                        </div>
                        <form onSubmit={handleSubmitExcuse} className="space-y-2.5">
                            <select required value={excMeetingId} onChange={(e) => setExcMeetingId(e.target.value)} className="v3-input text-xs cursor-pointer">
                                <option value="">-- {t('selectMeeting')} --</option>
                                {(meetings || []).map((m) => (
                                    <option key={m.id} value={m.id}>{m.title} ({formatReadableDate(m.date, lang)})</option>
                                ))}
                                <option value="__custom__">{t('otherMeeting')}</option>
                            </select>
                            {excMeetingId === '__custom__' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input required type="text" value={excCustomTitle} onChange={(e) => setExcCustomTitle(e.target.value)} placeholder={t('meetingTitleLabel')} className="v3-input text-xs" />
                                    <input required type="date" value={excCustomDate} onChange={(e) => setExcCustomDate(e.target.value)} className="v3-input font-mono text-xs" />
                                </div>
                            )}
                            <div className="flex flex-col sm:flex-row gap-2">
                                <input required type="text" value={excReason} onChange={(e) => setExcReason(e.target.value)} placeholder={t('excuseReason')} className="v3-input text-xs flex-1" />
                                <button type="submit" className="v3-btn v3-btn-pri px-5 text-xs shrink-0"><Send size={13} /> {t('sendExcuse')}</button>
                            </div>
                        </form>
                        {myExcuses.length > 0 && (
                            <div className="space-y-1.5 max-h-44 overflow-y-auto v3-scroll pr-1">
                                {myExcuses.slice(0, 5).map((ex) => (
                                    editingExcuseId === ex.id ? (
                                        <div key={ex.id} className="p-2.5 rounded-xl v3-card-soft border-2 space-y-2" style={{ borderColor: 'var(--orange)' }}>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                                <input type="text" value={editExcuseForm.meetingTitle} onChange={(e) => setEditExcuseForm({ ...editExcuseForm, meetingTitle: e.target.value })} className="v3-input py-1 text-xs" placeholder={t('meetingTitleLabel')} />
                                                <input type="date" value={editExcuseForm.meetingDate} onChange={(e) => setEditExcuseForm({ ...editExcuseForm, meetingDate: e.target.value })} className="v3-input py-1 font-mono text-xs" />
                                            </div>
                                            <input type="text" value={editExcuseForm.reason} onChange={(e) => setEditExcuseForm({ ...editExcuseForm, reason: e.target.value })} className="v3-input py-1 text-xs" placeholder={t('excuseReason')} />
                                            <div className="flex gap-1.5">
                                                <button type="button" onClick={() => handleSaveExcuseEdit(ex.id)} className="v3-btn v3-btn-good py-1 px-2.5 text-[11px]">Save</button>
                                                <button type="button" onClick={() => setEditingExcuseId(null)} className="v3-btn py-1 px-2.5 text-[11px]">Cancel</button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div key={ex.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs v3-card-soft">
                                            <span className="font-bold truncate">{ex.meetingTitle} · <span className="font-normal opacity-75">{ex.reason}</span></span>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <span className="v3-pill py-0.5 px-2 text-[10px]" style={{ background: ex.status === 'Accepted' ? 'var(--good-soft)' : ex.status === 'Declined' ? 'var(--bad-soft)' : 'var(--orange-soft)', color: ex.status === 'Accepted' ? 'var(--good)' : ex.status === 'Declined' ? 'var(--bad)' : 'var(--orange)' }}>
                                                    {ex.status === 'Accepted' ? t('accepted') : ex.status === 'Declined' ? t('declined') : t('pending')}
                                                </span>
                                                {ex.status === 'Pending' && (
                                                    <>
                                                        <button type="button" onClick={() => { setEditingExcuseId(ex.id); setEditExcuseForm({ meetingTitle: ex.meetingTitle, meetingDate: ex.meetingDate, reason: ex.reason }); }} className="p-1 opacity-70 hover:opacity-100" title="Edit"><Edit3 size={12} /></button>
                                                        <button type="button" onClick={() => handleDeleteExcuse(ex.id)} className="p-1 opacity-70 hover:opacity-100" style={{ color: 'var(--bad)' }} title="Delete"><Trash2 size={12} /></button>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    )
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                <div className="lg:col-span-8 space-y-7">
                    <div className="space-y-4">
                        <DashboardCalendar events={events} reminders={reminders} onSelectEvent={onSelectEvent} lang={lang} />

                        {/* Inline Private Reminders Bar synced with Calendar */}
                        <section className="v3-card p-4 sm:p-5 space-y-3">
                            <form onSubmit={handleAddReminder} className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                                <span className="font-display font-extrabold text-xs flex items-center gap-1.5 shrink-0" style={{ color: 'var(--good)' }}>
                                    <Bell size={15} /> {t('reminders')}
                                </span>
                                <input type="text" required placeholder={t('addReminder')} value={remText} onChange={(e) => setRemText(e.target.value)} className="v3-input py-2 text-xs flex-1" />
                                <input type="date" required value={remDate} onChange={(e) => setRemDate(e.target.value)} className="v3-input py-2 font-mono text-xs sm:w-40" />
                                <button type="submit" className="v3-btn v3-btn-good py-2 px-4 text-xs shrink-0"><Plus size={14} /> Add</button>
                            </form>
                            {sortedReminders.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                    {sortedReminders.map((rm) => (
                                        editingReminderId === rm.id ? (
                                            <div key={rm.id} className="flex flex-wrap items-center gap-1.5 p-2 rounded-2xl v3-card-soft border-2" style={{ borderColor: 'var(--orange)' }}>
                                                <input type="text" value={editReminderForm.text} onChange={(e) => setEditReminderForm({ ...editReminderForm, text: e.target.value })} className="v3-input py-1 text-xs w-40" />
                                                <input type="date" value={editReminderForm.date} onChange={(e) => setEditReminderForm({ ...editReminderForm, date: e.target.value })} className="v3-input py-1 font-mono text-xs w-36" />
                                                <button type="button" onClick={() => handleSaveReminderEdit(rm.id)} className="v3-btn v3-btn-good py-1 px-2.5 text-[11px]">Save</button>
                                                <button type="button" onClick={() => setEditingReminderId(null)} className="v3-btn py-1 px-2.5 text-[11px]">Cancel</button>
                                            </div>
                                        ) : (
                                            <span key={rm.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold v3-card-soft">
                                                <span>🔔 {rm.text} <span className="font-mono text-[10px] opacity-70">({formatReadableDate(rm.date, lang)})</span></span>
                                                <button type="button" onClick={() => { setEditingReminderId(rm.id); setEditReminderForm({ text: rm.text, date: rm.date }); }} className="opacity-60 hover:opacity-100" title="Edit reminder">
                                                    <Edit3 size={12} />
                                                </button>
                                                <button onClick={() => handleDeleteReminder(rm.id)} className="opacity-60 hover:opacity-100" style={{ color: 'var(--bad)' }} title="Delete reminder">
                                                    <XCircle size={13} />
                                                </button>
                                            </span>
                                        )
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>

                    <section className="v3-card p-6 sm:p-7 space-y-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="font-display text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--orange)' }}>
                                    {t('clubFeed')}
                                </div>
                                <h2 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight mt-0.5">
                                    {t('announcements')}
                                </h2>
                            </div>
                            <span className="v3-pill" style={{ background: 'var(--surface2)', color: 'var(--muted)' }}>
                                {news.length} {t('posts')}
                            </span>
                        </div>

                        {isPresident && (
                            <form onSubmit={handlePostNews} className="v3-card-soft p-4 sm:p-5 space-y-3">
                                {(newsText || newsImage) && (
                                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                                        <span className="px-2.5 py-0.5 rounded-full" style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}>
                                            ● {lang === 'mn' ? 'Ноорог хадгалагдсан' : 'Draft saved'}
                                        </span>
                                        <button type="button" onClick={() => { clearNewsText(); clearNewsImage(); }} className="underline opacity-75 hover:opacity-100 cursor-pointer" style={{ color: 'var(--muted)' }}>
                                            {lang === 'mn' ? 'Цэвэрлэх' : 'Clear draft'}
                                        </button>
                                    </div>
                                )}
                                <textarea
                                    value={newsText}
                                    onChange={(e) => setNewsText(e.target.value)}
                                    placeholder={lang === 'mn' ? 'Клубын мэдээ, зарлал бичих...' : 'Share club news, event recaps, or official updates...'}
                                    className="v3-input h-24 resize-none"
                                />
                                {newsImage && (
                                    <div className="relative inline-block">
                                        <img src={newsImage} alt="Preview" className="h-32 rounded-2xl object-cover" />
                                        <button
                                            type="button"
                                            onClick={() => { clearNewsImage(); const el = document.getElementById('news-file'); if (el) el.value = ''; }}
                                            className="absolute -top-2 -right-2 bg-[#DC2626] text-white rounded-full p-1 shadow"
                                        >
                                            <XCircle size={16} />
                                        </button>
                                    </div>
                                )}
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <label className="v3-btn text-xs cursor-pointer">
                                        <Camera size={15} /> {t('attachPhoto')}
                                        <input type="file" id="news-file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                                    </label>
                                    <button type="submit" className="v3-btn v3-btn-orange text-xs">
                                        <Send size={14} /> {t('postAnnouncement')}
                                    </button>
                                </div>
                            </form>
                        )}

                        <div className="space-y-5 max-h-[700px] overflow-y-auto v3-scroll pr-1">
                            {news.map((n) => {
                                const commentsList = n.comments || [];
                                const canEditPost = isPresident || n.authorId === profile.userId;
                                const isEditingPost = editingNewsId === n.id;
                                return (
                                    <article key={n.id} className="rounded-[22px] p-5 border space-y-4" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                                        <div className="flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="w-10 h-10 rounded-full flex items-center justify-center font-display font-extrabold text-sm shrink-0" style={{ background: 'var(--navy)', color: '#FF8A2B' }}>
                                                    {(n.authorName || '?').charAt(0).toUpperCase()}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="font-extrabold text-sm truncate">{n.authorName}</div>
                                                    <div className="font-mono text-[11px]" style={{ color: 'var(--faint)' }}>
                                                        {n.timestamp ? new Date(n.timestamp).toLocaleString() : ''}
                                                        {n.editedAt ? (lang === 'mn' ? ' · (зассан)' : ' · (edited)') : ''}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {canEditPost && !isEditingPost && (
                                                    <button
                                                        type="button"
                                                        onClick={() => { setEditingNewsId(n.id); setEditNewsText(n.text || ''); setEditNewsImage(n.imageUrl || null); }}
                                                        className="v3-btn px-3 py-2 text-xs"
                                                        title={lang === 'mn' ? 'Засах' : 'Edit post'}
                                                    >
                                                        <Edit3 size={14} />
                                                    </button>
                                                )}
                                                {isPresident && (
                                                    <button onClick={() => handleDeleteNews(n.id)} className="v3-btn v3-btn-bad px-3 py-2 text-xs">
                                                        <Trash2 size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {isEditingPost ? (
                                            <div className="v3-card-soft p-4 rounded-2xl border-2 space-y-3" style={{ borderColor: 'var(--orange)' }}>
                                                <textarea
                                                    value={editNewsText}
                                                    onChange={(e) => setEditNewsText(e.target.value)}
                                                    className="v3-input h-28"
                                                    placeholder={lang === 'mn' ? 'Зарлалын текст...' : 'Announcement text...'}
                                                />
                                                {editNewsImage && (
                                                    <div className="relative inline-block">
                                                        <img src={editNewsImage} alt="Edit preview" className="h-28 rounded-xl object-cover" />
                                                        <button
                                                            type="button"
                                                            onClick={() => setEditNewsImage(null)}
                                                            className="absolute -top-2 -right-2 bg-[#DC2626] text-white rounded-full p-1 shadow"
                                                        >
                                                            <XCircle size={15} />
                                                        </button>
                                                    </div>
                                                )}
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <label className="v3-btn text-xs py-1.5 px-3 cursor-pointer">
                                                        <Camera size={14} /> {editNewsImage ? (lang === 'mn' ? 'Зураг солих' : 'Replace Photo') : t('attachPhoto')}
                                                        <input type="file" accept="image/*" onChange={(e) => compressImageFile(e.target.files[0], setEditNewsImage)} className="hidden" />
                                                    </label>
                                                    <div className="flex gap-2">
                                                        <button type="button" onClick={() => handleSaveNewsEdit(n.id)} className="v3-btn v3-btn-good text-xs py-1.5 px-4">Save</button>
                                                        <button type="button" onClick={() => setEditingNewsId(null)} className="v3-btn text-xs py-1.5 px-4">Cancel</button>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                {n.text && <p className="text-sm leading-relaxed whitespace-pre-wrap font-medium">{n.text}</p>}

                                                {n.imageUrl && (
                                                    <div onClick={() => onOpenImageModal({ url: n.imageUrl, title: n.text })} className="relative group cursor-pointer rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--line)' }}>
                                                        <img src={n.imageUrl} alt="Announcement attachment" className="w-full h-64 object-cover group-hover:scale-[1.02] transition-transform duration-300" />
                                                        <div className="absolute inset-0 bg-[#121C42]/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white font-bold text-xs">
                                                            <Maximize2 size={16} /> View Full &amp; Download
                                                        </div>
                                                    </div>
                                                )}
                                            </>
                                        )}

                                        <div className="pt-3 border-t space-y-3" style={{ borderColor: 'var(--line)' }}>
                                            <div className="text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--faint)' }}>
                                                <MessageSquare size={13} /> {t('comments')} ({commentsList.length})
                                            </div>
                                            {commentsList.length > 0 && (
                                                <div className="space-y-2 max-h-44 overflow-y-auto v3-scroll">
                                                    {commentsList.map((c) => {
                                                        const canModifyComment = isPresident || c.authorId === profile.userId;
                                                        const isEditingThisComment = editingComment && editingComment.newsId === n.id && editingComment.commentId === c.id;
                                                        return (
                                                            <div key={c.id} className="p-3 rounded-2xl flex items-start justify-between gap-2 text-xs v3-card-soft">
                                                                <div className="min-w-0 flex-1">
                                                                    <div className="flex items-center gap-2 mb-0.5">
                                                                        <span className="font-extrabold" style={{ color: 'var(--brand)' }}>{c.authorName}</span>
                                                                        <span className="font-mono text-[10px]" style={{ color: 'var(--faint)' }}>
                                                                            {c.timestamp ? new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                                                            {c.editedAt ? (lang === 'mn' ? ' · (зассан)' : ' · (edited)') : ''}
                                                                        </span>
                                                                    </div>
                                                                    {isEditingThisComment ? (
                                                                        <div className="flex flex-col sm:flex-row gap-1.5 mt-1.5">
                                                                            <input
                                                                                type="text"
                                                                                value={editingComment.text}
                                                                                onChange={(e) => setEditingComment({ ...editingComment, text: e.target.value })}
                                                                                className="v3-input py-1.5 text-xs flex-1"
                                                                            />
                                                                            <div className="flex gap-1.5 shrink-0">
                                                                                <button type="button" onClick={() => handleSaveCommentEdit(n.id, c.id)} className="v3-btn v3-btn-good py-1 px-2.5 text-[11px]">Save</button>
                                                                                <button type="button" onClick={() => setEditingComment(null)} className="v3-btn py-1 px-2.5 text-[11px]">Cancel</button>
                                                                            </div>
                                                                        </div>
                                                                    ) : (
                                                                        <p className="font-medium break-words">{c.text}</p>
                                                                    )}
                                                                </div>
                                                                {canModifyComment && !isEditingThisComment && (
                                                                    <div className="flex items-center gap-1 shrink-0">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setEditingComment({ newsId: n.id, commentId: c.id, text: c.text })}
                                                                            className="p-1 opacity-60 hover:opacity-100"
                                                                            title={lang === 'mn' ? 'Засах' : 'Edit comment'}
                                                                        >
                                                                            <Edit3 size={13} />
                                                                        </button>
                                                                        <button onClick={() => handleDeleteComment(n.id, c.id)} className="p-1 opacity-60 hover:opacity-100" style={{ color: 'var(--bad)' }} title="Delete comment">
                                                                            <Trash2 size={13} />
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                            <form onSubmit={(e) => handleAddComment(n.id, e)} className="flex gap-2">
                                                <input type="text" value={commentInputs[n.id] || ''} onChange={(e) => setCommentInputs((prev) => ({ ...prev, [n.id]: e.target.value }))} placeholder={t('writeComment')} className="v3-input py-2 text-xs" />
                                                <button type="submit" className="v3-btn v3-btn-pri px-4 py-2 text-xs shrink-0">
                                                    <Send size={13} /> {t('post')}
                                                </button>
                                            </form>
                                        </div>
                                    </article>
                                );
                            })}
                            {news.length === 0 && (
                                <div className="v3-card-soft p-8 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                                    {t('noAnnouncements')}
                                </div>
                            )}
                        </div>
                    </section>
                </div>

                <aside className="lg:col-span-4 space-y-6">
                    <section className="v3-card p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="font-display text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--orange)' }}>
                                    {t('hallOfImpact')}
                                </div>
                                <h2 className="font-display font-extrabold text-xl tracking-tight mt-0.5">
                                    {t('topVolunteers')}
                                </h2>
                            </div>
                            <Award size={22} style={{ color: 'var(--orange)' }} />
                        </div>

                        <div className="space-y-2.5">
                            {leaderboard.map((u, i) => {
                                const memberProf = profiles.find((p) => p.userId === u.userId || p.id === u.userId);
                                if (!memberProf || isRevoked(memberProf)) return null;
                                return (
                                    <button
                                        key={u.userId}
                                        onClick={() => onOpenMemberProfile(memberProf)}
                                        className="w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl text-left transition-all hover:-translate-y-0.5 cursor-pointer"
                                        style={{
                                            background: i === 0 ? 'var(--orange-soft)' : 'var(--surface-solid)',
                                            border: i === 0 ? '1.5px solid var(--orange)' : '1px solid var(--line)'
                                        }}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span
                                                className="w-7 h-7 rounded-full flex items-center justify-center font-display font-extrabold text-xs shrink-0"
                                                style={{
                                                    background: i === 0 ? '#F97316' : 'var(--surface2)',
                                                    color: i === 0 ? '#FFFFFF' : 'var(--ink)'
                                                }}
                                            >
                                                {i + 1}
                                            </span>
                                            <div className="min-w-0">
                                                <div className="font-extrabold text-sm truncate">{memberProf.nickname || u.name}</div>
                                                <div className="text-[11px] font-semibold truncate" style={{ color: 'var(--muted)' }}>
                                                    {tSector(memberProf.sector)}
                                                </div>
                                            </div>
                                        </div>
                                        <span className="font-mono font-bold text-sm shrink-0" style={{ color: 'var(--brand)' }}>
                                            {u.total} h
                                        </span>
                                    </button>
                                );
                            })}
                            {leaderboard.length === 0 && (
                                <div className="v3-card-soft p-6 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                                    {t('noApprovedHours')}
                                </div>
                            )}
                        </div>
                    </section>
                </aside>
            </div>
        </div>
    );
}

// ==========================================
// 9. CALENDAR & EVENT DETAILS MODAL
// ==========================================
export function DashboardCalendar({ events, reminders, onSelectEvent, lang }) {
    const [currentDate, setCurrentDate] = useState(new Date());
    const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));

    const monthNamesEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const monthNamesMn = ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар'];
    const dayLabels = lang === 'mn' ? ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const blanks = Array.from({ length: firstDayOfMonth }, (_, i) => i);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    const today = new Date();

    const getItemsForDay = (day) => ({
        dayEvents: events.filter((ev) => { const p = parseDateParts(ev.date); return p && p.y === year && p.m === month && p.d === day; }),
        dayReminders: reminders.filter((rm) => { const p = parseDateParts(rm.date); return p && p.y === year && p.m === month && p.d === day; })
    });

    return (
        <section className="v3-card overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between" style={{ background: 'var(--navy)', color: '#FFFFFF' }}>
                <button onClick={prevMonth} className="p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer"><ChevronLeft size={20} /></button>
                <h2 className="font-display font-extrabold text-base sm:text-lg tracking-tight">
                    {lang === 'mn' ? `${year} оны ${monthNamesMn[month]}` : `${monthNamesEn[month]} ${year}`}
                </h2>
                <button onClick={nextMonth} className="p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer"><ChevronRight size={20} /></button>
            </div>

            <div className="grid grid-cols-7 border-b text-center" style={{ borderColor: 'var(--line)', background: 'var(--surface2)' }}>
                {dayLabels.map((d) => (
                    <div key={d} className="py-2 font-display text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>{d}</div>
                ))}
            </div>

            <div className="grid grid-cols-7">
                {blanks.map((b) => <div key={`b-${b}`} className="min-h-[52px] sm:min-h-[82px] border-b border-r" style={{ borderColor: 'var(--line)' }} />)}
                {days.map((d) => {
                    const { dayEvents, dayReminders } = getItemsForDay(d);
                    const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === d;
                    return (
                        <div key={d} className="min-h-[52px] sm:min-h-[82px] p-1 sm:p-1.5 border-b border-r flex flex-col" style={{ borderColor: 'var(--line)', background: isToday ? 'var(--orange-soft)' : 'transparent' }}>
                            <span className="text-xs font-extrabold w-6 h-6 rounded-full flex items-center justify-center" style={{ background: isToday ? '#F97316' : 'transparent', color: isToday ? '#FFFFFF' : 'var(--muted)' }}>
                                {d}
                            </span>
                            <div className="mt-1 space-y-1 flex-1 overflow-y-auto v3-scroll">
                                {dayEvents.map((ev) => (
                                    <button key={ev.id} onClick={() => onSelectEvent(ev)} className="w-full text-left text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-md truncate hover:opacity-85 cursor-pointer" style={{ background: '#2B2D83', color: '#FFFFFF' }} title={ev.title}>
                                        {ev.title}
                                    </button>
                                ))}
                                {dayReminders.map((rm) => (
                                    <div key={rm.id} className="text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-md truncate" style={{ background: '#15803D', color: '#FFFFFF' }} title={rm.text}>
                                        🔔 {rm.text}
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}
