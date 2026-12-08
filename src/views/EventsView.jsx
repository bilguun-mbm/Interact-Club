import React, { useState, useMemo } from 'react';
import { Calendar, Clock, CheckCircle, XCircle, Users, Plus, Edit3, Trash2, Save, Send, Sparkles } from 'lucide-react';
import { db } from '../firebase.js';
import { ROLES, SECTORS, SECTOR_META, isRevoked, parseDateParts, dateSortValue, formatReadableDate } from '../constants.js';
import { LiquidTabs } from '../components/LiquidUI.jsx';

export function EventDetailsModal({ event, eventRecruitments, profile, profiles, onClose, onOpenMemberProfile, notify, lang, tSector }) {
    const [editingRecId, setEditingRecId] = useState(null);
    const [editRecForm, setEditRecForm] = useState({ roleName: '', capacity: '', potentialHours: '' });
    const recs = eventRecruitments.filter((r) => r.eventId === event.id);

    const handleApply = async (recruitment) => {
        if (recruitment.applicants && recruitment.applicants.includes(profile.userId)) {
            alert('Already registered for this role.'); return;
        }
        await db.collection('eventRecruitments').doc(recruitment.id).update({
            applicants: [...(recruitment.applicants || []), profile.userId]
        });
        notify('Applied for role!');
    };

    const saveEdit = async (id) => {
        await db.collection('eventRecruitments').doc(id).update({
            roleName: editRecForm.roleName,
            capacity: Number(editRecForm.capacity),
            potentialHours: Number(editRecForm.potentialHours)
        });
        setEditingRecId(null);
        notify('Role updated.');
    };

    const deleteRec = async (id) => {
        if (window.confirm('Delete this role opportunity?')) {
            await db.collection('eventRecruitments').doc(id).delete();
            notify('Role deleted.');
        }
    };

    return (
        <div className="fixed inset-0 bg-[#050917]/70 backdrop-blur-sm flex items-end sm:items-center justify-center z-[100] p-0 sm:p-4" onClick={onClose}>
            <div className="v3-card w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl anim-fade-up rounded-b-none sm:rounded-b-[26px]" onClick={(e) => e.stopPropagation()}>
                <div className="p-6 flex items-start justify-between gap-3" style={{ background: 'var(--navy)', color: '#FFFFFF' }}>
                    <div className="min-w-0">
                        <span className="font-mono text-xs font-bold text-[#FF8A2B]">{formatReadableDate(event.date, lang)}</span>
                        <h2 className="font-display font-extrabold text-xl sm:text-2xl truncate mt-0.5">{event.title}</h2>
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15 shrink-0"><XCircle size={24} /></button>
                </div>

                <div className="p-6 overflow-y-auto v3-scroll space-y-5">
                    <p className="text-sm font-medium leading-relaxed" style={{ color: 'var(--muted)' }}>{event.description || '—'}</p>
                    <div className="space-y-3">
                        {recs.map((r) => {
                            const applicantCount = r.applicants ? r.applicants.length : 0;
                            const isFull = applicantCount >= Number(r.capacity);
                            const hasApplied = r.applicants && r.applicants.includes(profile.userId);
                            const canEdit = profile.role === ROLES.PRESIDENT || (profile.role.startsWith('Head') && profile.sector === r.sector) || profile.userId === r.authorId;
                            const secMeta = SECTOR_META[r.sector] || SECTOR_META.Global;

                            if (editingRecId === r.id) {
                                return (
                                    <div key={r.id} className="v3-card-soft p-4 space-y-3 border-2" style={{ borderColor: 'var(--orange)' }}>
                                        <input value={editRecForm.roleName} onChange={(e) => setEditRecForm({ ...editRecForm, roleName: e.target.value })} className="v3-input text-sm" />
                                        <div className="grid grid-cols-2 gap-2">
                                            <input type="number" value={editRecForm.capacity} onChange={(e) => setEditRecForm({ ...editRecForm, capacity: e.target.value })} className="v3-input font-mono text-xs" />
                                            <input type="number" step="0.5" value={editRecForm.potentialHours} onChange={(e) => setEditRecForm({ ...editRecForm, potentialHours: e.target.value })} className="v3-input font-mono text-xs" />
                                        </div>
                                        <div className="flex gap-2">
                                            <button onClick={() => saveEdit(r.id)} className="v3-btn v3-btn-good flex-1 text-xs">Save</button>
                                            <button onClick={() => setEditingRecId(null)} className="v3-btn flex-1 text-xs">Cancel</button>
                                        </div>
                                    </div>
                                );
                            }

                            return (
                                <div key={r.id} className="rounded-2xl p-4 border space-y-3" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)', borderTopWidth: '4px', borderTopColor: secMeta.color }}>
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <h4 className="font-display font-extrabold text-base">{r.roleName}</h4>
                                            <p className="text-xs font-bold mt-0.5" style={{ color: 'var(--muted)' }}>{tSector(r.sector)}</p>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {canEdit && (
                                                <>
                                                    <button onClick={() => { setEditingRecId(r.id); setEditRecForm({ roleName: r.roleName, capacity: r.capacity, potentialHours: r.potentialHours }); }} className="p-1.5 rounded-full hover:bg-black/5"><Edit3 size={14} /></button>
                                                    <button onClick={() => deleteRec(r.id)} className="p-1.5 rounded-full hover:bg-black/5" style={{ color: 'var(--bad)' }}><Trash2 size={14} /></button>
                                                </>
                                            )}
                                            <span className="v3-pill font-mono" style={{ background: 'var(--orange)', color: '#FFFFFF' }}>{r.potentialHours} h</span>
                                        </div>
                                    </div>
                                    {r.applicants && r.applicants.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--line)' }}>
                                            {r.applicants.map((uid) => {
                                                const ap = profiles.find((p) => p.userId === uid || p.id === uid);
                                                if (!ap || isRevoked(ap)) return null;
                                                return (
                                                    <button key={uid} onClick={() => onOpenMemberProfile(ap)} className="text-xs font-bold px-2.5 py-1 rounded-full v3-card-soft cursor-pointer">
                                                        {ap.nickname || ap.name}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                    <div className="flex items-center justify-between pt-1">
                                        <span className="font-mono text-xs font-bold" style={{ color: 'var(--muted)' }}>{applicantCount} / {r.capacity}</span>
                                        <button onClick={() => handleApply(r)} disabled={isFull || hasApplied || profile.role !== ROLES.MEMBER} className="v3-btn v3-btn-pri text-xs py-2 px-4">
                                            {hasApplied ? 'Applied' : isFull ? 'Full' : 'Apply'}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                        {recs.length === 0 && <div className="v3-card-soft p-6 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>No roles posted yet.</div>}
                    </div>
                </div>
            </div>
        </div>
    );
}


export function EventsView({ events, eventIdeas, eventRecruitments, profile, isPresident, isHead, onSelectEvent, notify, lang, t, tSector }) {
    const [subTab, setSubTab] = useState('timeline');
    const [title, setTitle] = useState('');
    const [date, setDate] = useState('');
    const [description, setDescription] = useState('');
    const [editEventId, setEditEventId] = useState(null);
    const [editEventForm, setEditEventForm] = useState({ title: '', date: '', description: '' });
    const [ideaTitle, setIdeaTitle] = useState('');
    const [ideaDate, setIdeaDate] = useState('');
    const [ideaDesc, setIdeaDesc] = useState('');
    const [recruitmentEventId, setRecruitmentEventId] = useState('');
    const [recruitmentRole, setRecruitmentRole] = useState('');
    const [recruitmentCapacity, setRecruitmentCapacity] = useState('');
    const [recruitmentHours, setRecruitmentHours] = useState('');
    const [recruitmentSector, setRecruitmentSector] = useState(profile.sector || SECTORS[0]);

    const sortedEvents = useMemo(() => [...events].sort((a, b) => dateSortValue(a.date) - dateSortValue(b.date)), [events]);
    const pendingIdeas = useMemo(() => eventIdeas.filter((i) => i.status === 'Pending'), [eventIdeas]);
    const myIdeas = useMemo(() => eventIdeas.filter((i) => i.authorId === profile.userId), [eventIdeas, profile.userId]);

    const subTabOptions = [
        { value: 'timeline', label: t('timelineRoles') },
        { value: 'pitches', label: isPresident ? t('reviewPitches') : t('pitchIdea'), badge: isPresident ? pendingIdeas.length : 0 }
    ];

    const handleCreateEvent = async (e) => {
        e.preventDefault();
        if (!title.trim() || !date) return;
        await db.collection('events').add({ title: title.trim(), date, description: description.trim(), authorId: profile.userId, timestamp: Date.now() });
        setTitle(''); setDate(''); setDescription('');
        notify('Event published!');
    };

    const handleDeleteEvent = async (id) => {
        if (window.confirm('Delete this event permanently?')) {
            await db.collection('events').doc(id).delete();
            notify('Event deleted.');
        }
    };

    const saveEditEvent = async (id) => {
        await db.collection('events').doc(id).update(editEventForm);
        setEditEventId(null);
        notify('Event updated.');
    };

    const handlePostRecruitment = async (e) => {
        e.preventDefault();
        if (!recruitmentEventId || !recruitmentRole.trim() || !recruitmentCapacity || !recruitmentHours) return;
        await db.collection('eventRecruitments').add({
            eventId: recruitmentEventId,
            roleName: recruitmentRole.trim(),
            capacity: Number(recruitmentCapacity),
            potentialHours: Number(recruitmentHours),
            sector: isPresident ? recruitmentSector : profile.sector,
            authorId: profile.userId,
            applicants: [],
            timestamp: Date.now()
        });
        setRecruitmentRole(''); setRecruitmentCapacity(''); setRecruitmentHours('');
        notify('Recruitment role posted!');
    };

    const handleSubmitIdea = async (e) => {
        e.preventDefault();
        if (!ideaTitle.trim() || !ideaDate || !ideaDesc.trim()) return;
        await db.collection('eventIdeas').add({
            title: ideaTitle.trim(), date: ideaDate, description: ideaDesc.trim(),
            authorId: profile.userId, authorName: profile.name, status: 'Pending', timestamp: Date.now()
        });
        setIdeaTitle(''); setIdeaDate(''); setIdeaDesc('');
        notify('Event pitch submitted!');
    };

    const handleApproveIdea = async (idea) => {
        await db.collection('events').add({ title: idea.title, date: idea.date, description: `(Idea by ${idea.authorName}) ${idea.description}`, timestamp: Date.now() });
        await db.collection('hours').add({ userId: idea.authorId, userName: idea.authorName, amount: 1, description: `Approved Event Idea: ${idea.title}`, status: 'Approved', timestamp: Date.now() });
        await db.collection('eventIdeas').doc(idea.id).update({ status: 'Approved' });
        notify(`Approved "${idea.title}" (+1 hr granted).`);
    };

    const handleRejectIdea = async (ideaId) => {
        await db.collection('eventIdeas').doc(ideaId).update({ status: 'Rejected' });
        notify('Pitch rejected.');
    };

    return (
        <div className="space-y-7 anim-fade-up">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="font-display text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--orange)' }}>{t('scheduleSub')}</div>
                    <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mt-0.5">{t('navEvents')}</h1>
                </div>
                <LiquidTabs options={subTabOptions} value={subTab} onChange={setSubTab} variant="navy" />
            </div>

            <div key={subTab} className="tab-stage">
            {subTab === 'timeline' && (
                <div className="space-y-7">
                    <section className="v3-card p-6 sm:p-7 space-y-5">
                        <div className="flex items-center justify-between">
                            <h2 className="font-display font-extrabold text-xl">{t('academicTimeline')}</h2>
                            <span className="v3-pill" style={{ background: 'var(--surface2)', color: 'var(--muted)' }}>{sortedEvents.length} {t('eventsCount')}</span>
                        </div>
                        {sortedEvents.length === 0 ? (
                            <div className="v3-card-soft p-8 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>{t('noEvents')}</div>
                        ) : (
                            <div className="space-y-4">
                                {sortedEvents.map((evt) => {
                                    const recsForEvt = eventRecruitments.filter((r) => r.eventId === evt.id);
                                    const parts = parseDateParts(evt.date);
                                    const dtObj = parts ? new Date(parts.y, parts.m, parts.d) : null;

                                    if (editEventId === evt.id) {
                                        return (
                                            <div key={evt.id} className="v3-card-soft p-5 space-y-3 border-2" style={{ borderColor: 'var(--orange)' }}>
                                                <input value={editEventForm.title} onChange={(e) => setEditEventForm({ ...editEventForm, title: e.target.value })} className="v3-input" />
                                                <input type="date" value={editEventForm.date} onChange={(e) => setEditEventForm({ ...editEventForm, date: e.target.value })} className="v3-input font-mono" />
                                                <textarea value={editEventForm.description} onChange={(e) => setEditEventForm({ ...editEventForm, description: e.target.value })} className="v3-input h-20" />
                                                <div className="flex gap-2">
                                                    <button onClick={() => saveEditEvent(evt.id)} className="v3-btn v3-btn-good text-xs">Save</button>
                                                    <button onClick={() => setEditEventId(null)} className="v3-btn text-xs">Cancel</button>
                                                </div>
                                            </div>
                                        );
                                    }

                                    return (
                                        <article key={evt.id} className="rounded-[22px] p-5 border flex flex-col sm:flex-row items-start sm:items-center gap-4 justify-between" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                                            <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0">
                                                <div className="rounded-2xl px-4 py-3 text-center min-w-[78px] shrink-0" style={{ background: 'var(--navy)', color: '#FFFFFF' }}>
                                                    <div className="font-display font-black text-2xl leading-none text-[#FF8A2B]">{dtObj ? dtObj.getDate() : '--'}</div>
                                                    <div className="text-[10px] font-bold uppercase tracking-wider mt-1 text-[#C9D4F5]">
                                                        {dtObj ? dtObj.toLocaleString(lang === 'mn' ? 'mn-MN' : 'en-US', { month: 'short', year: 'numeric' }) : evt.date}
                                                    </div>
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <h3 className="font-display font-extrabold text-lg">{evt.title}</h3>
                                                    <p className="text-sm font-medium mt-1" style={{ color: 'var(--muted)' }}>{evt.description}</p>
                                                    {recsForEvt.length > 0 && (
                                                        <div className="flex flex-wrap gap-1.5 mt-3">
                                                            {recsForEvt.map((r) => (
                                                                <span key={r.id} className="v3-pill text-[11px]" style={{ background: 'var(--surface2)' }}>
                                                                    {r.roleName} ({r.applicants ? r.applicants.length : 0}/{r.capacity})
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                                <button onClick={() => onSelectEvent(evt)} className="v3-btn v3-btn-orange text-xs py-2 px-4">{t('viewRoles')} ({recsForEvt.length})</button>
                                                {isPresident && (
                                                    <>
                                                        <button onClick={() => { setEditEventId(evt.id); setEditEventForm({ title: evt.title, date: evt.date, description: evt.description || '' }); }} className="v3-btn p-2.5"><Edit3 size={15} /></button>
                                                        <button onClick={() => handleDeleteEvent(evt.id)} className="v3-btn v3-btn-bad p-2.5"><Trash2 size={15} /></button>
                                                    </>
                                                )}
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    {(isPresident || isHead) && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {isPresident && (
                                <section className="v3-card p-6 sm:p-7 space-y-4">
                                    <div className="font-display text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--orange)' }}>{t('presidentAction')}</div>
                                    <h2 className="font-display font-extrabold text-xl">{t('publishEvent')}</h2>
                                    <form onSubmit={handleCreateEvent} className="space-y-3.5">
                                        <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Event Title" className="v3-input" />
                                        <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className="v3-input font-mono" />
                                        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description..." className="v3-input h-24" />
                                        <button type="submit" className="v3-btn v3-btn-orange w-full py-3"><Plus size={16} /> {t('addCalendar')}</button>
                                    </form>
                                </section>
                            )}
                            <section className="v3-card p-6 sm:p-7 space-y-4">
                                <div className="font-display text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--good)' }}>{t('officerAction')}</div>
                                <h2 className="font-display font-extrabold text-xl">{t('postRole')}</h2>
                                <form onSubmit={handlePostRecruitment} className="space-y-3.5">
                                    <select required value={recruitmentEventId} onChange={(e) => setRecruitmentEventId(e.target.value)} className="v3-input cursor-pointer">
                                        <option value="">Choose Event...</option>
                                        {sortedEvents.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                                    </select>
                                    <input required type="text" value={recruitmentRole} onChange={(e) => setRecruitmentRole(e.target.value)} placeholder="Role Title (e.g. Photographer)" className="v3-input" />
                                    {isPresident && (
                                        <select value={recruitmentSector} onChange={(e) => setRecruitmentSector(e.target.value)} className="v3-input cursor-pointer">
                                            {SECTORS.map((s) => <option key={s} value={s}>{tSector(s)}</option>)}
                                        </select>
                                    )}
                                    <div className="grid grid-cols-2 gap-3">
                                        <input required type="number" min="1" value={recruitmentCapacity} onChange={(e) => setRecruitmentCapacity(e.target.value)} placeholder="Capacity" className="v3-input font-mono" />
                                        <input required type="number" min="0.5" step="0.5" value={recruitmentHours} onChange={(e) => setRecruitmentHours(e.target.value)} placeholder="Hours" className="v3-input font-mono" />
                                    </div>
                                    <button type="submit" className="v3-btn v3-btn-good w-full py-3"><Plus size={16} /> {t('postRole')}</button>
                                </form>
                            </section>
                        </div>
                    )}
                </div>
            )}

            {subTab === 'pitches' && (
                !isPresident ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <section className="lg:col-span-6 v3-card p-6 sm:p-7 space-y-4">
                            <span className="v3-pill" style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}>
                                <Sparkles size={13} /> +1 Approved Hour
                            </span>
                            <h2 className="font-display font-extrabold text-2xl">{t('pitchIdea')}</h2>
                            <form onSubmit={handleSubmitIdea} className="space-y-4">
                                <input required type="text" value={ideaTitle} onChange={(e) => setIdeaTitle(e.target.value)} placeholder="Event Title" className="v3-input" />
                                <input required type="date" value={ideaDate} onChange={(e) => setIdeaDate(e.target.value)} className="v3-input font-mono" />
                                <textarea required value={ideaDesc} onChange={(e) => setIdeaDesc(e.target.value)} placeholder="Resources & Goal..." className="v3-input h-28" />
                                <button type="submit" className="v3-btn v3-btn-orange w-full py-3.5">{t('pitchIdea')} →</button>
                            </form>
                        </section>
                        <section className="lg:col-span-6 v3-card p-6 sm:p-7 space-y-4">
                            <h2 className="font-display font-extrabold text-xl">My Pitches ({myIdeas.length})</h2>
                            <div className="space-y-3">
                                {myIdeas.map((idea) => (
                                    <div key={idea.id} className="p-4 rounded-2xl border flex items-start justify-between gap-3" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                                        <div>
                                            <div className="font-extrabold text-sm">{idea.title}</div>
                                            <div className="font-mono text-xs mt-0.5" style={{ color: 'var(--faint)' }}>{formatReadableDate(idea.date, lang)}</div>
                                            <p className="text-xs mt-1.5" style={{ color: 'var(--muted)' }}>{idea.description}</p>
                                        </div>
                                        <span className="v3-pill shrink-0" style={{ background: idea.status === 'Approved' ? 'var(--good-soft)' : idea.status === 'Rejected' ? 'var(--bad-soft)' : 'var(--orange-soft)', color: idea.status === 'Approved' ? 'var(--good)' : idea.status === 'Rejected' ? 'var(--bad)' : 'var(--orange)' }}>
                                            {idea.status}
                                        </span>
                                    </div>
                                ))}
                                {myIdeas.length === 0 && <div className="v3-card-soft p-6 text-center text-xs font-semibold" style={{ color: 'var(--muted)' }}>No pitches yet.</div>}
                            </div>
                        </section>
                    </div>
                ) : (
                    <section className="v3-card p-6 sm:p-7 space-y-5">
                        <h2 className="font-display font-extrabold text-2xl">{t('reviewPitches')}</h2>
                        <div className="space-y-4">
                            {pendingIdeas.map((idea) => (
                                <div key={idea.id} className="rounded-2xl p-5 border flex flex-col md:flex-row justify-between items-start md:items-center gap-4" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line)' }}>
                                    <div>
                                        <h3 className="font-display font-extrabold text-lg">{idea.title}</h3>
                                        <p className="text-xs font-bold" style={{ color: 'var(--muted)' }}>{idea.authorName} · {formatReadableDate(idea.date, lang)}</p>
                                        <p className="text-sm font-medium pt-1">{idea.description}</p>
                                    </div>
                                    <div className="flex gap-2 shrink-0 w-full md:w-auto">
                                        <button onClick={() => handleApproveIdea(idea)} className="v3-btn v3-btn-good flex-1 md:flex-none text-xs">{t('approve')} (+1h)</button>
                                        <button onClick={() => handleRejectIdea(idea.id)} className="v3-btn v3-btn-bad flex-1 md:flex-none text-xs">Reject</button>
                                    </div>
                                </div>
                            ))}
                            {pendingIdeas.length === 0 && <div className="v3-card-soft p-8 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>No pending pitches.</div>}
                        </div>
                    </section>
                )
            )}
            </div>
        </div>
    );
}
