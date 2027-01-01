// firebase-config.js — ตัวกลางเชื่อม Firebase Auth & Firestore ให้ทั้ง index.html และ admin.html
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js';
import {
  getAuth, signInWithEmailAndPassword, GoogleAuthProvider,
  signInWithPopup, signOut, onAuthStateChanged, getIdTokenResult
} from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js';
import {
  getFirestore, doc, getDoc, setDoc, collection,
  addDoc, getDocs, updateDoc, deleteDoc
} from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js';

// 🔴 วางค่า firebaseConfig จาก Firebase Console (โปรเจกต์ bhsp-school-main) ที่นี่จุดเดียว
const firebaseConfig = {
  apiKey: "AIzaSyDncwms1C4gO_zgN5zjwsuz-YeqC_P3i5k",
  authDomain: "bhsp-school-main.firebaseapp.com",
  projectId: "bhsp-school-main",
  storageBucket: "bhsp-school-main.firebasestorage.app",
  messagingSenderId: "478574301105",
  appId: "1:478574301105:web:4aae88d142550907043790"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

// ตรวจสอบสิทธิ์ Custom Claims (admin === true)
async function checkIsAdmin(user) {
  if (!user) return false;
  const token = await getIdTokenResult(user, true);
  return token.claims?.admin === true;
}

// ตัดข้อมูลลับออกก่อนบันทึกขึ้น public_cms (ป้องกันข้อมูลร้องเรียน/รหัสผ่านรั่วไหล)
function extractPublicData(cms) {
  const clone = JSON.parse(JSON.stringify(cms));
  delete clone.auth;
  if (clone.communication) {
    clone.communication.complaintsCorruption = [];
    clone.communication.complaintsGeneral = [];
  }
  if (clone.documents) {
    clone.documents.internalDocs = [];
    clone.documents.internalDocPassword = { enabled: true, password: '', hint: clone.documents.internalDocPassword?.hint || '' };
  }
  return clone;
}

// แปลงโครงสร้างข้อมูลจาก admin.html (cmsData) ให้เข้ากับโครงสร้างหน้า index.html (STATE)
function mapCmsToPublicState(cms, base) {
  if (!cms) return base;
  const st = JSON.parse(JSON.stringify(base));
  const ct = cms.communication?.contact || {};

    if (cms.school) {
    st.school = {
      ...st.school,
      nameTh: cms.school.nameTh || st.school.nameTh,
      nameEn: cms.school.nameEn || st.school.nameEn,
      affiliation: cms.school.affiliation || st.school.affiliation,
      term: cms.school.termBadge || st.school.term,
      motto: cms.school.motto || st.school.motto,
      logoUrl: cms.school.logoUrl || '',
      welcomeHtml: cms.school.visionHtml || st.school.welcomeHtml,
      vision: (cms.school.visionHtml || '').replace(/<[^>]+>/g, '') || st.school.vision,
      mission: cms.school.missionHtml || st.school.mission,
      phone: ct.phone || st.school.phone,
      email: ct.email || st.school.email,
      address: ct.address || st.school.address,
      officeHours: ct.officeHours || st.school.officeHours,
      aboutHtml: cms.school.aboutHtml || '',
      goalsHtml: cms.school.goalsHtml || '',
      philosophy: cms.school.philosophy || '',
      identity: cms.school.identity || '',
      uniqueness: cms.school.uniqueness || '',
      schoolColors: cms.school.schoolColors || '',
      symbolHtml: cms.school.symbolHtml || '',
      studentPdfUrl: cms.school.studentPdfUrl || '',
      studentNote: cms.school.studentNote || ''
    };
  }
  if (cms.design) {
    const d = cms.design;
    const c = d.colors || {};
    st.design = {
      ...st.design,
      mourningMode: d.mourningMode || 'normal',
      fontPair: d.fontPreset || 'prompt-sarabun',
      siteWidth: d.siteWidth === 'full' ? '100%' : (d.siteWidth || '100%'),
      maintenance: d.maintenance || { enabled: false, title: 'เว็บไซต์อยู่ระหว่างการปรับปรุงระบบ', message: '', expectedTime: '' },
      primary: c.primary || '#A62C2B',
      primaryDark: c.primaryDark || '#7A1C1B',
      accent: c.accent || '#C89B54',
      softTint: c.softTint || '#FDF4F4',
      canvas: c.canvas || '#F6F7F9',
      cardRadius: d.cardRadius || '1rem',
      showTopbar: d.decor?.showTopbar ?? true,
      showTicker: (d.decor?.showTicker ?? true) && (d.ticker?.enabled ?? true),
      showSong: (d.decor?.showSongPlayer ?? true) && (d.song?.enabled ?? true),
      directorPosition: d.layout?.directorPosition === 'center-hero' ? 'center-home' : 'right-top',
      headerStyle: d.decor?.headerStyle || 'white',
      topAccentBar: d.decor?.topAccentBar !== false,
      showSearch: d.decor?.showSearch !== false,
      showLangSwitch: d.decor?.showLangSwitch !== false,
      showComplaintBtn: d.decor?.showComplaintBtn !== false,
      showPdpaBanner: d.decor?.showPdpaBanner !== false,
      layout: {
        leftOrder: Array.isArray(d.layout?.leftOrder) ? d.layout.leftOrder : null,
        centerOrder: Array.isArray(d.layout?.centerOrder) ? d.layout.centerOrder : null,
        rightOrder: Array.isArray(d.layout?.rightOrder) ? d.layout.rightOrder : null
      },
      lastSyncAt: d.lastSyncAt || 0,
      songTitle: d.song?.title || st.design.songTitle,
      songUrl: d.song?.audioUrl || '',
      mapCoords: d.map ? `${d.map.lat || ''}, ${d.map.lng || ''}` : st.design.mapCoords,
      mapEmbedUrl: d.map?.embedUrl || '',
      intro: { enabled: !!d.intro?.enabled, imageUrl: d.intro?.imageUrl || '', html: d.intro?.contentHtml || '' },
      popup: { enabled: !!d.popup?.enabled, title: d.popup?.title || '', imageUrl: d.popup?.imageUrl || '', html: d.popup?.contentHtml || '' },
      heroSlides: (d.slides || []).filter(s => s.active !== false).map(s => ({
        id: s.id, title: s.title, subtitle: s.subtitle, ctaText: 'ดูเพิ่มเติม',
        ctaRoute: (s.linkUrl || 'about').replace('#', ''), imageUrl: s.imageUrl || '',
        placement: s.placement || 'top'
      })),
      ticker: d.ticker?.items || st.design.ticker
    };
  }
  if (cms.content) {
      st.content.topMenus = (cms.content.topMenus || []).filter(m => m.visible !== false).map(m => ({
      id: m.id,
      label: m.label,
      route: (m.target || 'home').replace('#', ''),
      target: m.target || '#home',
      parentId: m.parentId || ''
    }));
    st.content.mainMenus = (cms.content.mainMenus || []).filter(m => m.visible !== false).map(m => ({
      id: m.id, label: m.label, target: m.target || '#home',
      parentId: m.parentId || '', group: m.group || 'main'
    }));
    st.content.customBlocks = (cms.content.customBlocks || []).filter(b => b.visible !== false).map(b => ({
    id: b.id, position: b.position, title: b.title, hideTitle: !!b.hideTitle, html: b.contentHtml
  }));
    st.content.buildings = (cms.content.buildings || []).map(b => ({
      id: b.id, name: b.name, desc: (b.detailHtml || '').replace(/<[^>]+>/g, ''),
      imageUrl: b.imageUrl || base.content.buildings[0]?.imageUrl || ''
    }));
    st.content.itaYears = cms.content.itaYears || [];
    st.content.externalQa = (cms.content.externalQa || []).map(q => ({
      id: q.id, title: q.title, note: q.result, url: q.fileUrl || '#'
    }));
  }
  if (cms.personnel) {
    st.staff.executives = (cms.personnel.executives || []).map(e => ({
      id: e.id, name: e.name, role: e.position, motto: e.quote || '',
      isFeaturedDirector: !!e.isFeaturedDirector,
      photoUrl: e.imageUrl || base.staff.executives[0]?.photoUrl || ''
    }));
    st.staff.teachers = (cms.personnel.staff || []).map(t => ({
      id: t.id, name: t.name, role: t.position, dept: t.department,
      photoUrl: t.imageUrl || base.staff.teachers[0]?.photoUrl || ''
    }));
        st.staff.schoolBoard = (cms.personnel.schoolBoard || []).map(b => ({
      id: b.id, name: b.name, role: b.position, note: b.note || '',
      photoUrl: b.imageUrl || ''
    }));
    st.staff.studentCouncil = (cms.personnel.studentCouncil || []).map(sc => ({
      id: sc.id, name: sc.name, role: sc.position, level: sc.grade || '',
      photoUrl: sc.imageUrl || ''
    }));
    st.staff.alumni = (cms.personnel.alumni || []).map(al => ({
      id: al.id, name: al.name, year: al.batch || '', achievement: al.achievement || '',
      photoUrl: al.imageUrl || ''
    }));
  }
  if (cms.newsModule) {
    st.newsModule.categories = (cms.newsModule.categories || []).map(c => c.name || c);
    st.newsModule.news = (cms.newsModule.news || []).map(n => ({
      id: n.id, category: n.category, date: n.date, title: n.title,
      excerpt: (n.contentHtml || '').replace(/<[^>]+>/g, '').slice(0, 120),
      html: n.contentHtml || '', imageUrl: n.imageUrl || base.newsModule.news[0]?.imageUrl || ''
    }));
    st.newsModule.activities = (cms.newsModule.activities || []).map(a => ({
      id: a.id, album: 'กิจกรรมโรงเรียน', date: a.date, title: a.title,
      desc: (a.contentHtml || '').replace(/<[^>]+>/g, '').slice(0, 120),
      imageUrl: a.coverUrl || base.newsModule.activities[0]?.imageUrl || ''
    }));
    st.newsModule.calendar = (cms.newsModule.calendar || []).map(c => ({
      id: c.id, date: c.date, title: c.title, place: c.location || ''
    }));
  }
    if (cms.documents) {
    st.docsModule.teacherWorks = (cms.documents.teacherWorks || []).map(w => ({
      id: w.id, title: w.title, owner: w.author || '', year: w.year || '',
      imageUrl: w.imageUrl || '', html: w.contentHtml || ''
    }));
    st.docsModule.studentWorks = (cms.documents.studentWorks || []).map(w => ({
      id: w.id, title: w.title, owner: w.student || '', year: w.year || '',
      imageUrl: w.imageUrl || '', html: w.contentHtml || ''
    }));
    st.docsModule.publicDocs = (cms.documents.publicDocs || []).map(d => ({
      id: d.id, category: d.category, title: d.title, date: d.date || '', url: d.fileUrl || '#'
    }));
    st.docsModule.internalHint = cms.documents.internalDocPassword?.hint || 'กรอกรหัสผ่านสำหรับบุคลากรเพื่อเข้าดูเอกสารภายใน';
  }
    if (cms.communication) {
    st.comm.social = { facebook: ct.facebookUrl || '#', line: ct.lineUrl || '#', youtube: ct.youtubeUrl || '#' };
    st.comm.coopLinks = {
      schoolCoopUrl: ct.coopSchoolUrl || 'https://cooperative.banhadsompan.ac.th',
      memberServiceUrl: ct.coopMemberUrl || 'https://servicesforcooperatives.banhadsompan.ac.th'
    };
    if (cms.communication.poll) st.comm.poll = cms.communication.poll;
    st.comm.guestbook = (cms.communication.guestbook || []).map(g => ({
      id: g.id, name: g.author, message: g.message, date: g.date, approved: g.approved
    }));
  }
  if (cms.gradeSystem) {
    st.gradeSystem = { ...st.gradeSystem, url: cms.gradeSystem.config?.loginUrl || '', guideHtml: cms.gradeSystem.manualHtml || '' };
  }
  if (cms.admissionSystem) {
    st.admissionSystem = {
      ...st.admissionSystem,
      url: cms.admissionSystem.config?.portalUrl || '',
      isOpen: !!cms.admissionSystem.config?.isOpen,
      year: cms.admissionSystem.config?.academicYear || '2570',
      guideHtml: cms.admissionSystem.manualHtml || ''
    };
  }
    if (cms.newsModule) {
    const nm = cms.newsModule;
    st.newsModule = {
      ...st.newsModule,
      categories: (nm.categories || []).map(c => c.name || c),
      news: (nm.news || []).map(n => ({
        id: n.id,
        category: n.category || 'ข่าวประชาสัมพันธ์',
        date: n.date || '',
        title: n.title || '',
        pinned: Boolean(n.pinned),
        excerpt: (n.contentHtml || '').replace(/<[^>]+>/g, '').slice(0, 120),
        html: n.contentHtml || '',
        imageUrl: n.imageUrl || ''
      })),
      newsletters: (nm.newsletters || []).map(nl => ({
        id: nl.id,
        issue: nl.issue || '',
        title: nl.title || '',
        date: nl.date || '',
        imageUrl: nl.imageUrl || '',
        url: nl.fileUrl || '#',
        html: nl.contentHtml || ''
      })),
      videos: (nm.videos || []).map(v => ({
        id: v.id,
        title: v.title || '',
        url: v.videoUrl || v.url || '',
        date: v.date || '',
        description: v.description || ''
      })),
      activities: (nm.activities || []).map(a => ({
        id: a.id,
        album: 'กิจกรรมนักเรียน',
        date: a.date || '',
        title: a.title || '',
        desc: (a.contentHtml || '').replace(/<[^>]+>/g, '').slice(0, 110),
        html: a.contentHtml || '',
        imageUrl: a.coverUrl || a.imageUrl || '',
        galleryUrls: Array.isArray(a.galleryUrls) ? a.galleryUrls : []
      })),
      calendar: (nm.calendar || []).map(c => ({
        id: c.id,
        date: c.date || '',
        title: c.title || '',
        place: c.location || c.place || '',
        note: c.note || ''
      }))
    };
  }
  st.stats = {
    baseVisits: Number(cms.stats?.baseVisits) || 0,
    lastUpdated: cms.design?.lastSyncAt || 0
  };

  return st;
}

// เปิด API ไว้บน window เพื่อให้สคริปต์ปกติ (onclick ต่างๆ) เรียกใช้งานได้โดยไม่พัง
window.BHSP_FB = {
  // 1. อ่านข้อมูลหน้าเว็บสาธารณะ (ทุกคนอ่านได้)
  async loadPublicCms() {
    const snap = await getDoc(doc(db, 'public_cms', 'site_data'));
    return snap.exists() ? snap.data() : null;
  },

  // 2. ส่งเรื่องร้องเรียนจากหน้าสาธารณะ (ตรงตาม Firestore Rules: subject, detail, anonymous, createdAt)
  async submitComplaint(type, payload) {
    const colName = type === 'corruption' ? 'complaints_corruption' : 'complaints_general';
    const docRef = await addDoc(collection(db, colName), {
      refCode: payload.refCode,
      subject: payload.subject.slice(0, 200),
      detail: payload.detail.slice(0, 2000),
      anonymous: Boolean(payload.anonymous),
      reporterName: payload.reporterName,
      reporterContact: payload.reporterContact,
      createdAt: payload.createdAt,
      status: 'รอตรวจสอบ',
      adminNote: ''
    });
    return docRef.id;
  },

  // 3. ระบบล็อกอินแอดมิน (ตรวจสิทธิ์ admin: true จาก Custom Claims)
  async signInEmail(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    if (!(await checkIsAdmin(cred.user))) {
      await signOut(auth);
      throw new Error('บัญชีนี้ยังไม่ได้รับสิทธิ์ผู้ดูแลระบบ (admin: true)');
    }
    return cred.user;
  },

  async signInGoogle() {
    const cred = await signInWithPopup(auth, googleProvider);
    if (!(await checkIsAdmin(cred.user))) {
      await signOut(auth);
      throw new Error('บัญชี Google นี้ไม่ได้รับสิทธิ์ผู้ดูแลระบบ (admin: true)');
    }
    return cred.user;
  },

  async signOutAdmin() {
    return signOut(auth);
  },

  onAuthChange(cb) {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) return cb(null, false);
      const isAdmin = await checkIsAdmin(user);
      cb(user, isAdmin);
    });
  },

  // 4. บันทึกและโหลดข้อมูลฝั่งแอดมิน (แยก public_cms / internal_docs / complaints)
  async saveAdminCms(cmsData) {
    await setDoc(doc(db, 'public_cms', 'site_data'), extractPublicData(cmsData));
    await setDoc(doc(db, 'internal_docs', 'config'), {
      internalDocs: cmsData.documents?.internalDocs || [],
      internalDocPassword: cmsData.documents?.internalDocPassword || {}
    });
  },

  async loadAdminAllData() {
    const [pubSnap, intSnap, corSnap, genSnap] = await Promise.all([
      getDoc(doc(db, 'public_cms', 'site_data')),
      getDoc(doc(db, 'internal_docs', 'config')),
      getDocs(collection(db, 'complaints_corruption')),
      getDocs(collection(db, 'complaints_general'))
    ]);
    const mapComplaint = (d) => {
      const data = d.data();
      return { ...data, docId: d.id, id: data.refCode || d.id };
    };
    return {
      publicData: pubSnap.exists() ? pubSnap.data() : null,
      internalData: intSnap.exists() ? intSnap.data() : null,
      complaintsCorruption: corSnap.docs.map(mapComplaint).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
      complaintsGeneral: genSnap.docs.map(mapComplaint).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    };
  },

  async updateComplaint(type, docId, status, adminNote) {
    const colName = type === 'complaintsCorruption' ? 'complaints_corruption' : 'complaints_general';
    await updateDoc(doc(db, colName, docId), { status, adminNote });
  },

    async deleteComplaint(type, docId) {
    const colName = type === 'complaintsCorruption' ? 'complaints_corruption' : 'complaints_general';
    await deleteDoc(doc(db, colName, docId));
  },

  async getAdminIdToken() {
    if (!auth.currentUser) throw new Error('กรุณาเข้าสู่ระบบแอดมินก่อนอัปโหลดรูป');
    return await auth.currentUser.getIdToken(true);
  },

  mapCmsToPublicState
};
window.dispatchEvent(new Event('bhsp-fb-ready'));
