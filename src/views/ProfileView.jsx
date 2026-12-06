import React, { useState, useMemo } from 'react';
import { LogOut, Save, Lock, Download, XCircle } from 'lucide-react';
import { auth, db } from '../firebase.js';
import { MEMBER_THEME_COLORS, getMemberAccent, normalizeSocialUrl, getTierIndex } from '../constants.js';

export function ProfileView({ profile, hours, onLogout, notify, lang, t, tRole, tSector, tTier }) {
    const [name, setName] = useState(profile.name || '');
    const [nickname, setNickname] = useState(profile.nickname || '');
    const [avatar, setAvatar] = useState(profile.avatar || '');
    const [instagram, setInstagram] = useState(profile.instagram || '');
    const [themeColor, setThemeColor] = useState(getMemberAccent(profile));
    const [hobbies, setHobbies] = useState(profile.hobbies || '');
    const [skills, setSkills] = useState(profile.skills || '');
    const [newPassword, setNewPassword] = useState('');
    const [pwdMsg, setPwdMsg] = useState('');
    const isMn = lang === 'mn';

    const approvedTotal = useMemo(() => (
        hours.filter((h) => h.userId === profile.userId && h.status === 'Approved').reduce((acc, h) => acc + Number(h.amount || 0), 0)
    ), [hours, profile.userId]);

    const handleSave = async (e) => {
        e.preventDefault();
        const safeHex = /^#[0-9a-fA-F]{6}$/.test(themeColor) ? themeColor : getMemberAccent(profile);
        try {
            await db.collection('profiles').doc(profile.id || profile.userId).update({
                name: name.trim(),
                nickname: nickname.trim(),
                avatar: avatar.trim(),
                instagram: normalizeSocialUrl(instagram),
                themeColor: safeHex,
                hobbies: hobbies.trim(),
                skills: skills.trim()
            });
            notify(isMn ? 'Профайл шинэчлэгдлээ!' : 'Profile updated!');
        } catch (err) {
            notify(err?.message || 'Could not save profile.');
        }
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        try {
            await auth.currentUser.updatePassword(newPassword);
            setPwdMsg('Password updated successfully.');
            setNewPassword('');
            notify('Password updated!');
        } catch (err) {
            setPwdMsg(err.message);
        }
        setTimeout(() => setPwdMsg(''), 6000);
    };

    return (
        <div className="max-w-3xl mx-auto space-y-6 anim-fade-up">
            <section
                className="relative overflow-hidden rounded-[30px] p-6 sm:p-8 flex flex-col sm:flex-row items-center sm:items-end gap-5 shadow-xl"
                style={{ background: `linear-gradient(135deg, #121C42 0%, ${themeColor} 125%)`, color: '#FFFFFF' }}
            >
                <div className="w-20 h-20 rounded-3xl flex items-center justify-center font-display font-black text-3xl overflow-hidden shrink-0 text-white shadow-lg" style={{ background: themeColor, boxShadow: '0 0 0 3px rgba(255,255,255,0.28)' }}>
                    {avatar ? <img src={avatar} alt="Avatar" className="w-full h-full object-cover" /> : (nickname || name || '?').charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 text-center sm:text-left">
                    <div className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#FF8A2B]">{tRole(profile.role)} · {tSector(profile.sector)}</div>
                    <h1 className="font-display font-black text-2xl sm:text-4xl tracking-tight mt-0.5">{profile.name}</h1>
                    <p className="text-xs font-bold text-[#CBD6F5] mt-1">{profile.schoolClass || 'N/A'} · {approvedTotal} h · {tTier(getTierIndex(approvedTotal))}</p>
                </div>
            </section>

            <section className="v3-card p-6 sm:p-8 space-y-5">
                <h2 className="font-display font-extrabold text-xl">{t('editProfile')}</h2>
                <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2 p-4 rounded-2xl v3-card-soft space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <label className="text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                                {isMn ? 'Өөрийн өнгө (Гишүүдийн хэсэгт харагдана)' : 'Personal Theme Color (Shown in Members)'}
                            </label>
                            <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full text-white" style={{ background: themeColor }}>
                                {themeColor.toUpperCase()}
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                            {MEMBER_THEME_COLORS.map((c) => {
                                const active = themeColor.toLowerCase() === c.hex.toLowerCase();
                                return (
                                    <button
                                        key={c.hex}
                                        type="button"
                                        onClick={() => setThemeColor(c.hex)}
                                        title={c.name}
                                        className="w-8 h-8 rounded-full transition-transform hover:scale-110 cursor-pointer"
                                        style={{
                                            background: c.hex,
                                            boxShadow: active ? `0 0 0 3px var(--surface-solid), 0 0 0 5.5px ${c.hex}` : '0 2px 6px rgba(0,0,0,0.18)'
                                        }}
                                        aria-label={c.name}
                                    />
                                );
                            })}
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer border" style={{ background: 'var(--surface-solid)', borderColor: 'var(--line-2)' }}>
                                <input
                                    type="color"
                                    value={themeColor}
                                    onChange={(e) => setThemeColor(e.target.value)}
                                    className="w-5 h-5 border-0 bg-transparent cursor-pointer p-0"
                                />
                                <span>{isMn ? 'Бусад өнгө' : 'Custom'}</span>
                            </label>
                        </div>
                    </div>

                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>Avatar Image URL</label>
                        <input type="text" value={avatar} onChange={(e) => setAvatar(e.target.value)} placeholder="https://..." className="v3-input font-mono text-xs" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>{t('fullName')}</label>
                        <input required type="text" value={name} onChange={(e) => setName(e.target.value)} className="v3-input" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>Nickname</label>
                        <input type="text" value={nickname} onChange={(e) => setNickname(e.target.value)} className="v3-input" />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>Instagram / Facebook Link</label>
                        <input type="text" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="https://instagram.com/username or https://facebook.com/..." className="v3-input font-mono text-xs" />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>Email (Locked)</label>
                        <input type="text" disabled value={profile.email} className="v3-input font-mono opacity-60 cursor-not-allowed" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>Hobbies</label>
                        <textarea value={hobbies} onChange={(e) => setHobbies(e.target.value)} className="v3-input h-28" />
                    </div>
                    <div>
                        <label className="block text-xs font-bold mb-1.5" style={{ color: 'var(--muted)' }}>Skills</label>
                        <textarea value={skills} onChange={(e) => setSkills(e.target.value)} className="v3-input h-28" />
                    </div>
                    <div className="md:col-span-2 flex flex-col sm:flex-row gap-3 pt-2">
                        <button type="submit" className="v3-btn v3-btn-orange flex-1 py-3.5"><Save size={16} /> {t('saveProfile')}</button>
                        <button type="button" onClick={onLogout} className="v3-btn v3-btn-bad py-3.5 px-6"><LogOut size={16} /> {t('signOut')}</button>
                    </div>
                </form>
            </section>

            <section className="v3-card p-6 sm:p-8 space-y-4">
                <h2 className="font-display font-extrabold text-xl flex items-center gap-2"><Lock size={20} style={{ color: 'var(--brand)' }} /> {t('security')}</h2>
                {pwdMsg && <div className="p-3.5 rounded-2xl text-xs font-bold v3-card-soft">{pwdMsg}</div>}
                <form onSubmit={handlePasswordChange} className="flex flex-col sm:flex-row gap-3">
                    <input type="password" minLength="6" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New Password (min 6 chars)" className="v3-input font-mono flex-1" />
                    <button type="submit" className="v3-btn v3-btn-pri px-7 shrink-0">{t('updatePassword')}</button>
                </form>
            </section>
        </div>
    );
}

export function ImagePreviewModal({ data, onClose }) {
    const handleDownload = () => {
        const a = document.createElement('a');
        a.href = data.url;
        a.download = `khasu-announcement-${Date.now()}.jpg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };
    return (
        <div className="fixed inset-0 bg-[#050917]/85 backdrop-blur-md flex items-center justify-center z-[110] p-4" onClick={onClose}>
            <div className="v3-card max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl anim-fade-up" onClick={(e) => e.stopPropagation()}>
                <div className="px-5 py-4 flex items-center justify-between gap-3" style={{ background: 'var(--navy)', color: '#FFFFFF' }}>
                    <span className="font-display font-bold text-xs uppercase tracking-wider truncate">Announcement Photo</span>
                    <div className="flex items-center gap-2 shrink-0">
                        <button onClick={handleDownload} className="v3-btn v3-btn-orange text-xs py-2 px-4"><Download size={14} /> Download</button>
                        <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15"><XCircle size={22} /></button>
                    </div>
                </div>
                <div className="p-4 flex items-center justify-center overflow-auto max-h-[76vh]" style={{ background: 'var(--bg)' }}>
                    <img src={data.url} alt="Full preview" className="max-w-full max-h-[70vh] rounded-2xl object-contain" />
                </div>
            </div>
        </div>
    );
}
