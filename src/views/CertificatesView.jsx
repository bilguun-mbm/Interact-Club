import React, { useState, useEffect, useMemo } from 'react';
import { Search, Download, Printer, Save, Award } from 'lucide-react';
import { ROLES, SECTORS, getTierIndex, isRevoked, filterCertificateActivities } from '../constants.js';
import { LiquidTabs } from '../components/LiquidUI.jsx';

export function CertificateCard({ member, hours, signers, t, tRole, tSector, tTier, lang }) {
    const approvedList = hours.filter((h) => h.userId === (member.userId || member.id) && h.status === 'Approved');
    const totalApproved = approvedList.reduce((acc, h) => acc + Number(h.amount || 0), 0);
    const safeHours = Math.max(0, totalApproved);
    const tierIdx = getTierIndex(safeHours);
    const certId = `OKIC-${new Date().getFullYear()}-${String(member.userId || member.id || '0000').slice(0, 6).toUpperCase()}`;
    const cleanActivities = filterCertificateActivities(approvedList);
    const isMn = lang === 'mn';

    const now = new Date();
    const formalDate = isMn
        ? `${now.getFullYear()} оны ${now.getMonth() + 1}-р сарын ${now.getDate()}`
        : now.toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' });

    const signerSlots = [
        { name: signers.president1 || '', title: t('certClubPres') },
        ...(signers.president2 ? [{ name: signers.president2, title: t('certCoPres') }] : []),
        { name: signers.socialWorker || '', title: t('certSocialWorker') }
    ];

    const CornerFiligree = ({ pos }) => (
        <svg className={`cert-corner ${pos}`} viewBox="0 0 40 40" fill="none" aria-hidden="true">
            <path d="M2 38V6C2 3.8 3.8 2 6 2H38" stroke="currentColor" strokeWidth="1.8" />
            <path d="M8 32V10C8 8.9 8.9 8 10 8H32" stroke="#121C42" strokeWidth="1" opacity="0.55" />
            <circle cx="8" cy="8" r="2.2" fill="currentColor" />
        </svg>
    );

    return (
        <div className="cert-sheet">
            <div className="cert-outer-frame">
                <div className="cert-band">
                    <div className="flex flex-col items-center gap-2">
                        <div className="p-1 rounded-full border-2 border-[#F59E0B] bg-white shadow-lg">
                            <img src="./logo.jpg" alt="Interact Logo" className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover" />
                        </div>
                        <div className="hidden sm:block text-[10px] font-display font-extrabold uppercase tracking-[0.22em] text-[#FBBF24] leading-relaxed mt-1">
                            ROTARY<br />SPONSORED<br />INTERACT
                        </div>
                    </div>

                    <div className="hidden sm:flex flex-col items-center gap-1.5 py-2 border-y border-white/15 w-full">
                        <span className="font-mono text-xs font-extrabold tracking-[0.2em] text-[#FF8A2B]">{now.getFullYear()}</span>
                        <span className="text-[10px] font-semibold tracking-wider text-[#CBD6F5] uppercase">
                            {isMn ? 'Орхон ХаСү' : 'Orkhon KhaSu'}
                        </span>
                    </div>

                    <div className="flex flex-col items-center gap-2">
                        <img src="./school-logo.jpg" alt="Orkhon KhaSu School" className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-contain bg-white p-1 shadow" />
                        <span className="text-[10px] font-serif italic text-[#E2E8F8] leading-snug">{t('serviceMotto')}</span>
                    </div>
                </div>

                <div className="cert-body">
                    <img src="./logo.jpg" alt="" aria-hidden="true" className="cert-watermark" />
                    <CornerFiligree pos="top-2.5 left-2.5" />
                    <CornerFiligree pos="top-2.5 right-2.5 rotate-90" />
                    <CornerFiligree pos="bottom-2.5 right-2.5 rotate-180" />
                    <CornerFiligree pos="bottom-2.5 left-2.5 -rotate-90" />

                    <div className="relative z-10">
                        <div className="font-display text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#B45309]">
                            {t('certHeader')}
                        </div>

                        <h2 className="font-serif font-bold text-3xl sm:text-4xl tracking-tight text-[#121C42] mt-2">
                            {isMn ? 'Сайн дурын үйлчилгээний батламж' : 'Certificate of Verified Service'}
                        </h2>

                        {/* Ornamental Formal Interact Divider */}
                        <div className="flex items-center justify-center gap-3 my-3" aria-hidden="true">
                            <span className="h-[1px] w-16 sm:w-24 bg-gradient-to-r from-transparent to-[#D97706]" />
                            <svg width="28" height="12" viewBox="0 0 28 12" fill="none">
                                <path d="M14 1L18 6L14 11L10 6L14 1Z" fill="#D97706" />
                                <circle cx="4" cy="6" r="1.5" fill="#121C42" />
                                <circle cx="24" cy="6" r="1.5" fill="#121C42" />
                            </svg>
                            <span className="h-[1px] w-16 sm:w-24 bg-gradient-to-l from-transparent to-[#D97706]" />
                        </div>

                        <p className="font-serif italic text-sm text-[#4A587E] mt-2">
                            {isMn ? 'Энэхүү батламжаар' : 'May it be known that'}
                        </p>

                        <div className="max-w-lg mx-auto mt-1.5 pb-2 border-b-2 border-[#121C42]/25">
                            <div className="font-serif font-extrabold text-3xl sm:text-4xl text-[#121C42] tracking-tight">
                                {member.name}
                            </div>
                        </div>

                        <p className="text-xs sm:text-sm text-[#3F507A] font-medium max-w-xl mx-auto mt-3 leading-relaxed">
                            {isMn
                                ? <>нь <strong className="text-[#121C42] font-bold">Орхон ХаСү сургуулийн Интеракт клубын</strong> идэвхтэй гишүүн болохыг баталж, олон нийтийн төлөө үнэнчээр гүйцэтгэсэн үйлчилгээг нь үнэлэв.</>
                                : <>is a member in good standing with <strong className="text-[#121C42] font-bold">The Interact Club of Orkhon KhaSu School</strong> and has faithfully completed</>
                            }
                        </p>

                        {/* Prestigious Verified Hours Plaque */}
                        <div className="inline-flex flex-wrap items-center justify-center gap-3 px-6 py-2.5 mt-4 rounded-full border border-[#D97706]/50 bg-[#FFF8EB]">
                            <span className="font-serif font-extrabold text-3xl sm:text-4xl text-[#121C42] leading-none">
                                {safeHours}
                            </span>
                            <div className="text-left">
                                <div className="font-display text-xs font-extrabold uppercase tracking-wider text-[#B45309]">
                                    {t('certVerifiedHours')}
                                </div>
                                <div className="text-[11px] font-bold text-[#3F507A]">
                                    {tTier(tierIdx)} · {tRole(member.role)} · {tSector(member.sector)}
                                    {member.schoolClass ? ` · ${member.schoolClass}` : ''}
                                </div>
                            </div>
                        </div>

                        {cleanActivities.length > 0 && (
                            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 mt-3.5 text-[11.5px] font-semibold text-[#5A678C]">
                                {cleanActivities.map((desc, i) => (
                                    <span key={i}><span className="text-[#D97706]">✦</span> {desc}</span>
                                ))}
                            </div>
                        )}

                        {/* Strictly Blank Signature Lines + Embossed Seal */}
                        <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-6 mt-7 pt-2 text-left">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-5 flex-1 w-full">
                                {signerSlots.map((slot, idx) => (
                                    <div key={idx} className="flex flex-col text-center">
                                        <div className="h-10 border-b-[1.5px] border-[#121C42]" aria-label="Blank signature line" />
                                        <div className="text-xs font-extrabold text-[#121C42] mt-1.5 min-h-[16px]">
                                            {slot.name || '\u00A0'}
                                        </div>
                                        <div className="text-[10.5px] font-semibold text-[#5A678C]">
                                            {slot.title}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="cert-seal shrink-0">
                                <b className="font-display text-[9px] uppercase tracking-wider leading-tight">{t('certVerifiedSeal')}</b>
                                <span className="text-[8px] font-bold leading-tight mt-0.5">{isMn ? 'Орхон ХаСү' : 'Orkhon KhaSu'}</span>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 mt-5 pt-2.5 border-t border-[#121C42]/10 font-mono text-[10px] text-[#6777A0]">
                            <span>{isMn ? `Огноо: ${formalDate}` : `Dated: ${formalDate}`}</span>
                            <span>No. {certId}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export function CertificatesView({ profiles, hours, profile, isPresident, isHead, certSigners, onSaveSigners, notify, lang, t, tRole, tSector, tTier }) {
    const [sectorFilter, setSectorFilter] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');

    const activePresidents = useMemo(() => (
        profiles.filter((p) => !isRevoked(p) && p.role === ROLES.PRESIDENT).map((p) => p.name)
    ), [profiles]);

    const [signerForm, setSignerForm] = useState({
        president1: certSigners.president1 || activePresidents[0] || '',
        president2: certSigners.president2 || activePresidents[1] || '',
        socialWorker: certSigners.socialWorker || ''
    });

    useEffect(() => {
        setSignerForm({
            president1: certSigners.president1 || activePresidents[0] || '',
            president2: certSigners.president2 || activePresidents[1] || '',
            socialWorker: certSigners.socialWorker || ''
        });
    }, [certSigners.president1, certSigners.president2, certSigners.socialWorker, activePresidents.join('|')]);

    const eligibleMembers = useMemo(() => {
        const activeNonPres = profiles.filter((p) => !isRevoked(p) && p.role !== ROLES.PRESIDENT);
        if (isPresident) return activeNonPres;
        if (isHead) return activeNonPres.filter((p) => p.sector === profile.sector || p.userId === profile.userId);
        return activeNonPres.filter((p) => p.userId === profile.userId || p.id === profile.id);
    }, [profiles, profile, isPresident, isHead]);

    const filteredMembers = useMemo(() => {
        const q = searchTerm.toLowerCase().trim();
        return eligibleMembers.filter((m) => {
            const matchSec = !isPresident || sectorFilter === 'All' || m.sector === sectorFilter;
            const matchQ = !q || (m.name && m.name.toLowerCase().includes(q)) || (m.schoolClass && m.schoolClass.toLowerCase().includes(q));
            return matchSec && matchQ;
        });
    }, [eligibleMembers, isPresident, sectorFilter, searchTerm]);

    const [selectedMemberId, setSelectedMemberId] = useState('');
    const selectedMember = useMemo(() => {
        if (filteredMembers.length === 0) return null;
        return filteredMembers.find((m) => (m.userId || m.id) === selectedMemberId) || filteredMembers[0];
    }, [filteredMembers, selectedMemberId]);

    const handlePrintSingle = () => {
        document.body.classList.remove('printing-bulk');
        window.print();
    };

    const handlePrintAllBulk = () => {
        if (filteredMembers.length === 0) return;
        document.body.classList.add('printing-bulk');
        setTimeout(() => {
            window.print();
            setTimeout(() => document.body.classList.remove('printing-bulk'), 600);
        }, 120);
    };

    const getImageDataUrl = (src) => new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            try {
                const c = document.createElement('canvas');
                c.width = img.naturalWidth;
                c.height = img.naturalHeight;
                c.getContext('2d').drawImage(img, 0, 0);
                resolve(c.toDataURL('image/jpeg', 0.9));
            } catch { resolve(src); }
        };
        img.onerror = () => resolve(src);
        img.src = src;
    });

    const buildStandaloneHtml = (membersList, logoSrc, schoolLogoSrc) => {
        const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        const isMn = lang === 'mn';
        const now = new Date();
        const formalDate = isMn
            ? `${now.getFullYear()} оны ${now.getMonth() + 1}-р сарын ${now.getDate()}`
            : now.toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' });
        const signerSlots = [
            { name: signerForm.president1 || '', title: t('certClubPres') },
            ...(signerForm.president2 ? [{ name: signerForm.president2, title: t('certCoPres') }] : []),
            { name: signerForm.socialWorker || '', title: t('certSocialWorker') }
        ];
        const cardsHtml = membersList.map((member) => {
            const approvedList = hours.filter((h) => h.userId === (member.userId || member.id) && h.status === 'Approved');
            const safeHours = Math.max(0, approvedList.reduce((acc, h) => acc + Number(h.amount || 0), 0));
            const certId = `OKIC-${now.getFullYear()}-${String(member.userId || member.id || '0000').slice(0, 6).toUpperCase()}`;
            const cleanActs = filterCertificateActivities(approvedList);
            const actsHtml = cleanActs.length > 0
                ? `<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px 16px;margin-top:14px;font-size:11.5px;color:#5A678C;font-weight:600">${cleanActs.map((txt) => `<span><span style="color:#D97706">✦</span> ${esc(txt)}</span>`).join('')}</div>`
                : '';
            const sigs = signerSlots.map((slot) => `
                <div style="flex:1;min-width:130px;text-align:center">
                    <div style="height:40px;border-bottom:1.5px solid #121C42"></div>
                    <div style="font-weight:800;font-size:12px;color:#121C42;margin-top:6px;min-height:16px">${esc(slot.name) || '&nbsp;'}</div>
                    <div style="font-size:10.5px;color:#5A678C;font-weight:600">${esc(slot.title)}</div>
                </div>`).join('');
            return `
            <div class="page">
                <div class="cert-wrap">
                    <div class="cert">
                        <div class="band">
                            <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
                                <div style="padding:4px;border-radius:50%;border:2px solid #F59E0B;background:#fff">
                                    <img src="${logoSrc}" alt="Interact Logo" style="width:76px;height:76px;border-radius:50%;object-fit:cover;display:block"/>
                                </div>
                                <div style="font-weight:800;font-size:10px;letter-spacing:.2em;color:#FBBF24;line-height:1.6">ROTARY<br/>SPONSORED<br/>INTERACT</div>
                            </div>
                            <div style="border-top:1px solid rgba(255,255,255,.15);border-bottom:1px solid rgba(255,255,255,.15);padding:8px 0;width:100%">
                                <div style="font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:800;letter-spacing:.2em;color:#FF8A2B">${now.getFullYear()}</div>
                                <div style="font-size:10px;color:#CBD6F5;font-weight:600;text-transform:uppercase;margin-top:2px">${isMn ? 'Орхон ХаСү' : 'Orkhon KhaSu'}</div>
                            </div>
                            <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
                                <img src="${schoolLogoSrc}" alt="School Logo" style="width:46px;height:46px;border-radius:10px;background:#fff;padding:4px;object-fit:contain"/>
                                <div style="font-family:'Playfair Display',serif;font-style:italic;font-size:10.5px;color:#E2E8F8">${esc(t('serviceMotto'))}</div>
                            </div>
                        </div>
                        <div class="body">
                            <img src="${logoSrc}" alt="" class="wm"/>
                            <div style="position:relative;z-index:2">
                                <div style="font-size:10px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:#B45309">${esc(t('certHeader'))}</div>
                                <h1 style="margin:8px 0 0;font-family:'Playfair Display',Georgia,serif;font-size:32px;font-weight:700;color:#121C42">${esc(isMn ? 'Сайн дурын үйлчилгээний батламж' : 'Certificate of Verified Service')}</h1>
                                <div style="margin:10px auto;width:180px;height:2px;background:linear-gradient(90deg,transparent,#D97706,transparent)"></div>
                                <p style="margin:10px 0 4px;font-family:'Playfair Display',Georgia,serif;font-style:italic;font-size:14px;color:#4A587E">${esc(isMn ? 'Энэхүү батламжаар' : 'May it be known that')}</p>
                                <div style="max-width:460px;margin:4px auto 0;padding-bottom:6px;border-bottom:2px solid rgba(18,28,66,.22);font-family:'Playfair Display',Georgia,serif;font-size:34px;font-weight:800;color:#121C42">${esc(member.name)}</div>
                                <p style="margin:12px auto 0;max-width:540px;font-size:13px;color:#3F507A;line-height:1.5">${isMn ? 'нь <strong style="color:#121C42">Орхон ХаСү сургуулийн Интеракт клубын</strong> идэвхтэй гишүүн болохыг баталж, олон нийтийн төлөө үнэнчээр гүйцэтгэсэн үйлчилгээг нь үнэлэв.' : 'is a member in good standing with <strong style="color:#121C42">The Interact Club of Orkhon KhaSu School</strong> and has faithfully completed'}</p>
                                <div style="display:inline-flex;align-items:center;gap:12px;padding:10px 24px;margin-top:14px;border-radius:999px;border:1px solid rgba(217,119,6,.5);background:#FFF8EB">
                                    <span style="font-family:'Playfair Display',Georgia,serif;font-size:34px;font-weight:800;color:#121C42;line-height:1">${safeHours}</span>
                                    <div style="text-align:left">
                                        <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:#B45309">${esc(t('certVerifiedHours'))}</div>
                                        <div style="font-size:11px;font-weight:700;color:#3F507A">${esc(tTier(getTierIndex(safeHours)))} · ${esc(tRole(member.role))} · ${esc(tSector(member.sector))}${member.schoolClass ? ' · ' + esc(member.schoolClass) : ''}</div>
                                    </div>
                                </div>
                                ${actsHtml}
                                <div style="display:flex;align-items:flex-end;gap:24px;margin-top:26px">
                                    <div style="display:flex;gap:20px;flex:1">${sigs}</div>
                                    <div class="seal"><b>${esc(t('certVerifiedSeal'))}</b><span>${isMn ? 'Орхон ХаСү' : 'Orkhon KhaSu'}</span></div>
                                </div>
                                <div style="display:flex;justify-content:space-between;margin-top:18px;padding-top:10px;border-top:1px solid rgba(18,28,66,.1);font-family:'JetBrains Mono',monospace;font-size:10px;color:#6777A0">
                                    <span>${esc(isMn ? `Огноо: ${formalDate}` : `Dated: ${formalDate}`)}</span>
                                    <span>No. ${certId}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>`;
        }).join('');

        return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="UTF-8"><title>Interact Club Certificates (${membersList.length})</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&family=JetBrains+Mono:wght@600&family=Montserrat:wght@700;800;900&family=Playfair+Display:ital,wght@0,600;0,700;0,800;1,600&display=swap&subset=cyrillic,cyrillic-ext,latin" rel="stylesheet">
        <style>
            @page { size: landscape; margin: 10mm; }
            body { margin: 0; padding: 24px; background: #EEF3FB; font-family: 'Inter', sans-serif; }
            .toolbar { max-width: 980px; margin: 0 auto 20px; display: flex; justify-content: space-between; align-items: center; }
            .btn { background: #F97316; color: #fff; border: 0; border-radius: 999px; padding: 12px 24px; font-weight: 800; cursor: pointer; font-family: 'Montserrat', sans-serif; }
            .page { max-width: 980px; margin: 0 auto 28px; page-break-after: always; break-after: page; }
            .page:last-child { page-break-after: auto; break-after: auto; }
            .cert-wrap { background: #FFFEFA; padding: 14px; border-radius: 14px; border: 1px solid #C8D4EA; }
            .cert { display: grid; grid-template-columns: 180px 1fr; border: 3px solid #121C42; outline: 1.5px solid #D97706; outline-offset: -7px; background: linear-gradient(180deg,#FFFEFA,#FBF8F1); overflow: hidden; }
            .band { background: linear-gradient(180deg,#0B1538,#1F2E75 50%,#0F1A42); color: #fff; padding: 26px 16px; border-right: 4px solid #D97706; box-shadow: inset -3px 0 0 #F97316, inset -5px 0 0 #121C42; display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center; }
            .body { position: relative; padding: 32px 38px 24px; text-align: center; overflow: hidden; }
            .wm { position: absolute; top: 50%; left: 50%; width: 280px; height: 280px; transform: translate(-50%,-50%); opacity: .045; filter: grayscale(100%); pointer-events: none; }
            .seal { width: 80px; height: 80px; border-radius: 50%; background: radial-gradient(circle at 30% 30%,#FBBF24,#F59E0B 45%,#D97706); color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; box-shadow: inset 0 0 0 4px #D97706, inset 0 0 0 6px rgba(255,255,255,.85); transform: rotate(-6deg); font-size: 9px; font-weight: 800; flex-shrink: 0; }
            @media print { body { background: #fff; padding: 0; } .toolbar { display: none; } .cert-wrap { border-radius: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
        </style></head><body>
        <div class="toolbar"><strong>Orkhon KhaSu Interact Club — ${membersList.length} Certificate(s)</strong><button class="btn" onclick="window.print()">Print / Save All as PDF</button></div>
        ${cardsHtml}</body></html>`;
    };

    const handleDownloadFile = async (membersList, filename) => {
        const [logoSrc, schoolLogoSrc] = await Promise.all([
            getImageDataUrl('./logo.jpg'),
            getImageDataUrl('./school-logo.jpg')
        ]);
        const html = buildStandaloneHtml(membersList, logoSrc, schoolLogoSrc);
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        notify(lang === 'mn' ? 'Гэрчилгээ татагдлаа!' : 'Certificate file downloaded!');
    };

    const sectorFilterOptions = [
        { value: 'All', label: t('all') },
        ...SECTORS.filter((s) => s !== 'Global').map((s) => ({ value: s, label: tSector(s) }))
    ];

    return (
        <div className="space-y-7 anim-fade-up">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div>
                    <div className="font-display text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--orange)' }}>{t('certsEyebrow')}</div>
                    <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mt-0.5">{t('certsTitle')}</h1>
                    <p className="text-sm font-medium mt-1" style={{ color: 'var(--muted)' }}>
                        {isPresident ? t('certsPresidentSub') : isHead ? t('certsHeadSub') : t('certsMemberSub')}
                    </p>
                </div>

                {isPresident && filteredMembers.length > 0 && (
                    <div className="flex flex-wrap gap-2.5 shrink-0">
                        <button onClick={handlePrintAllBulk} className="v3-btn v3-btn-orange text-xs py-3 px-5">
                            <Printer size={15} /> {t('printAllPdf')} ({filteredMembers.length})
                        </button>
                        <button
                            onClick={() => handleDownloadFile(filteredMembers, `KhaSu-Interact-All-Certificates-${new Date().getFullYear()}.html`)}
                            className="v3-btn v3-btn-pri text-xs py-3 px-5"
                        >
                            <Download size={15} /> {t('downloadAllFile')}
                        </button>
                    </div>
                )}
            </div>

            {(isPresident || isHead) && (
                <section className="v3-card p-5 sm:p-6 space-y-3">
                    <div className="text-xs font-display font-extrabold uppercase tracking-wider" style={{ color: 'var(--brand)' }}>
                        {t('signerNamesTitle')}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                        <div className="min-w-0">
                            <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>{t('pres1Name')}</label>
                            <input
                                type="text"
                                value={signerForm.president1}
                                onChange={(e) => setSignerForm({ ...signerForm, president1: e.target.value })}
                                placeholder="President 1"
                                className="v3-input py-2 text-xs"
                            />
                        </div>
                        <div className="min-w-0">
                            <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>{t('pres2Name')}</label>
                            <input
                                type="text"
                                value={signerForm.president2}
                                onChange={(e) => setSignerForm({ ...signerForm, president2: e.target.value })}
                                placeholder="President 2"
                                className="v3-input py-2 text-xs"
                            />
                        </div>
                        <div className="min-w-0">
                            <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--muted)' }}>{t('socialWorkerName')}</label>
                            <input
                                type="text"
                                value={signerForm.socialWorker}
                                onChange={(e) => setSignerForm({ ...signerForm, socialWorker: e.target.value })}
                                placeholder={lang === 'mn' ? 'Нийгмийн ажилтны нэр' : 'Social Worker Name'}
                                className="v3-input py-2 text-xs"
                            />
                        </div>
                        <button onClick={() => onSaveSigners(signerForm)} className="v3-btn v3-btn-pri py-2.5 text-xs">
                            <Save size={14} /> {t('saveSigners')}
                        </button>
                    </div>
                </section>
            )}

            {(isPresident || isHead) && (
                <section className="v3-card p-5 space-y-4">
                    <div className="flex flex-col gap-3">
                        <div className="relative w-full">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2" size={16} style={{ color: 'var(--faint)' }} />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder={t('searchMembersPh')}
                                className="v3-input pl-10 py-2 text-xs w-full"
                            />
                        </div>
                        {isPresident && (
                            <div className="w-full overflow-x-auto no-scrollbar">
                                <LiquidTabs options={sectorFilterOptions} value={sectorFilter} onChange={setSectorFilter} size="sm" variant="orange" />
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto v3-scroll">
                        {filteredMembers.map((m) => {
                            const mId = m.userId || m.id;
                            const isSel = selectedMember && (selectedMember.userId || selectedMember.id) === mId;
                            const hrs = hours.filter((h) => h.userId === mId && h.status === 'Approved').reduce((a, b) => a + Number(b.amount || 0), 0);
                            return (
                                <button
                                    key={mId}
                                    onClick={() => setSelectedMemberId(mId)}
                                    className="px-3.5 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
                                    style={{
                                        background: isSel ? 'var(--navy)' : 'var(--surface2)',
                                        color: isSel ? '#FFFFFF' : 'var(--ink)'
                                    }}
                                >
                                    <span>{m.name}</span>
                                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: isSel ? '#F97316' : 'var(--surface-solid)', color: isSel ? '#FFFFFF' : 'var(--muted)' }}>
                                        {hrs}h
                                    </span>
                                </button>
                            );
                        })}
                        {filteredMembers.length === 0 && (
                            <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>{t('certNoEligible')}</p>
                        )}
                    </div>
                </section>
            )}

            {selectedMember ? (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="font-display font-extrabold text-sm">
                            {selectedMember.name} <span className="font-normal text-xs" style={{ color: 'var(--muted)' }}>· {tSector(selectedMember.sector)}</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <button
                                onClick={() => handleDownloadFile([selectedMember], `Certificate-${selectedMember.name.replace(/\s+/g, '_')}.html`)}
                                className="v3-btn text-xs"
                            >
                                <Download size={14} /> {t('downloadHtml')}
                            </button>
                            <button onClick={handlePrintSingle} className="v3-btn v3-btn-orange text-xs">
                                <Printer size={14} /> {t('printSingle')}
                            </button>
                        </div>
                    </div>

                    <div id="singleCertPrintRoot">
                        <CertificateCard
                            member={selectedMember}
                            hours={hours}
                            signers={signerForm}
                            t={t}
                            tRole={tRole}
                            tSector={tSector}
                            tTier={tTier}
                            lang={lang}
                        />
                    </div>
                </div>
            ) : (
                <div className="v3-card p-10 text-center text-sm font-semibold" style={{ color: 'var(--muted)' }}>
                    {t('certNoEligible')}
                </div>
            )}

            {isPresident && (
                <div id="bulkCertPrintRoot" aria-hidden="true">
                    {filteredMembers.map((member) => (
                        <div key={member.userId || member.id} className="cert-page-item">
                            <CertificateCard
                                member={member}
                                hours={hours}
                                signers={signerForm}
                                t={t}
                                tRole={tRole}
                                tSector={tSector}
                                tTier={tTier}
                                lang={lang}
                            />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
