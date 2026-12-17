export const ROLES = {
    PRESIDENT: 'President',
    HEAD_FINANCE: 'Head of Finance & Marketing',
    HEAD_EVENTS: 'Head of Events & Operations',
    HEAD_COMMUNITY: 'Head of Community & Partnership',
    HEAD_MEDIA: 'Head of Creative & Media',
    MEMBER: 'Member'
};

export const SECTORS = [
    'Finance & Marketing',
    'Events & Operations',
    'Community & Partnership',
    'Creative & Media',
    'Global'
];

export const SECTOR_META = {
    'Finance & Marketing': {
        color: '#F97316',
        textOnSolid: '#FFFFFF',
        descEn: 'Fundraising campaigns, club treasury, sponsorship outreach & budgeting.',
        descMn: 'Хандив босгох, санхүүгийн удирдлага, ивээн тэтгэгчдийн харилцаа.'
    },
    'Events & Operations': {
        color: '#2B2D83',
        textOnSolid: '#FFFFFF',
        descEn: 'Logistics, school-wide events, volunteer coordination & schedules.',
        descMn: 'Үйл ажиллагаа зохион байгуулалт, логистик, сайн дурын хуваарь.'
    },
    'Community & Partnership': {
        color: '#15803D',
        textOnSolid: '#FFFFFF',
        descEn: 'Local outreach, charity drives, Rotary & partner school collaborations.',
        descMn: 'Олон нийтийн тусламж, сайн үйлсийн аян, Ротари түншлэл.'
    },
    'Creative & Media': {
        color: '#1D4ED8',
        textOnSolid: '#FFFFFF',
        descEn: 'Photography, visual design, social media storytelling & club press.',
        descMn: 'Гэрэл зураг, график дизайн, сошиал медиа болон клубын хэвлэл.'
    },
    'Global': {
        color: '#121C42',
        textOnSolid: '#FFFFFF',
        descEn: 'Executive leadership overseeing all divisions of Orkhon KhaSu Interact.',
        descMn: 'Орхон ХаСү Интеракт клубын бүх салбарыг удирдах зөвлөл.'
    }
};

export const TIERS = [
    { nameEn: 'Novice Interactor', nameMn: 'Шинэ гишүүн', min: 0 },
    { nameEn: 'Active Change Maker', nameMn: 'Идэвхтэй сайн дурын ажилтан', min: 10 },
    { nameEn: 'Community Leader', nameMn: 'Олон нийтийн манлайлагч', min: 25 },
    { nameEn: 'Rotary Ambassador', nameMn: 'Ротари элч', min: 50 }
];

export const MEMBER_THEME_COLORS = [
    { hex: '#2B2D83', name: 'Royal Navy' },
    { hex: '#F97316', name: 'Interact Orange' },
    { hex: '#059669', name: 'Emerald' },
    { hex: '#DC2626', name: 'Crimson' },
    { hex: '#7C3AED', name: 'Royal Violet' },
    { hex: '#0D9488', name: 'Ocean Teal' },
    { hex: '#E11D48', name: 'Rose' },
    { hex: '#D97706', name: 'Amber Gold' },
    { hex: '#0284C7', name: 'Sky Azure' },
    { hex: '#4F46E5', name: 'Indigo' }
];

export const getMemberAccent = (member) => {
    if (member && typeof member.themeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(member.themeColor)) {
        return member.themeColor;
    }
    return (SECTOR_META[member?.sector] || SECTOR_META.Global).color;
};

export const isValidLatinFullName = (raw) => {
    const trimmed = String(raw || '').trim().replace(/\s+/g, ' ');
    if (!trimmed || /[\u0400-\u04FF]/.test(trimmed)) return false;
    return /^[A-Za-z][A-Za-z'-]*(?:\s+[A-Za-z][A-Za-z'-]*)+$/.test(trimmed);
};

export const SCHOOL_EMAIL_DOMAIN = '@orkhonschool.edu.mn';

export const formatSchoolEmail = (raw) => {
    const cleaned = String(raw || '').trim().toLowerCase();
    if (!cleaned) return '';
    if (cleaned.includes('@')) return cleaned;
    return `${cleaned}${SCHOOL_EMAIL_DOMAIN}`;
};

export const normalizeSocialUrl = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (s.startsWith('@')) return `https://instagram.com/${s.slice(1)}`;
    if (/^(www\.)?(instagram\.com|instagr\.am|facebook\.com|fb\.com|m\.facebook\.com)\//i.test(s)) {
        return `https://${s}`;
    }
    return `https://instagram.com/${s}`;
};

export const TRANSLATIONS = {
    en: {
        clubName: 'Orkhon KhaSu Interact',
        clubShort: 'KhaSu Interact',
        schoolSub: 'Orkhon KhaSu School · Rotary International',
        serviceMotto: 'Service Above Self',
        heroHeadline1: 'ORKHON KHASU',
        heroHeadline2: 'INTERACT',
        heroHeadline3: 'CLUB',
        heroLede: 'One unified portal for student volunteers, service hours, attendance, event recruitment, announcements, and verified Rotary certificates.',
        signIn: 'Sign In',
        register: 'Register',
        joinClub: 'Join Club',
        memberPortal: 'Member Portal',
        joinInteract: 'Join Interact Club',
        signInSub: 'Sign in with your @orkhonschool.edu.mn account.',
        registerSub: 'Create your club profile using your school email.',
        fullName: 'Full Name',
        schoolEmail: 'School Email (@orkhonschool.edu.mn)',
        password: 'Password',
        phone: 'Phone Number',
        schoolClass: 'Class',
        role: 'Role',
        sector: 'Sector',
        rememberEmail: 'Remember my school email',
        enterPortal: 'Enter Portal →',
        createAccount: 'Create Account →',
        processing: 'Processing...',
        connecting: 'Connecting to Interact Hub...',
        portalNav: 'Club Portal',
        navHome: 'Home',
        navEvents: 'Events & Pitches',
        navService: 'My Service',
        navCerts: 'Certificates',
        navMembers: 'Members',
        navSupport: 'Reports & Feedback',
        navAdmin: 'Administration',
        navProfile: 'My Profile',
        mHome: 'Home',
        mEvents: 'Events',
        mService: 'Service',
        mCerts: 'Certs',
        mMembers: 'Members',
        mSupport: 'Reports',
        mAdmin: 'Admin',
        treasury: 'Treasury',
        signOut: 'Sign Out',
        hello: 'Hello',
        clubPulse: 'Club Command Pulse',
        yourImpact: 'Your Service Impact',
        clubHrs: 'club hrs',
        approvedHrs: 'approved hrs',
        personal: 'Personal',
        toNextTier: 'hrs to',
        maxTier: 'Max tier reached!',
        activeMembers: 'Active Members',
        clubEvents: 'club events',
        clickManage: 'Click to manage →',
        pendingHoursTitle: 'Pending Volunteer Hours',
        actionRequired: 'Action Required',
        approve: 'Approve',
        announcements: 'Announcements',
        clubFeed: 'Club Feed',
        posts: 'posts',
        postAnnouncement: 'Post Announcement',
        attachPhoto: 'Attach Photo',
        comments: 'Comments',
        writeComment: 'Write a comment...',
        post: 'Post',
        noAnnouncements: 'No announcements posted yet.',
        hallOfImpact: 'Hall of Impact',
        topVolunteers: 'Top Volunteers',
        noApprovedHours: 'No approved volunteer hours yet.',
        redZoneAlert: 'RED ZONE Alert',
        redZoneMembersIn: 'member(s) have 3+ unexcused absences requiring President decision.',
        pendingExcusesBanner: 'pending excuse request(s) awaiting President review.',
        openAttendance: 'Open Attendance →',
        scheduleSub: 'Schedule & Recruitment',
        timelineRoles: 'Timeline & Roles',
        pitchIdea: 'Pitch an Idea',
        reviewPitches: 'Review Pitches',
        academicTimeline: 'Academic Year Timeline',
        eventsCount: 'events',
        noEvents: 'No upcoming events scheduled yet.',
        viewRoles: 'View Roles',
        publishEvent: 'Publish Official Event',
        presidentAction: 'President Action',
        officerAction: 'Officer Action',
        postRole: 'Post Recruitment Role',
        addCalendar: 'Add to Calendar',
        personalHub: 'Personal Hub',
        logHours: 'Log Hours',
        attendanceExcuses: 'Attendance & Excuses',
        reminders: 'Reminders',
        submitHours: 'Submit Hours',
        pendingApprovals: 'Pending Approvals',
        myHistory: 'My Service History',
        noHoursLogged: 'No hours logged yet.',
        addReminder: 'Add Private Reminder',
        reminderNote: 'Private reminders appear only to you and sync automatically with your Home calendar.',
        mySchedule: 'My Schedule',
        noReminders: 'No personal reminders set.',
        myAttendanceTitle: 'My Attendance Record',
        present: 'Present',
        absent: 'Absent',
        excused: 'Excused',
        unmarked: 'Unmarked',
        unexcusedAbsences: 'Unexcused Absences',
        redZoneWarning2: 'Warning: You have 2 unexcused absences. One more unexcused absence places you in the RED ZONE.',
        redZoneMemberBanner: 'RED ZONE: You have 3 or more unexcused absences. The Presidents are reviewing your membership status.',
        submitExcuseTitle: 'Send Excuse Permission',
        submitExcuseSub: 'If a President accepts your excuse, you will be marked Excused automatically. Declined requests stay silent unless an officer marks your attendance.',
        selectMeeting: 'Select Meeting',
        otherMeeting: 'Other / Upcoming Date',
        meetingTitleLabel: 'Meeting Name',
        meetingDateLabel: 'Meeting Date',
        excuseReason: 'Reason for Absence',
        sendExcuse: 'Submit Excuse Permission',
        myExcuses: 'My Excuse Requests',
        noExcuses: 'No excuse requests submitted yet.',
        pending: 'Pending',
        accepted: 'Accepted',
        declined: 'Declined',
        certsEyebrow: 'Verified Recognition',
        certsTitle: 'Service Certificates',
        certsPresidentSub: 'Access all non-President members across the club. Presidents do not receive personal certificates.',
        certsHeadSub: 'View and print your certificate as well as all members in your sector.',
        certsMemberSub: 'Download or print your verified Interact Club service certificate.',
        signerNamesTitle: 'Certificate Signer Names (Signature lines stay blank for physical signing)',
        pres1Name: 'President 1 Name',
        pres2Name: 'President 2 Name (optional)',
        socialWorkerName: 'Social Worker Name',
        saveSigners: 'Save Names',
        printSingle: 'Print / Save PDF',
        downloadHtml: 'Download File',
        printAllPdf: 'Print / Save All in 1 PDF',
        downloadAllFile: 'Download All (1 File)',
        selectMemberCert: 'Select Member',
        certHeader: 'Interact Club of Orkhon KhaSu School · Rotary International',
        certMainTitle: 'Certificate of Verified Service',
        certCertifies: 'This certifies that',
        certCompleted: 'has completed',
        certVerifiedHours: 'verified hours',
        certClubPres: 'Club President',
        certCoPres: 'Club President',
        certSocialWorker: 'Social Worker',
        certVerifiedSeal: 'Verified',
        certNoEligible: 'No eligible non-President members found for this filter.',
        directorySub: 'Directory & Sectors',
        clubMembers: 'Club Members',
        searchMembersPh: 'Search by name, nickname, or class...',
        all: 'All',
        communityPortal: 'Community & Portal',
        reportMisconduct: 'Report Misconduct',
        reportWarning: 'WARNING: Reports are NOT anonymous. Misuse may result in penalties. Reports go directly to the Presidents.',
        submitReport: 'Submit Official Report',
        devFeedback: 'Dev Feedback',
        devFeedbackSub: 'Share bugs, suggestions, or feature ideas directly with the dev team.',
        sendDevelopers: 'Send to Developers',
        officerCommand: 'Officer Command',
        tabAttendance: 'Attendance & Red Zone',
        tabRoster: 'Club Roster',
        tabReports: 'Official Reports',
        tabTreasury: 'Treasury',
        createMeeting: 'Create Meeting Session',
        meetingTitlePh: 'e.g. Weekly General Meeting #4',
        scopeAll: 'All Club (Global)',
        createMeetingBtn: 'Create Meeting',
        meetingsList: 'Meetings (Click to Record / Edit Attendance)',
        noMeetings: 'No meetings created yet. Create one above to record attendance.',
        attendanceSheet: 'Attendance Sheet (Editable Anytime)',
        excuseQueue: 'Excuse Permission Requests',
        acceptExcuse: 'Accept & Mark Excused',
        declineExcuse: 'Decline (Silent)',
        noPendingExcuses: 'No pending excuse requests.',
        redZonePanel: 'RED ZONE Members (3+ Unexcused Absences)',
        redZoneEmpty: 'No members are currently in the Red Zone.',
        excuseFromRedZone: 'Excuse All (Clear Red Zone)',
        excuseOne: 'Excuse',
        revokeAccess: 'Revoke Access',
        purgeNoTrace: 'Purge (No Trace)',
        editProfile: 'Edit Profile',
        saveProfile: 'Save Profile',
        security: 'Security',
        updatePassword: 'Update Password',
        totalReserve: 'Total Club Reserve',
        accessRevoked: 'Access Revoked',
        accessRevokedDesc: 'Your membership status has been revoked by club administration.'
    },
    mn: {
        clubName: 'Орхон ХаСү Интеракт',
        clubShort: 'ХаСү Интеракт',
        schoolSub: 'Орхон ХаСү сургууль · Олон улсын Ротари',
        serviceMotto: 'Өөрөөсөө илүү бусдын төлөө',
        heroHeadline1: 'ОРХОН ХАСҮ',
        heroHeadline2: 'ИНТЕРАКТ',
        heroHeadline3: 'КЛУБ',
        heroLede: 'Сайн дурын ажил, үйлчилгээний цаг, хурлын ирц, арга хэмжээний бүртгэл, зарлал болон баталгаажсан гэрчилгээний нэгдсэн систем.',
        signIn: 'Нэвтрэх',
        register: 'Бүртгүүлэх',
        joinClub: 'Элсэх',
        memberPortal: 'Гишүүдийн портал',
        joinInteract: 'Клубт бүртгүүлэх',
        signInSub: '@orkhonschool.edu.mn хаягаараа нэвтэрнэ үү.',
        registerSub: 'Сургуулийн и-мэйлээр гишүүний бүртгэл үүсгэнэ үү.',
        fullName: 'Овог нэр',
        schoolEmail: 'Сургуулийн и-мэйл (@orkhonschool.edu.mn)',
        password: 'Нууц үг',
        phone: 'Утасны дугаар',
        schoolClass: 'Анги',
        role: 'Албан тушаал',
        sector: 'Салбар хороо',
        rememberEmail: 'И-мэйл хаягийг сануулах',
        enterPortal: 'Нэвтрэх →',
        createAccount: 'Бүртгэл үүсгэх →',
        processing: 'Түр хүлээнэ үү...',
        connecting: 'Интеракт системтэй холбогдож байна...',
        portalNav: 'Клубын цэс',
        navHome: 'Үндсэн',
        navEvents: 'Үйл ажиллагаа',
        navService: 'Миний үйлчилгээ',
        navCerts: 'Гэрчилгээ',
        navMembers: 'Гишүүд',
        navSupport: 'Өргөдөл ба Санал',
        navAdmin: 'Удирдлага',
        navProfile: 'Өөрийн профайл',
        mHome: 'Үндсэн',
        mEvents: 'Арга хэмжээ',
        mService: 'Үйлчилгээ',
        mCerts: 'Гэрчилгээ',
        mMembers: 'Гишүүд',
        mSupport: 'Өргөдөл',
        mAdmin: 'Удирдлага',
        treasury: 'Санхүү',
        signOut: 'Гарах',
        hello: 'Сайн байна уу',
        clubPulse: 'Клубын удирдлагын самбар',
        yourImpact: 'Таны сайн дурын хувь нэмэр',
        clubHrs: 'нийт цаг',
        approvedHrs: 'батлагдсан цаг',
        personal: 'Өөрийн',
        toNextTier: 'цаг дутуу:',
        maxTier: 'Дээд түвшинд хүрлээ!',
        activeMembers: 'Идэвхтэй гишүүд',
        clubEvents: 'арга хэмжээ',
        clickManage: 'Удирдах бол дарна уу →',
        pendingHoursTitle: 'Батлагдаагүй үйлчилгээний цаг',
        actionRequired: 'Шалгах шаардлагатай',
        approve: 'Батлах',
        announcements: 'Зарлал ба Мэдээ',
        clubFeed: 'Клубын мэдээ',
        posts: 'нийтлэл',
        postAnnouncement: 'Зарлал нийтлэх',
        attachPhoto: 'Зураг хавсаргах',
        comments: 'Сэтгэгдэл',
        writeComment: 'Сэтгэгдэл бичих...',
        post: 'Илгээх',
        noAnnouncements: 'Одоогоор зарлал нийтлэгдээгүй байна.',
        hallOfImpact: 'Шилдэг сайн дурынхан',
        topVolunteers: 'Тэргүүлэгчид',
        noApprovedHours: 'Одоогоор батлагдсан цаг байхгүй.',
        redZoneAlert: 'УЛААН БҮС анхааруулга',
        redZoneMembersIn: 'гишүүн 3 ба түүнээс дээш удаа шалтгаангүй тасалсан байна.',
        pendingExcusesBanner: 'чөлөөний хүсэлт Ерөнхийлөгчийн шийдвэрийг хүлээж байна.',
        openAttendance: 'Ирц харах →',
        scheduleSub: 'Хуваарь ба Бүртгэл',
        timelineRoles: 'Хуваарь ба Үүрэг',
        pitchIdea: 'Санаа дэвшүүлэх',
        reviewPitches: 'Санаанууд шалгах',
        academicTimeline: 'Хичээлийн жилийн хуваарь',
        eventsCount: 'арга хэмжээ',
        noEvents: 'Одоогоор төлөвлөгдсөн арга хэмжээ алга.',
        viewRoles: 'Үүрэг харах',
        publishEvent: 'Албан ёсны арга хэмжээ нэмэх',
        presidentAction: 'Ерөнхийлөгчийн үйлдэл',
        officerAction: 'Ахлагчийн үйлдэл',
        postRole: 'Сайн дурын үүрэг зарлах',
        addCalendar: 'Хуанлид нэмэх',
        personalHub: 'Хувийн хэсэг',
        logHours: 'Цаг бүртгэх',
        attendanceExcuses: 'Ирц ба Чөлөө',
        reminders: 'Сануулга',
        submitHours: 'Цаг илгээх',
        pendingApprovals: 'Хүлээгдэж буй цаг',
        myHistory: 'Миний үйлчилгээний түүх',
        noHoursLogged: 'Одоогоор цаг бүртгүүлээгүй байна.',
        addReminder: 'Хувийн сануулга нэмэх',
        reminderNote: 'Хувийн сануулга зөвхөн танд харагдах бөгөөд Үндсэн хуанлитай автоматаар холбогдоно.',
        mySchedule: 'Миний төлөвлөгөө',
        noReminders: 'Сануулга нэмээгүй байна.',
        myAttendanceTitle: 'Миний хурлын ирц',
        present: 'Ирсэн',
        absent: 'Тасалсан',
        excused: 'Чөлөөтэй',
        unmarked: 'Тэмдэглээгүй',
        unexcusedAbsences: 'Шалтгаангүй таслалт',
        redZoneWarning2: 'Анхааруулга: Та 2 удаа шалтгаангүй тасалсан байна. Дахин 1 удаа тасалбал УЛААН БҮС-д орно.',
        redZoneMemberBanner: 'УЛААН БҮС: Та 3 буюу түүнээс дээш удаа шалтгаангүй тасалсан тул Ерөнхийлөгчид хяналтад авлаа.',
        submitExcuseTitle: 'Чөлөөний хүсэлт илгээх',
        submitExcuseSub: 'Ерөнхийлөгч зөвшөөрвөл ирцэд автоматаар Чөлөөтэй гэж тэмдэглэгдэнэ. Татгалзвал удирдлага гараар тэмдэглэх хүртэл ирц өөрчлөгдөхгүй.',
        selectMeeting: 'Хурал сонгох',
        otherMeeting: 'Бусад / Удахгүй болох өдөр',
        meetingTitleLabel: 'Хурлын нэр',
        meetingDateLabel: 'Хурлын огноо',
        excuseReason: 'Чөлөө авах шалтгаан',
        sendExcuse: 'Чөлөөний хүсэлт илгээх',
        myExcuses: 'Миний илгээсэн чөлөөнүүд',
        noExcuses: 'Чөлөөний хүсэлт илгээгээгүй байна.',
        pending: 'Хүлээгдэж буй',
        accepted: 'Зөвшөөрсөн',
        declined: 'Татгалзсан',
        certsEyebrow: 'Баталгаажсан тодорхойлолт',
        certsTitle: 'Үйлчилгээний гэрчилгээ',
        certsPresidentSub: 'Ерөнхийлөгчдөөс бусад бүх гишүүдийн гэрчилгээг харах, татах болон нэг дор хэвлэх.',
        certsHeadSub: 'Өөрийн болон өөрийн салбарын бүх гишүүдийн гэрчилгээг харах, хэвлэх.',
        certsMemberSub: 'Өөрийн баталгаажсан сайн дурын үйлчилгээний гэрчилгээг татах эсвэл хэвлэх.',
        signerNamesTitle: 'Гарын үсэг зурах албан тушаалтнуудын нэрс (Гарын үсгийн зай хоосон үлдэнэ)',
        pres1Name: 'Ерөнхийлөгч 1-ийн нэр',
        pres2Name: 'Ерөнхийлөгч 2-ын нэр (заавал биш)',
        socialWorkerName: 'Нийгмийн ажилтны нэр',
        saveSigners: 'Нэрс хадгалах',
        printSingle: 'Хэвлэх / PDF хадгалах',
        downloadHtml: 'Файл татах',
        printAllPdf: 'Бүгдийг 1 PDF-ээр хэвлэх',
        downloadAllFile: 'Бүгдийг 1 файлаар татах',
        selectMemberCert: 'Гишүүн сонгох',
        certHeader: 'Орхон ХаСү сургуулийн Интеракт клуб · Олон улсын Ротари',
        certMainTitle: 'Сайн дурын үйлчилгээний гэрчилгээ',
        certCertifies: 'Энэхүү гэрчилгээгээр',
        certCompleted: 'нь нийт',
        certVerifiedHours: 'цагийн баталгаажсан үйлчилгээ хийснийг гэрчлэв',
        certClubPres: 'Клубын Ерөнхийлөгч',
        certCoPres: 'Клубын Ерөнхийлөгч',
        certSocialWorker: 'Нийгмийн ажилтан',
        certVerifiedSeal: 'Баталгаажсан',
        certNoEligible: 'Сонгосон шүүлтүүрт тохирох гишүүн алга.',
        directorySub: 'Гишүүдийн лавлах',
        clubMembers: 'Клубын гишүүд',
        searchMembersPh: 'Нэр, хоч эсвэл ангиар хайх...',
        all: 'Бүгд',
        communityPortal: 'Хамт олон ба Дэмжлэг',
        reportMisconduct: 'Зөрчил мэдээлэх',
        reportWarning: 'АНХААРУУЛГА: Мэдээлэл нэр нууцлахгүй. Буруугаар ашиглавал арга хэмжээ авна. Шууд Ерөнхийлөгчдөд очно.',
        submitReport: 'Албан ёсоор мэдээлэх',
        devFeedback: 'Системийн санал хүсэлт',
        devFeedbackSub: 'Алдаа, сайжруулалтын саналаа хөгжүүлэгчдэд илгээнэ үү.',
        sendDevelopers: 'Хөгжүүлэгчдэд илгээх',
        officerCommand: 'Удирдлагын хэсэг',
        tabAttendance: 'Ирц ба Улаан бүс',
        tabRoster: 'Гишүүдийн жагсаалт',
        tabReports: 'Мэдээлэл шалгах',
        tabTreasury: 'Санхүү',
        createMeeting: 'Хурал үүсгэх',
        meetingTitlePh: 'ж.нь: 7 хоногийн ээлжит хурал #4',
        scopeAll: 'Бүх клуб (Нийт)',
        createMeetingBtn: 'Хурал нэмэх',
        meetingsList: 'Хурлууд (Ирц бүртгэх / Засах)',
        noMeetings: 'Одоогоор хурал үүсгээгүй байна. Дээрээс шинэ хурал нэмнэ үү.',
        attendanceSheet: 'Ирцийн бүртгэл (Хүссэн үедээ засах боломжтой)',
        excuseQueue: 'Ирсэн чөлөөний хүсэлтүүд',
        acceptExcuse: 'Зөвшөөрөх (Чөлөөтэй)',
        declineExcuse: 'Татгалзах (Чимээгүй)',
        noPendingExcuses: 'Хүлээгдэж буй чөлөөний хүсэлт алга.',
        redZonePanel: 'УЛААН БҮС-ийн гишүүд (3+ шалтгаангүй таслалт)',
        redZoneEmpty: 'Одоогоор Улаан бүсэд орсон гишүүн байхгүй.',
        excuseFromRedZone: 'Бүгдийг өршөөх (Улаан бүсээс гаргах)',
        excuseOne: 'Чөлөөтэй болгох',
        revokeAccess: 'Эрх хасах',
        purgeNoTrace: 'Бүрэн устгах',
        editProfile: 'Профайл засах',
        saveProfile: 'Хадгалах',
        security: 'Аюулгүй байдал',
        updatePassword: 'Нууц үг шинэчлэх',
        totalReserve: 'Клубын нийт үлдэгдэл',
        accessRevoked: 'Хандах эрх хаагдсан',
        accessRevokedDesc: 'Таны гишүүнчлэлийн эрхийг клубын удирдлага цуцалсан байна.'
    }
};

export const ROLE_LABELS_MN = {
    'President': 'Ерөнхийлөгч',
    'Head of Finance & Marketing': 'Санхүү ба Маркетингийн ахлагч',
    'Head of Events & Operations': 'Үйл ажиллагааны ахлагч',
    'Head of Community & Partnership': 'Олон нийт ба Түншлэлийн ахлагч',
    'Head of Creative & Media': 'Бүтээлч ба Медиа ахлагч',
    'Member': 'Гишүүн'
};

export const SECTOR_LABELS_MN = {
    'Finance & Marketing': 'Санхүү ба Маркетинг',
    'Events & Operations': 'Үйл ажиллагаа ба Логистик',
    'Community & Partnership': 'Олон нийт ба Түншлэл',
    'Creative & Media': 'Бүтээлч ба Медиа',
    'Global': 'Ерөнхий удирдлага'
};

export const getTierIndex = (h) => (h < 10 ? 0 : h < 25 ? 1 : h < 50 ? 2 : 3);

export const isRevoked = (p) => {
    if (!p) return false;
    const status = String(p.status || '').toLowerCase().trim();
    return status === 'removed' || status === 'banned' || status === 'revoked';
};

export const parseDateParts = (val) => {
    if (!val) return null;
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
        const [y, m, d] = val.slice(0, 10).split('-').map(Number);
        return { y, m: m - 1, d };
    }
    const dt = new Date(val);
    if (isNaN(dt)) return null;
    return { y: dt.getFullYear(), m: dt.getMonth(), d: dt.getDate() };
};

export const dateSortValue = (val) => {
    const p = parseDateParts(val);
    return p ? new Date(p.y, p.m, p.d).getTime() : 0;
};

export const formatReadableDate = (val, lang = 'en') => {
    const p = parseDateParts(val);
    if (!p) return String(val || '');
    return new Date(p.y, p.m, p.d).toLocaleDateString(lang === 'mn' ? 'mn-MN' : 'en-US', {
        month: 'short', day: 'numeric', year: 'numeric'
    });
};

export const computeAttendanceStats = (profiles, meetings) => {
    const stats = {};
    profiles.forEach((p) => {
        const uid = p.userId || p.id;
        stats[uid] = { present: 0, absent: 0, excused: 0, absentMeetings: [], history: [] };
    });
    meetings.forEach((m) => {
        const recs = m.records || {};
        Object.entries(recs).forEach(([uid, rec]) => {
            if (!stats[uid]) {
                stats[uid] = { present: 0, absent: 0, excused: 0, absentMeetings: [], history: [] };
            }
            if (!rec || !rec.status) return;
            stats[uid].history.push({ meetingId: m.id, title: m.title, date: m.date, ...rec });
            if (rec.status === 'Present') stats[uid].present += 1;
            else if (rec.status === 'Absent') {
                stats[uid].absent += 1;
                stats[uid].absentMeetings.push({ id: m.id, title: m.title, date: m.date });
            } else if (rec.status === 'Excused') {
                stats[uid].excused += 1;
            }
        });
    });
    return stats;
};


export function filterCertificateActivities(approvedList) {
    const seen = new Set();
    const out = [];
    for (const h of approvedList) {
        const desc = String(h.description || '').trim();
        if (!desc || desc.length < 4) continue;
        if (Number(h.amount || 0) <= 0) continue;
        if (/^admin\s*adjustment/i.test(desc)) continue;
        const key = desc.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(desc);
        if (out.length >= 4) break;
    }
    return out;
}

/**
 * Active each year from Dec 10 (12.10) through Jan 9, turning back to normal on Jan 10 (1.10).
 */
export function isHolidaySeason(date = new Date()) {
    const m = date.getMonth();
    const d = date.getDate();
    return (m === 11 && d >= 10) || (m === 0 && d < 10);
}
