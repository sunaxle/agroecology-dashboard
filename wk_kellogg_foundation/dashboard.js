(window.whenStaffReady || (f => document.addEventListener('DOMContentLoaded', f)))(() => {

  // ==========================================
  // Firebase Configuration & Initialization
  // ==========================================
  const firebaseConfig = {
    apiKey: "AIzaSyBnTnx7-DIPo2fv-q169akzKgJxVS2Jk4Q",
    authDomain: "kellogg-dashboard.firebaseapp.com",
    projectId: "kellogg-dashboard",
    storageBucket: "kellogg-dashboard.firebasestorage.app",
    messagingSenderId: "527209517018",
    appId: "1:527209517018:web:15e9cb82173bd5e83e7ae3"
  };

  let db = null;
  const isFirebaseAvailable = typeof firebase !== 'undefined' && firebase.firestore;

  function showToast(message, type = 'success') {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.style.cssText = 'position: fixed; bottom: 24px; right: 24px; z-index: 99999; display: flex; flex-direction: column; gap: 10px; max-width: 380px; pointer-events: none;';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    const bg = type === 'success' ? '#2D6A4F' : type === 'warning' ? '#D4A373' : '#B91C1C';
    toast.style.cssText = `background: ${bg}; color: white; padding: 12px 18px; border-radius: 8px; font-size: 0.88rem; font-weight: 500; box-shadow: 0 4px 14px rgba(0,0,0,0.18); display: flex; align-items: center; gap: 10px; transition: all 0.3s ease; opacity: 0; transform: translateY(10px); pointer-events: auto;`;
    const icon = type === 'success' ? '✓' : type === 'warning' ? '⚠️' : '✕';
    toast.innerHTML = `<span style="font-weight: 700; font-size: 1.1rem;">${icon}</span> <span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateY(0)';
    }, 10);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 350);
    }, 4500);
  }
  window.showToast = showToast;

  function updateSyncStatus(connected, message) {
    const badge = document.getElementById('dbSyncStatus');
    if (!badge) return;
    const textEl = badge.querySelector('.status-text');
    if (connected) {
      badge.className = 'db-sync-status connected';
      if (textEl) textEl.textContent = message || 'Live Cloud Sync Active';
    } else {
      badge.className = 'db-sync-status error';
      if (textEl) textEl.textContent = message || 'Local Storage (Offline)';
    }
  }

  if (isFirebaseAvailable) {
    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      db = firebase.firestore();

      if (firebase.auth) {
        Promise.resolve().then(() => {
          updateSyncStatus(true, 'Live Cloud Sync Active');
        }).catch((authErr) => {
          console.warn("Firebase anonymous auth error:", authErr);
          updateSyncStatus(true, 'Live Cloud Sync Active');
        });
      } else {
        updateSyncStatus(true, 'Live Cloud Sync Active');
      }
    } catch (err) {
      console.warn("Firebase initialization error:", err);
      updateSyncStatus(false, 'Local Storage (Offline)');
    }
  } else {
    updateSyncStatus(false, 'Local Storage (Offline)');
  }

  // ==========================================
  // Helper: Season & Month Identification
  // ==========================================
  function getSeasonFromDate(dateStr) {
    if (!dateStr) return 'fall-2026';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return 'fall-2026';
    const year = date.getFullYear();
    const month = date.getMonth() + 1; // 1-12

    if (year === 2026 && month >= 6 && month <= 8) return 'summer-2026';
    if (year === 2026 && month >= 9 && month <= 11) return 'fall-2026';
    if ((year === 2026 && month === 12) || (year === 2027 && (month === 1 || month === 2))) return 'winter-2026';
    if (year === 2027 && month >= 3 && month <= 5) return 'spring-2027';
    if (year === 2027 && month >= 6 && month <= 8) return 'summer-2027';
    if (year >= 2027 && month >= 9) return 'post-grant';
    return 'fall-2026';
  }

  function formatMonthName(dateStr) {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  }

  // ==========================================
  // Tab Navigation Logic
  // ==========================================
  const navLinks = document.querySelectorAll('.nav-link');
  const viewSections = document.querySelectorAll('.view-section');

  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      
      navLinks.forEach(l => l.classList.remove('active'));
      viewSections.forEach(s => s.classList.remove('active'));
      
      link.classList.add('active');
      const targetId = link.getAttribute('data-target');
      const targetSection = document.getElementById(targetId);
      if (targetSection) {
        targetSection.classList.add('active');
      }

      if (targetId === 'compiled-view') {
        updateCompiledReport();
      }
    });
  });

  // ==========================================
  // Deliverables Checklist (Live & Cached)
  // ==========================================
  const checkboxes = document.querySelectorAll('.checkbox');

  checkboxes.forEach(checkbox => {
    const savedState = localStorage.getItem(`wkkf_chk_${checkbox.id}`);
    if (savedState === 'true') {
      checkbox.checked = true;
    }

    checkbox.addEventListener('change', async (e) => {
      const isChecked = e.target.checked;
      localStorage.setItem(`wkkf_chk_${checkbox.id}`, isChecked);

      if (db) {
        try {
          await db.collection('wkkf_meta').doc('checklist').set({
            [checkbox.id]: isChecked,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
        } catch (err) {
          console.warn("Error saving checkbox to Firestore:", err);
        }
      }
      updateCompiledReport();
    });
  });

  if (db) {
    db.collection('wkkf_meta').doc('checklist').onSnapshot((doc) => {
      if (doc.exists) {
        const data = doc.data();
        checkboxes.forEach(checkbox => {
          if (typeof data[checkbox.id] === 'boolean') {
            checkbox.checked = data[checkbox.id];
            localStorage.setItem(`wkkf_chk_${checkbox.id}`, data[checkbox.id]);
          }
        });
        updateCompiledReport();
      }
    }, (err) => {
      console.warn("Checklist sync warning:", err);
    });
  }

  // ==========================================
  // Data Stores (In-Memory & Cache)
  // ==========================================
  const SURVEY_KEYS = {
    market: 'wkkf_surveys_market',
    mall: 'wkkf_surveys_mall',
    csa: 'wkkf_surveys_csa',
    farmer: 'wkkf_surveys_farmer'
  };

  const getCachedData = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key)) || [];
    } catch (e) {
      console.warn(`Error reading ${key} from localStorage:`, e);
      return [];
    }
  };

  const setCachedData = (key, data) => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (err) {
      console.warn(`LocalStorage quota exceeded writing ${key}, stripping embedded image payloads:`, err);
      try {
        const lightweightData = data.map(item => {
          if (item && item.photos && Array.isArray(item.photos)) {
            return {
              ...item,
              photos: item.photos.filter(p => !p.startsWith('data:image'))
            };
          }
          return item;
        });
        localStorage.setItem(key, JSON.stringify(lightweightData));
      } catch (err2) {
        console.error(`Unable to save ${key} to localStorage:`, err2);
      }
    }
  };

  // Client-side image compression to prevent memory/storage overflow
  function compressImage(file, maxWidth = 960, maxHeight = 960, quality = 0.65) {
    return new Promise((resolve) => {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        return resolve(file);
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;

          if (width > maxWidth || height > maxHeight) {
            if (width > height) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob((blob) => {
            if (blob) {
              const compressedFile = new File([blob], (file.name || 'photo').replace(/\.[^/.]+$/, "") + ".jpg", {
                type: 'image/jpeg',
                lastModified: Date.now()
              });
              resolve(compressedFile);
            } else {
              resolve(file);
            }
          }, 'image/jpeg', quality);
        };
        img.onerror = () => resolve(file);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  }

  // ==========================================
  // Seeded WKKF Excel Deliverables & Helpers
  // ==========================================
  const EXCEL_DELIVERABLES_SEED = [
    {
      id: 'xlsx-2026-06-19-mushroom',
      date: '2026-06-19',
      type: 'Workshop',
      topic: 'Mushroom Workshop',
      status: 'Exploring',
      registrants: 17,
      attendeeCount: 27,
      attendeeType: 'P',
      evalMetrics: { underserved: 14, beginner: 23, regenerative: 16, nutrition: 15, sustainableAg: 17, gainedKnowledge: 27, questionsAnswered: 24, freqFirst: 14, freq1to2: 5, freq3to5: 4, freq6Plus: null, newConnections: 22, digitalEvals: null, paperEvals: 27 },
      story: 'WKKF Deliverables Log: 27 attendees (17 registrants). 23 beginner farmers, 14 underserved, 16 adopting regenerative techniques, 27 gained knowledge (27 paper evaluations).',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-07-03-pickling',
      date: '2026-07-03',
      type: 'Workshop',
      topic: 'Pickling Workshop',
      status: 'Exploring',
      registrants: 15,
      attendeeCount: 18,
      attendeeType: 'P',
      evalMetrics: { underserved: 4, beginner: 10, regenerative: 8, nutrition: 13, sustainableAg: 8, gainedKnowledge: 10, questionsAnswered: 11, freqFirst: 6, freq1to2: 1, freq3to5: 3, freq6Plus: 1, newConnections: 10, digitalEvals: null, paperEvals: 13 },
      story: 'Food preservation & nutrition workshop: 18 attendees (15 registrants). 13 reported improved nutrition knowledge, 10 beginner farmers, 13 paper evaluations collected.',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-07-08-arise',
      date: '2026-07-08',
      type: 'Field Day',
      topic: 'ARISE Field Trip',
      status: 'Exploring',
      registrants: null,
      attendeeCount: 24,
      attendeeType: 'S',
      evalMetrics: { underserved: 24, beginner: null, regenerative: null, nutrition: null, sustainableAg: null, gainedKnowledge: 24, questionsAnswered: null, freqFirst: null, freq1to2: null, freq3to5: null, freq6Plus: null, newConnections: null, digitalEvals: null, paperEvals: null },
      story: 'Youth & student agroecology farm field trip with ARISE: 24 student attendees (24 historically underserved, 24 gained agroecology knowledge).',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-07-11-semillas-1',
      date: '2026-07-11',
      type: 'Workshop',
      topic: 'Semillas del Valle with Poder Latinx (Session 1)',
      status: 'In Transition',
      registrants: 12,
      attendeeCount: 12,
      attendeeType: 'P',
      evalMetrics: { underserved: 12, beginner: 11, regenerative: 7, nutrition: 2, sustainableAg: 10, gainedKnowledge: 12, questionsAnswered: 10, freqFirst: 4, freq1to2: null, freq3to5: 6, freq6Plus: null, newConnections: 9, digitalEvals: null, paperEvals: 10 },
      story: 'Bilingual community agroecology training with Poder Latinx: 12 attendees (12 underserved, 11 beginner farmers, 10 sustainable ag, 6 multi-session 3–5 cohort participants).',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-07-25-farm-visit',
      date: '2026-07-25',
      type: 'Farm Visit',
      topic: 'Farm Visit (July 25)',
      status: 'Exploring',
      registrants: null,
      attendeeCount: 5,
      attendeeType: '',
      evalMetrics: {},
      story: 'On-site community & grower farm visit (5 attendees).',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-08-06-endowment',
      date: '2026-08-06',
      type: 'Workshop',
      topic: 'Endowment Center (Macronutrients & Nutrition)',
      status: 'Exploring',
      registrants: null,
      attendeeCount: 13,
      attendeeType: '',
      evalMetrics: { underserved: null, beginner: null, regenerative: null, nutrition: 13, sustainableAg: null, gainedKnowledge: null, questionsAnswered: null, freqFirst: null, freq1to2: null, freq3to5: null, freq6Plus: null, newConnections: null, digitalEvals: null, paperEvals: null },
      story: 'Health & nutrition education session on macronutrients at the Endowment Center (13 attendees; 13 Good Nutrition outcome).',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-08-08-semillas-2',
      date: '2026-08-08',
      type: 'Workshop',
      topic: 'Semillas del Valle with Poder Latinx (Session 2)',
      status: 'In Transition',
      registrants: 12,
      attendeeCount: 8,
      attendeeType: 'P',
      evalMetrics: { underserved: null, beginner: 7, regenerative: 5, nutrition: 1, sustainableAg: 7, gainedKnowledge: 8, questionsAnswered: 7, freqFirst: 1, freq1to2: null, freq3to5: 5, freq6Plus: 1, newConnections: 7, digitalEvals: 7, paperEvals: 1 },
      story: 'Cohort training with Poder Latinx: 8 attendees (12 registrants). 7 beginner farmers, 6 repeat attendees (3–5 & 6+ events), 7 digital + 1 paper evaluations.',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-08-10-farm-visit',
      date: '2026-08-10',
      type: 'Farm Visit',
      topic: 'Farm Visit (August 10)',
      status: 'Exploring',
      registrants: null,
      attendeeCount: 1,
      attendeeType: '',
      evalMetrics: {},
      story: 'Individual grower farm visit & site walkthrough (1 attendee).',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-09-05-semillas-3',
      date: '2026-09-05',
      type: 'Workshop',
      topic: 'Semillas del Valle with Poder Latinx (Session 3)',
      status: 'In Transition',
      registrants: null,
      attendeeCount: 6,
      attendeeType: 'P',
      evalMetrics: { underserved: 6, beginner: null, regenerative: 6, nutrition: 3, sustainableAg: 5, gainedKnowledge: 5, questionsAnswered: null, freqFirst: null, freq1to2: null, freq3to5: null, freq6Plus: null, newConnections: null, digitalEvals: null, paperEvals: null },
      story: 'Third Semillas del Valle training session with Poder Latinx: 6 attendees (6 underserved, 6 adopting regenerative techniques, 5 sustainable agriculture).',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-09-18-farmer-gather',
      date: '2026-09-18',
      type: 'Community Outreach',
      topic: 'Farmer Gathering',
      status: 'In Transition',
      registrants: null,
      attendeeCount: 24,
      attendeeType: 'P',
      evalMetrics: {},
      story: 'Regional farmer gathering & peer networking session connecting 24 local growers and community partners.',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-09-18-idea-tour',
      date: '2026-09-18',
      type: 'Field Day',
      topic: 'IDEA Farm Tour',
      status: 'Exploring',
      registrants: null,
      attendeeCount: 9,
      attendeeType: 'S',
      evalMetrics: {},
      story: 'Educational farm tour with IDEA Public Schools students & educators (9 attendees).',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-09-26-transplant',
      date: '2026-09-26',
      type: 'Workshop',
      topic: 'Transplant Production Workshop (Sentli Center)',
      status: 'In Transition',
      registrants: 8,
      attendeeCount: 8,
      attendeeType: 'P',
      evalMetrics: { underserved: 8, beginner: 8, regenerative: 8, nutrition: null, sustainableAg: 8, gainedKnowledge: 8, questionsAnswered: null, freqFirst: null, freq1to2: null, freq3to5: null, freq6Plus: null, newConnections: null, digitalEvals: null, paperEvals: null },
      story: 'Hands-on organic transplant production & potting media workshop at Sentli Center: 8 registrants, 8 attendees (100% underserved beginning farmers adopting regenerative techniques).',
      photoLink: './W.K. Kellogg Foundation Photos/sentli_farm_field.jpg',
      photos: ['./W.K. Kellogg Foundation Photos/sentli_farm_field.jpg'],
      attendees: []
    },
    {
      id: 'xlsx-2026-10-08-vanguard',
      date: '2026-10-08',
      type: 'Field Day',
      topic: 'Vanguard Field Trip',
      status: 'Exploring',
      registrants: null,
      attendeeCount: 17,
      attendeeType: 'S',
      evalMetrics: { underserved: null, beginner: null, regenerative: null, nutrition: null, sustainableAg: null, gainedKnowledge: 17, questionsAnswered: null, freqFirst: null, freq1to2: null, freq3to5: null, freq6Plus: null, newConnections: null, digitalEvals: null, paperEvals: null },
      story: 'School farm visit & hands-on agroecology field trip with Vanguard Academy (17 attendees; 17 gained knowledge).',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-10-09-farm-visit',
      date: '2026-10-09',
      type: 'Farm Visit',
      topic: 'Farm Visit (October 9)',
      status: 'Exploring',
      registrants: null,
      attendeeCount: 4,
      attendeeType: '',
      evalMetrics: {},
      story: 'On-site partner & community farm visit (4 attendees).',
      photoLink: '',
      photos: [],
      attendees: []
    },
    {
      id: 'xlsx-2026-10-24-fall-festival',
      date: '2026-10-24',
      type: 'Food Festival',
      topic: 'Fall Festival (Farm-to-Family Food Festival #1)',
      status: 'Exploring',
      registrants: null,
      attendeeCount: 33,
      attendeeType: 'C',
      evalMetrics: {},
      story: 'Fall Farm-to-Family Food Festival fostering community food connections, farm tours, and local produce education (33 attendees).',
      photoLink: './W.K. Kellogg Foundation Photos/sentli_farm_produce.jpg',
      photos: ['./W.K. Kellogg Foundation Photos/sentli_farm_produce.jpg'],
      attendees: []
    },
    {
      id: 'xlsx-2026-11-06-arbol-fest',
      date: '2026-11-06',
      type: 'Community Outreach',
      topic: 'Arbol Fest Pharr',
      status: 'Exploring',
      registrants: null,
      attendeeCount: 14,
      attendeeType: 'C',
      evalMetrics: { underserved: 10, beginner: 10, regenerative: 10, nutrition: 14, sustainableAg: 6, gainedKnowledge: null, questionsAnswered: null, freqFirst: null, freq1to2: null, freq3to5: null, freq6Plus: null, newConnections: null, digitalEvals: null, paperEvals: null },
      story: 'Community outreach & agroecology education at Arbol Fest Pharr: 14 attendees (10 underserved, 10 beginner growers, 10 adopting regenerative techniques, 14 good nutrition).',
      photoLink: '',
      photos: [],
      attendees: []
    }
  ];

  const ZIP_AREAS = {
    '78542': 'Edinburg', '78541': 'Edinburg', '78539': 'Edinburg',
    '78501': 'McAllen', '78504': 'McAllen',
    '78596': 'Weslaco', '78599': 'Weslaco',
    '78577': 'Pharr', '78589': 'San Juan', '78574': 'Mission', '78573': 'Mission',
    '78538': 'Edcouch', '78537': 'Donna', '78516': 'Alamo', '78543': 'Elsa',
    '78586': 'San Benito', '78583': 'Rio Hondo', '78595': 'Sullivan City'
  };

  // Hosting partner: Sentli / UTRGV / Joint (stored value wins, otherwise a labeled guess)
  const SITE_OPTIONS = ['Sentli', 'UTRGV', 'Joint'];
  function inferSite(record) {
    const id = String((record && record.id) || '');
    if (/fall-festival/i.test(id)) return 'Joint';
    if (/^(xlsx-|sheet-)/.test(id)) return 'Sentli';
    return 'UTRGV';
  }
  function getSite(record) {
    return (record && SITE_OPTIONS.includes(record.site)) ? record.site : inferSite(record);
  }
  function siteBadge(site, assumed) {
    const c = { Sentli: ['#FEF3C7', '#92400E'], UTRGV: ['#DBEAFE', '#1E40AF'], Joint: ['#DCFCE7', '#166534'] }[site] || ['#F1F5F9', '#334155'];
    return `<span class="tag" style="background:${c[0]}; color:${c[1]}; font-weight:600;">${site || '\u2014'}${assumed ? ' ?' : ''}</span>`;
  }

  // Quantity represented by a survey entry (1 for single entries, N for quick-totals entries)
  function surveyQty(item) {
    if (!item) return 0;
    if (item.summary) return Number(item.count != null ? item.count : item.households) || 0;
    return 1;
  }

  // ==========================================
  // Participant codes (names live only in the staff-only registry)
  // ==========================================
  function attLabel(a) { return a ? (a.code || a.name || 'Unnamed') : 'Unnamed'; }
  const STAFF_NAME_RE = /^(maria gonzalez|katelyn amador|katy amador|quinn mejia|desi romero|desiderio romero|alexis racelis|dr alexis racelis|stephanie kasper)$/;
  function normName(n) {
    return String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^thomas /, 'tom ');
  }
  let participantRegistry = [];

  async function nextParticipantNumber() {
    const ref = db.collection('meta').doc('participant_counter');
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const n = snap.exists && Number(snap.data().next) > 0 ? Number(snap.data().next) : 1;
      tx.set(ref, { next: n + 1 });
      return n;
    });
  }

  // Turn a typed attendee (name/email/phone) into a code. Contact details go to the registry only.
  async function resolveParticipant(att) {
    const location = att.location || '';
    if (att.code) return { code: att.code, location, ...(att.staff ? { staff: true } : {}) };
    const name = (att.name || '').trim();
    if (!name) return null;
    if (!db) throw new Error('Not connected to the database');
    const key = normName(name);
    const found = await db.collection('participant_registry').where('nameKey', '==', key).limit(1).get();
    if (!found.empty) {
      const d = found.docs[0];
      const data = d.data();
      const upd = {};
      if (att.email && !data.email) upd.email = att.email;
      if (att.phone && !data.phone) upd.phone = att.phone;
      if (Object.keys(upd).length) await d.ref.set(upd, { merge: true });
      return { code: d.id, location, ...(data.staff ? { staff: true } : {}) };
    }
    const n = await nextParticipantNumber();
    const code = 'P-' + String(n).padStart(4, '0');
    const isStaff = STAFF_NAME_RE.test(key);
    await db.collection('participant_registry').doc(code).set({
      code, name, nameKey: key, email: att.email || '', phone: att.phone || '', staff: isStaff,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      createdBy: (window.STAFF && window.STAFF.email) || ''
    });
    return { code, location, ...(isStaff ? { staff: true } : {}) };
  }

  function renderParticipants() {
    const tbody = document.querySelector('#participantsTable tbody');
    if (!tbody) return;
    const isAdmin = window.STAFF && window.STAFF.role === 'admin';
    const counts = {};
    reports.forEach(r => {
      const seen = new Set();
      (r.attendees || []).forEach(a => { if (a && a.code && !seen.has(a.code)) { seen.add(a.code); counts[a.code] = (counts[a.code] || 0) + 1; } });
    });
    const q = (document.getElementById('participantSearch')?.value || '').toLowerCase().trim();
    const people = participantRegistry.filter(p => !p.staff);
    const rows = participantRegistry
      .map(p => ({ ...p, events: counts[p.code] || 0 }))
      .filter(p => !q || p.code.toLowerCase().includes(q) || (isAdmin && (p.name || '').toLowerCase().includes(q)))
      .sort((a, b) => b.events - a.events || a.code.localeCompare(b.code));
    tbody.innerHTML = rows.length === 0
      ? `<tr><td colspan="5" style="text-align:center; color: var(--text-secondary); padding:1rem;">No participants yet.</td></tr>`
      : rows.map(p => {
          const pct = Math.min(100, Math.round((p.events / 5) * 100));
          const done = p.events >= 5;
          return `<tr>
            <td><strong>${p.code}</strong>${p.staff ? ' <span class="tag" style="font-size:0.68rem;">staff</span>' : ''}</td>
            <td>${isAdmin ? (p.name || '') : '<span style="color:#94A3B8;">admin only</span>'}</td>
            <td>${p.events}</td>
            <td style="min-width:150px;"><div style="background:#E2E8F0; border-radius:6px; height:10px;"><div style="background:${done ? '#16A34A' : 'var(--primary-color)'}; width:${pct}%; height:10px; border-radius:6px;"></div></div></td>
            <td>${p.staff ? '\u2014' : (done ? '\u2705 5+ sessions' : (5 - p.events) + ' to go')}</td>
          </tr>`;
        }).join('');
    const sum = document.getElementById('participantSummary');
    if (sum) {
      const tracked = people.length;
      const two = people.filter(p => (counts[p.code] || 0) >= 2).length;
      const five = people.filter(p => (counts[p.code] || 0) >= 5).length;
      const chip = (t) => `<span class="tag tag-primary" style="font-size:0.78rem;">${t}</span>`;
      sum.innerHTML = [chip(`${tracked} tracked participants`), chip(`${two} came to 2+ events`), chip(`${five} reached 5+ sessions`)].join(' ');
    }
  }

  // ==========================================
  // Needs Attention, Event Profiles, SNAP dashboard, Report & Forecast
  // ==========================================
  const GRANT_START = new Date('2026-03-01T00:00:00');
  const GRANT_END = new Date('2027-08-31T23:59:59');
  const escHtml = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = (n) => '$' + (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function eventIssues(r) {
    const issues = [];
    const t = (r.type || '').toLowerCase();
    const att = getRecordAttendeeCount(r);
    const m = r.evalMetrics || {};
    if (!SITE_OPTIONS.includes(r.site)) issues.push({ k: 'host', t: 'Hosted By not confirmed' });
    const zc = r.zipCounts && typeof r.zipCounts === 'object' ? r.zipCounts : {};
    const zipSum = Object.values(zc).reduce((n, v) => n + (Number(v) || 0), 0);
    if (att > 0 && zipSum === 0) issues.push({ k: 'zip', t: 'No ZIP codes entered' });
    const evalKeys = Object.values(m).filter(v => Number(v) > 0).length;
    if (/workshop|training/.test(t) && evalKeys === 0) issues.push({ k: 'eval', t: 'No evaluation counts (survey results)' });
    if (!att) issues.push({ k: 'count', t: 'No attendee headcount' });
    const named = Array.isArray(r.attendees) ? r.attendees.length : 0;
    if (Number(r.attendeeCount) > 0 && named > Number(r.attendeeCount)) issues.push({ k: 'math', t: `More names (${named}) than the headcount (${r.attendeeCount})` });
    const over = ['underserved', 'beginner', 'regenerative', 'nutrition', 'sustainableAg', 'gainedKnowledge', 'questionsAnswered', 'newConnections'].filter(k => Number(m[k]) > att);
    if (over.length) issues.push({ k: 'math', t: `Outcome counts higher than attendees (${over.join(', ')})` });
    const freqSum = ['freqFirst', 'freq1to2', 'freq3to5', 'freq6Plus'].reduce((n, k) => n + (Number(m[k]) || 0), 0);
    if (freqSum > att) issues.push({ k: 'math', t: `Attendance-history counts (${freqSum}) are higher than attendees (${att})` });
    if (zipSum > att) issues.push({ k: 'math', t: `ZIP count (${zipSum}) is higher than attendees (${att})` });
    if (!(r.photos && r.photos.length) && !r.photoLink) issues.push({ k: 'photo', t: 'No photos attached' });
    return issues;
  }

  const ISSUE_LABELS = { host: 'Hosted By not confirmed', zip: 'Missing ZIP codes', eval: 'Missing evaluation counts', count: 'Missing headcount', math: "Numbers that don't add up", photo: 'No photos (tip)' };

  function renderAttention() {
    const targets = ['attentionCompiled', 'attentionReporting'].map(id => document.getElementById(id)).filter(Boolean);
    if (!targets.length) return;
    const groups = {};
    reports.forEach(r => eventIssues(r).forEach(i => { (groups[i.k] = groups[i.k] || []).push({ r, text: i.t }); }));
    const must = ['host', 'math', 'count', 'zip', 'eval'].reduce((n, k) => n + (groups[k] ? groups[k].length : 0), 0);
    const html = (!reports.length) ? '' : `
      <div class="card" style="margin-bottom:1.25rem; border-left:4px solid ${must ? '#F59E0B' : '#16A34A'};">
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:0.5rem; align-items:center;">
          <h3 style="margin:0;">🛠️ Needs Attention ${must ? `<span class="tag" style="background:#FEF3C7; color:#92400E;">${must} item${must !== 1 ? 's' : ''}</span>` : '<span class="tag" style="background:#DCFCE7; color:#166534;">All clear</span>'}</h3>
          <span class="text-secondary" style="font-size:0.78rem;">Click an event to open its profile.</span>
        </div>
        ${['host', 'math', 'count', 'zip', 'eval', 'photo'].filter(k => groups[k]).map(k => `
          <details style="margin-top:0.6rem;">
            <summary style="cursor:pointer; font-weight:600; font-size:0.88rem;">${ISSUE_LABELS[k]} <span class="tag" style="font-size:0.7rem;">${groups[k].length}</span></summary>
            <ul style="margin:0.4rem 0 0.2rem 1.25rem; font-size:0.82rem; line-height:1.7;">
              ${groups[k].map(x => `<li><a href="#" class="attn-link" data-id="${escHtml(x.r.id || '')}" style="color:var(--primary-color); font-weight:600;">${escHtml(x.r.date || '')} \u00b7 ${escHtml(x.r.topic || 'Event')}</a>${k === 'math' ? ' \u2014 ' + escHtml(x.text) : ''}</li>`).join('')}
            </ul>
          </details>`).join('')}
      </div>`;
    targets.forEach(el => { el.innerHTML = html; });
  }

  // ---------- Event profile pop-up ----------
  function openEventProfileModal(entry) {
    const modal = document.getElementById('eventProfileModal');
    const body = document.getElementById('eventProfileBody');
    if (!modal || !body) return;
    const r = entry.rec || null;
    const photos = r ? ((r.photos && r.photos.length) ? r.photos : (r.photoLink ? [r.photoLink] : [])) : (entry.photos && entry.photos.length ? entry.photos : (entry.photoLink ? [entry.photoLink] : []));
    const att = r ? getRecordAttendeeCount(r) : null;
    const codes = r && Array.isArray(r.attendees) ? r.attendees : [];
    const m = (r && r.evalMetrics) || {};
    const evalLabels = { underserved: 'Underserved (1.2.2)', beginner: 'Beginner farmers (1.2.1)', regenerative: 'Adopting regenerative (5.2)', nutrition: 'Good nutrition (6.5)', sustainableAg: 'Sustainable ag (6.4)', gainedKnowledge: 'Gained knowledge', questionsAnswered: 'Questions answered', newConnections: 'New connections', freqFirst: 'First-time attendees', freq1to2: 'Attended 1\u20132 events', freq3to5: 'Attended 3\u20135 events', freq6Plus: 'Attended 6+ events', digitalEvals: 'Digital evaluations', paperEvals: 'Paper evaluations' };
    const evalRows = Object.keys(evalLabels).filter(k => Number(m[k]) > 0).map(k => `<tr><td>${evalLabels[k]}</td><td><strong>${m[k]}</strong></td></tr>`).join('');
    const zc = r && r.zipCounts ? Object.entries(r.zipCounts).sort((a, b) => b[1] - a[1]) : [];
    const issues = r ? eventIssues(r).filter(i => i.k !== 'photo') : [];
    const row = (k, v) => `<div style="display:flex; gap:0.75rem; padding:0.4rem 0; border-bottom:1px solid var(--border-color);"><div style="width:130px; font-size:0.78rem; color:var(--text-secondary); font-weight:600; flex-shrink:0;">${k}</div><div style="flex:1; font-size:0.9rem;">${v}</div></div>`;
    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; flex-wrap:wrap;">
        <div><div style="font-size:0.78rem; color:var(--text-secondary); font-weight:600;">EVENT PROFILE</div><h2 style="margin:0.2rem 0 0.5rem;">${escHtml(entry.focus || (r && r.topic) || 'Event')}</h2></div>
        <div class="no-print"><button type="button" class="btn-secondary btn-sm" onclick="window.print()">\ud83d\udda8\ufe0f Print</button> <button type="button" class="btn-secondary btn-sm" id="btnCloseProfile">Close \u2715</button></div>
      </div>
      ${row('Date', escHtml(entry.date || (r && r.date) || ''))}
      ${row('Hosted by', siteBadge(entry.site || (r ? getSite(r) : ''), r ? !SITE_OPTIONS.includes(r.site) : false))}
      ${row('Category', escHtml(entry.category || (r && r.type) || ''))}
      ${row('Event', escHtml(entry.focus || (r && r.topic) || ''))}
      ${row('Attendees', r ? `<strong>${att}</strong> total${r.registrants ? ` \u00b7 ${r.registrants} registered` : ''}${r.attendeeType ? ` \u00b7 type ${escHtml(r.attendeeType)}` : ''}${codes.length ? `<div style="margin-top:0.4rem; display:flex; flex-wrap:wrap; gap:3px;">${codes.map(a => `<span class="tag" style="font-size:0.7rem;${a.staff ? ' opacity:0.55;' : ''}">${escHtml(attLabel(a))}${a.staff ? ' (staff)' : ''}</span>`).join('')}</div>` : ''}` : escHtml(entry.participants || ''))}
      ${row('Impact', escHtml((r && r.story) || entry.details || '') || '<span style="color:#94A3B8;">No story entered yet.</span>')}
      ${evalRows ? row('Evaluation results', `<table class="data-grid" style="font-size:0.8rem;"><tbody>${evalRows}</tbody></table>`) : ''}
      ${zc.length ? row('Where they live', zc.map(([z, n]) => `<span class="tag" style="font-size:0.72rem;">${z}${ZIP_AREAS[z] ? ' ' + ZIP_AREAS[z] : ''} \u00d7${n}</span>`).join(' ')) : ''}
      ${issues.length ? row('Needs attention', `<ul style="margin:0 0 0 1.1rem; color:#92400E; font-size:0.84rem;">${issues.map(i => `<li>${escHtml(i.t)}</li>`).join('')}</ul>`) : ''}
      ${row('Photo album', photos.length ? `<div style="display:flex; flex-wrap:wrap; gap:8px;">${photos.map(u => `<img src="${escHtml(u)}" class="profile-photo" data-src="${escHtml(u)}" style="width:150px; height:110px; object-fit:cover; border-radius:8px; cursor:zoom-in; border:1px solid var(--border-color);" alt="Event photo">`).join('')}</div>` : '<span style="color:#94A3B8;">No photos attached.</span>')}
    `;
    modal.classList.add('active');
    document.getElementById('btnCloseProfile').onclick = () => modal.classList.remove('active');
    body.querySelectorAll('.profile-photo').forEach(img => img.addEventListener('click', () => openLightbox(img.getAttribute('data-src'), entry.focus || '')));
  }

  // ---------- SNAP / Double Up dollars dashboard ----------
  function renderSnapDashboard() {
    const el = document.getElementById('snapDashboard');
    if (!el) return;
    const rows = getCachedData(SURVEY_KEYS.market);
    if (!rows.length) {
      el.innerHTML = `<p class="text-secondary" style="margin:0;">No SNAP / Double Up entries yet. Enter them under <strong>Target Surveys \u2192 Market Incentives \u2192 Quick Totals</strong> and this view fills in automatically.</p>`;
      return;
    }
    let dollars = 0, dufb = 0, fam = 0;
    const byMonth = {}, byLoc = {};
    rows.forEach(x => {
      const d = parseFloat(x.amount) || 0, b = parseFloat(x.dufb) || 0, q = surveyQty(x);
      dollars += d; dufb += b; fam += q;
      const mk = (x.date || '').substring(0, 7) || '0000-00';
      (byMonth[mk] = byMonth[mk] || { d: 0, b: 0, q: 0, n: 0 });
      byMonth[mk].d += d; byMonth[mk].b += b; byMonth[mk].q += q; byMonth[mk].n += 1;
      const loc = x.location || 'Other';
      (byLoc[loc] = byLoc[loc] || { d: 0, q: 0 });
      byLoc[loc].d += d; byLoc[loc].q += q;
    });
    const months = Object.keys(byMonth).sort();
    const maxD = Math.max(...months.map(k => byMonth[k].d), 1);
    const elapsedWeeks = Math.max(1, (Math.min(new Date(), GRANT_END) - new Date((months[0] || '2026-03') + '-01T00:00:00')) / (7 * 86400000));
    const weeksLeft = Math.max(0, (GRANT_END - new Date()) / (7 * 86400000));
    const projected = dollars + (dollars / elapsedWeeks) * weeksLeft;
    const card = (l, v, s) => `<div style="background:#F0FDF4; border:1px solid #BBF7D0; border-radius:10px; padding:0.7rem 0.9rem;"><div style="font-size:0.74rem; font-weight:600; color:#166534;">${l}</div><div style="font-size:1.35rem; font-weight:700; color:#14532D;">${v}</div><div style="font-size:0.72rem; color:#475569;">${s}</div></div>`;
    el.innerHTML = `
      <div style="display:grid; grid-template-columns:repeat(auto-fill,minmax(170px,1fr)); gap:0.75rem; margin-bottom:1rem;">
        ${card('SNAP + Double Up redeemed', money(dollars), `${rows.length} entr${rows.length !== 1 ? 'ies' : 'y'}`)}
        ${card('of which Double Up bonus', money(dufb), dollars ? `${Math.round((dufb / dollars) * 100)}% of total` : '')}
        ${card('Families', fam, 'counted from entries')}
        ${card('Avg $ per family', fam ? money(dollars / fam) : '\u2014', 'redeemed per family')}
        ${card('Projected by Aug 2027', money(projected), 'straight-line from your pace')}
      </div>
      <div class="table-responsive"><table class="data-grid" style="font-size:0.82rem;">
        <thead><tr><th>Month</th><th>Entries</th><th>Families</th><th>$ redeemed</th><th>Double Up $</th><th style="min-width:160px;"></th></tr></thead>
        <tbody>${months.map(k => `<tr><td>${k}</td><td>${byMonth[k].n}</td><td>${byMonth[k].q}</td><td>${money(byMonth[k].d)}</td><td>${money(byMonth[k].b)}</td><td><div style="background:#E2E8F0; border-radius:6px; height:10px;"><div style="background:#16A34A; width:${Math.max(3, Math.round(byMonth[k].d / maxD * 100))}%; height:10px; border-radius:6px;"></div></div></td></tr>`).join('')}</tbody>
      </table></div>
      <p class="text-secondary" style="font-size:0.75rem; margin:0.6rem 0 0;">By location: ${Object.entries(byLoc).map(([l, v]) => `${escHtml(l)} ${money(v.d)} (${v.q} families)`).join(' \u00b7 ')}</p>`;
  }

  // ---------- Report & Forecast ----------
  function grantFraction(asOf) {
    return Math.min(1, Math.max(0, (asOf - GRANT_START) / (GRANT_END - GRANT_START)));
  }
  function inRange(dateStr, a, b) {
    if (!dateStr) return false;
    const d = new Date(dateStr + 'T00:00:00');
    return !isNaN(d) && d >= a && d <= b;
  }
  function computeGoals(start, end) {
    const ev = reports.filter(r => inRange(r.date, start, end));
    const typeOf = (r) => (r.type || '').toLowerCase();
    const workshops = ev.filter(r => /workshop|training/.test(typeOf(r)));
    const markets = ev.filter(r => /market/.test(typeOf(r)));
    const fests = ev.filter(r => /festival/.test(typeOf(r)));
    const sv = (key) => getCachedData(key).filter(x => inRange(x.date, start, end));
    const mk = sv(SURVEY_KEYS.market), ml = sv(SURVEY_KEYS.mall), cs = sv(SURVEY_KEYS.csa), fm = sv(SURVEY_KEYS.farmer);
    const sumQty = (a) => a.reduce((n, x) => n + surveyQty(x), 0);
    let cohort = 0;
    ev.forEach(r => { const m = r.evalMetrics || {}; cohort += (Number(m.freq3to5) || 0) + (Number(m.freq6Plus) || 0); });
    const counts = {};
    ev.forEach(r => { const seen = new Set(); (r.attendees || []).forEach(a => { if (a && a.code && !a.staff && !seen.has(a.code)) { seen.add(a.code); counts[a.code] = (counts[a.code] || 0) + 1; } }); });
    const verified = Object.values(counts).filter(n => n >= 5).length;
    const mallSites = new Set(ml.map(x => (x.location || '').trim().toLowerCase()).filter(Boolean)).size;
    const cities = new Set(cs.map(x => (x.city || '').trim().toLowerCase()).filter(Boolean)).size;
    return {
      ev, mk, ml, cs, fm, verified, cohort,
      goals: [
        { name: 'On-site trainings', target: 10, actual: workshops.length, mode: 'time', note: 'confirm with the Foundation which sessions count' },
        { name: 'Participants completing the program (self-reported 3+ events)', target: 20, actual: cohort, mode: 'time', unverified: true, note: `Contract needs 5 sessions or 10+ hours. ${verified} confirmed so far by sign-in sheets.` },
        { name: "Farmers' markets held", target: 60, actual: markets.length, mode: 'time', note: 'contract: 40 per year' },
        { name: 'Families using SNAP / Double Up', target: 30, actual: sumQty(mk), mode: 'time' },
        { name: 'Farm-to-Family Food Festivals', target: 3, actual: fests.length, mode: 'time' },
        { name: 'People at Food Festivals', target: 100, actual: fests.reduce((n, r) => n + getRecordAttendeeCount(r), 0), mode: 'time' },
        { name: 'People reached by the MALL', target: 80, actual: sumQty(ml), mode: 'time' },
        { name: 'MALL schools / centers visited', target: 4, actual: mallSites, mode: 'time' },
        { name: 'CSA cities reached', target: 5, actual: cities, mode: 'time' },
        { name: 'Farmers assisted 1-on-1', target: 10, actual: sumQty(fm), mode: 'time' },
        { name: 'Families served at markets (unique)', target: 500, actual: null, mode: 'manual', note: 'not tracked yet' },
        { name: 'Incubator farmers on plots', target: 5, actual: null, mode: 'manual', note: 'not tracked yet' },
        { name: 'Community centers assisted', target: 5, actual: null, mode: 'manual', note: 'not tracked yet' },
        { name: 'Regional nutrition-incentive training', target: 1, actual: null, mode: 'manual', note: 'planned Apr 2027' }
      ]
    };
  }

  function goalStatus(g, f) {
    if (g.actual == null) return { label: 'No data', color: '#64748B', bg: '#F1F5F9', proj: null };
    if (g.unverified && g.actual >= g.target) return { label: 'Self-reported', color: '#92400E', bg: '#FEF3C7', proj: g.actual };
    if (g.actual >= g.target) return { label: 'Met', color: '#166534', bg: '#DCFCE7', proj: g.actual };
    const proj = f > 0.08 ? Math.round(g.actual / f) : null;
    if (proj == null) return { label: 'Too early', color: '#64748B', bg: '#F1F5F9', proj };
    if (proj >= g.target) return { label: 'On pace', color: '#166534', bg: '#DCFCE7', proj };
    if (proj >= g.target * 0.7) return { label: 'At risk', color: '#92400E', bg: '#FEF3C7', proj };
    return { label: 'Behind', color: '#991B1B', bg: '#FEE2E2', proj };
  }

  function renderReport() {
    const host = document.getElementById('reportOutput');
    if (!host) return;
    const sIn = document.getElementById('rp-start'), eIn = document.getElementById('rp-end');
    if (sIn && !sIn.value) sIn.value = '2026-03-01';
    if (eIn && !eIn.value) eIn.value = new Date().toISOString().split('T')[0];
    const start = new Date((sIn.value || '2026-03-01') + 'T00:00:00');
    const end = new Date((eIn.value || new Date().toISOString().split('T')[0]) + 'T23:59:59');
    const f = grantFraction(end);
    const { ev, mk, ml, cs, fm, goals } = computeGoals(start, end);
    const attendees = ev.reduce((n, r) => n + getRecordAttendeeCount(r), 0);
    const rows = goals.map(g => ({ g, st: goalStatus(g, f) }));
    const towns = new Set();
    ev.forEach(r => Object.keys(r.zipCounts || {}).forEach(z => { if (ZIP_AREAS[z]) towns.add(ZIP_AREAS[z]); }));
    const top = [...ev].sort((a, b) => getRecordAttendeeCount(b) - getRecordAttendeeCount(a)).slice(0, 3);
    const photos = [];
    ev.forEach(r => (r.photos || []).forEach(u => { if (photos.length < 6 && !photos.includes(u)) photos.push(u); }));
    const stories = ev.filter(r => r.story && r.story.length > 60).slice(0, 3);
    const m = ev.reduce((a, r) => { const x = r.evalMetrics || {}; ['beginner', 'underserved', 'regenerative', 'gainedKnowledge'].forEach(k => { a[k] = (a[k] || 0) + (Number(x[k]) || 0); }); return a; }, {});
    const fmt = (d) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const elapsedPct = Math.round(f * 100);
    const snapD = mk.reduce((n, x) => n + (parseFloat(x.amount) || 0), 0);
    host.innerHTML = `
      <div class="card" id="reportSheet" style="margin-bottom:1.25rem;">
        <div style="text-align:center; margin-bottom:1rem;">
          <div style="font-size:0.78rem; letter-spacing:0.08em; font-weight:700; color:var(--text-secondary);">W.K. KELLOGG FOUNDATION GRANT \u00b7 PROGRESS REPORT</div>
          <h2 style="margin:0.25rem 0;">UTRGV Agroecology / Hub of Prosperity &amp; Sentli Center</h2>
          <div style="color:var(--text-secondary); font-size:0.9rem;">${fmt(start)} \u2013 ${fmt(end)} \u00b7 ${elapsedPct}% of the grant period elapsed (ends Aug 31, 2027)</div>
        </div>
        <h3>Summary</h3>
        <p style="line-height:1.75;">During this period the project held <strong>${ev.length} events</strong> reaching <strong>${attendees.toLocaleString()} attendances</strong>${towns.size ? ` from <strong>${towns.size} communities</strong> across the Rio Grande Valley` : ''}. ${m.beginner ? `Surveys show <strong>${m.beginner}</strong> beginning farmers and <strong>${m.underserved || 0}</strong> participants from historically underserved groups, with <strong>${m.regenerative || 0}</strong> adopting regenerative practices. ` : ''}${snapD ? `Households redeemed <strong>${money(snapD)}</strong> in SNAP and Double Up Food Bucks at our markets. ` : ''}${ml.length ? `The mobile lab reached <strong>${ml.reduce((n, x) => n + surveyQty(x), 0)}</strong> people. ` : ''}${fm.length ? `<strong>${fm.reduce((n, x) => n + surveyQty(x), 0)}</strong> farmers received one-on-one assistance.` : ''}</p>
        <h3 style="margin-top:1.25rem;">Progress toward grant goals</h3>
        <div class="table-responsive"><table class="data-grid" style="font-size:0.85rem;">
          <thead><tr><th>Goal</th><th>Target</th><th>Actual</th><th>%</th><th>Expected by now</th><th>Projected at end</th><th>Status</th></tr></thead>
          <tbody>${rows.map(({ g, st }) => `<tr>
            <td>${escHtml(g.name)}${g.note ? `<div style="font-size:0.72rem; color:var(--text-secondary);">${escHtml(g.note)}</div>` : ''}</td>
            <td>${g.target}</td>
            <td><strong>${g.actual == null ? '\u2014' : g.actual}</strong></td>
            <td>${g.actual == null ? '\u2014' : Math.round(g.actual / g.target * 100) + '%'}</td>
            <td>${g.mode === 'time' ? Math.round(g.target * f * 10) / 10 : '\u2014'}</td>
            <td>${st.proj == null ? '\u2014' : st.proj}</td>
            <td><span class="tag" style="background:${st.bg}; color:${st.color}; font-weight:700;">${st.label}</span></td></tr>`).join('')}</tbody>
        </table></div>
        <p class="text-secondary" style="font-size:0.75rem;">Projection assumes a steady pace for the rest of the grant (actual \u00f7 share of time elapsed). Seasonal items such as festivals and the April training will not follow a straight line, so read them with that in mind.</p>
        ${top.length ? `<h3 style="margin-top:1.25rem;">Largest events</h3><ul style="margin-left:1.25rem; line-height:1.8;">${top.map(r => `<li><strong>${escHtml(r.topic)}</strong> (${escHtml(r.date)}): ${getRecordAttendeeCount(r)} attendees, hosted by ${getSite(r)}</li>`).join('')}</ul>` : ''}
        ${stories.length ? `<h3 style="margin-top:1.25rem;">Stories from the field</h3>${stories.map(r => `<blockquote style="margin:0.5rem 0; padding:0.5rem 0.9rem; border-left:3px solid var(--primary-color); background:#F8FAFC; font-size:0.88rem; line-height:1.6;">${escHtml(r.story)}<div style="font-size:0.74rem; color:var(--text-secondary); margin-top:0.25rem;">${escHtml(r.topic)} \u00b7 ${escHtml(r.date)}</div></blockquote>`).join('')}` : ''}
        ${photos.length ? `<h3 style="margin-top:1.25rem;">Photos</h3><div style="display:grid; grid-template-columns:repeat(3,1fr); gap:8px;">${photos.map(u => `<img src="${escHtml(u)}" style="width:100%; height:130px; object-fit:cover; border-radius:8px;" alt="Event photo">`).join('')}</div>` : ''}
        <p class="text-secondary" style="font-size:0.72rem; margin-top:1.25rem;">Generated ${new Date().toLocaleString()} from the live project dashboard. Participant details are kept private; this report shows counts only.</p>
      </div>`;
    window.__reportRows = rows;
  }

  function exportReportCsv() {
    const rows = window.__reportRows || [];
    let csv = 'Goal,Target,Actual,Percent,Projected at end,Status\n';
    rows.forEach(({ g, st }) => { csv += `"${g.name.replace(/"/g, '""')}",${g.target},${g.actual == null ? '' : g.actual},${g.actual == null ? '' : Math.round(g.actual / g.target * 100)},${st.proj == null ? '' : st.proj},${st.label}\n`; });
    downloadCsvFile(csv, `Kellogg_Goal_Progress_${new Date().toISOString().split('T')[0]}.csv`);
  }

  // ---------- Public summary (counts only, no personal data) ----------
  function publishPublicSummary() {
    if (!db || !window.STAFF || !['admin', 'editor'].includes(window.STAFF.role)) return;
    try {
      const last = Number(localStorage.getItem('wkkf_public_summary_ts') || 0);
      if (Date.now() - last < 10 * 60 * 1000) return;
      const { ev, mk, ml, cs, fm, goals } = computeGoals(GRANT_START, new Date());
      const towns = new Set();
      ev.forEach(r => Object.keys(r.zipCounts || {}).forEach(z => { if (ZIP_AREAS[z]) towns.add(ZIP_AREAS[z]); }));
      const g = (name) => (goals.find(x => x.name.startsWith(name)) || {}).actual || 0;
      db.collection('public_summary').doc('current').set({
        events: ev.length,
        attendances: ev.reduce((n, r) => n + getRecordAttendeeCount(r), 0),
        trainings: g('On-site trainings'),
        festivals: g('Farm-to-Family'),
        snapFamilies: g('Families using SNAP'),
        snapDollars: Math.round(mk.reduce((n, x) => n + (parseFloat(x.amount) || 0), 0)),
        mallReached: g('People reached by the MALL'),
        farmersAssisted: g('Farmers assisted'),
        communities: towns.size,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }).then(() => localStorage.setItem('wkkf_public_summary_ts', String(Date.now()))).catch(e => console.warn('public summary', e));
    } catch (e) { console.warn(e); }
  }

  function getRecordAttendeeCount(record) {
    if (!record) return 0;
    const namedCount = Array.isArray(record.attendees) ? record.attendees.length : 0;
    const explicitCount = Number(record.attendeeCount);
    if (!isNaN(explicitCount) && explicitCount > 0) {
      return Math.max(explicitCount, namedCount);
    }
    return namedCount;
  }

  function renderEvalBadges(record) {
    const m = record && record.evalMetrics ? record.evalMetrics : {};
    const chips = [];
    if (m.beginner) chips.push(`<span class="tag" style="background:#ECFDF5; color:#065F46; font-size:0.72rem;">🌱 ${m.beginner} Beg. (1.2.1)</span>`);
    if (m.underserved) chips.push(`<span class="tag" style="background:#EFF6FF; color:#1E40AF; font-size:0.72rem;">🤝 ${m.underserved} Underserved (1.2.2)</span>`);
    if (m.regenerative) chips.push(`<span class="tag" style="background:#F0FDF4; color:#166534; font-size:0.72rem;">♻️ ${m.regenerative} Regen (5.2)</span>`);
    if (m.nutrition) chips.push(`<span class="tag" style="background:#FEF3C7; color:#92400E; font-size:0.72rem;">🥗 ${m.nutrition} Nutrition (6.5)</span>`);
    if (m.sustainableAg) chips.push(`<span class="tag" style="background:#ECFEFF; color:#155E75; font-size:0.72rem;">🌾 ${m.sustainableAg} Sust.Ag (6.4)</span>`);
    if (m.gainedKnowledge) chips.push(`<span class="tag" style="background:#F3E8FF; color:#6B21A8; font-size:0.72rem;">💡 ${m.gainedKnowledge} Knowl.</span>`);
    const totalEvals = (Number(m.digitalEvals) || 0) + (Number(m.paperEvals) || 0);
    if (totalEvals > 0) chips.push(`<span class="tag" style="background:#F1F5F9; color:#334155; font-size:0.72rem;">📝 ${totalEvals} Evals</span>`);
    if (chips.length === 0) {
      return `<span style="color: var(--text-secondary); font-size: 0.78rem;">—</span>`;
    }
    return `<div style="display:flex; flex-wrap:wrap; gap:3px; max-width:260px; white-space:normal;">${chips.join('')}</div>`;
  }

  let reports = getCachedData('wkkf_reports');
  if (!reports || reports.length === 0) {
    reports = [...EXCEL_DELIVERABLES_SEED];
  }
  let currentSeasonFilter = 'all';

  // ==========================================
  // Lightbox & Photo Gallery Viewer
  // ==========================================
  function openLightbox(src, caption) {
    const modal = document.getElementById('imageLightboxModal');
    const img = document.getElementById('lightboxImage');
    const cap = document.getElementById('lightboxCaption');
    if (modal && img) {
      img.src = src;
      if (cap) cap.textContent = caption || '';
      modal.classList.add('active');
    }
  }
  window.openLightbox = openLightbox;

  // Helper to render photo thumbnails in table rows
  function renderPhotoCell(record) {
    const photos = record.photos && Array.isArray(record.photos) && record.photos.length > 0 ? record.photos : [];
    const link = record.photoLink || '';

    if (photos.length > 0) {
      let html = `<div class="table-photo-gallery">`;
      photos.forEach(url => {
        html += `<img src="${url}" class="table-thumbnail" onclick="openLightbox('${url}', '${(record.topic || '').replace(/'/g, "\\'")}')" alt="Event photo" title="Click to enlarge">`;
      });
      if (link && link.includes('drive.google.com')) {
        html += `<a href="${link}" target="_blank" style="margin-left: 0.35rem; font-size: 0.75rem; color: var(--primary-color);">📁 Drive</a>`;
      }
      html += `</div>`;
      return html;
    } else if (link) {
      if (link.match(/\.(jpeg|jpg|png|webp|gif)$/i) || link.startsWith('data:image') || link.includes('W.K. Kellogg Foundation Photos')) {
        return `<div class="table-photo-gallery"><img src="${link}" class="table-thumbnail" onclick="openLightbox('${link}', '${(record.topic || '').replace(/'/g, "\\'")}')" alt="Event photo" title="Click to enlarge"></div>`;
      }
      return `<a href="${link}" target="_blank" style="color: var(--primary-color); font-weight: 600; font-size: 0.85rem;">View Album</a>`;
    }
    return `<span style="color: var(--text-secondary); font-size: 0.85rem;">None</span>`;
  }

  // ==========================================
  // Reporting Portal (Airtable-style Live Grid)
  // ==========================================
  const reportingForm = document.getElementById('reportingForm');
  const airtableGridBody = document.querySelector('#airtableGrid tbody');
  const recordCountSpan = document.getElementById('recordCount');
  const filterReportingSeason = document.getElementById('filterReportingSeason');

  // Photo Dropzone, Counter, and File Picker
  let selectedPhotoFiles = [];
  const photoFileInput = document.getElementById('r-photos');
  const photoDropzone = document.getElementById('photoDropzone');
  const photoPreviewGrid = document.getElementById('photoPreviewGrid');
  const photoBatchCounter = document.getElementById('photoBatchCounter');
  const photoActionRow = document.getElementById('photoActionRow');
  const btnClearPhotos = document.getElementById('btnClearPhotos');

  function renderPhotoPreviews() {
    if (!photoPreviewGrid) return;
    photoPreviewGrid.innerHTML = '';
    
    if (selectedPhotoFiles.length > 0) {
      if (photoBatchCounter) {
        photoBatchCounter.style.display = 'inline';
        const estKb = Math.round(selectedPhotoFiles.length * 40);
        photoBatchCounter.textContent = `📸 ${selectedPhotoFiles.length} photo${selectedPhotoFiles.length > 1 ? 's' : ''} ready (~${estKb} KB)`;
      }
      if (photoActionRow) photoActionRow.style.display = 'flex';
    } else {
      if (photoBatchCounter) photoBatchCounter.style.display = 'none';
      if (photoActionRow) photoActionRow.style.display = 'none';
    }

    selectedPhotoFiles.forEach((file, index) => {
      const item = document.createElement('div');
      item.className = 'photo-preview-item';
      
      const img = document.createElement('img');
      img.src = URL.createObjectURL(file);
      item.appendChild(img);

      const btnRemove = document.createElement('button');
      btnRemove.type = 'button';
      btnRemove.className = 'btn-remove-preview';
      btnRemove.innerHTML = '&times;';
      btnRemove.onclick = (e) => {
        e.stopPropagation();
        selectedPhotoFiles.splice(index, 1);
        renderPhotoPreviews();
      };
      item.appendChild(btnRemove);

      photoPreviewGrid.appendChild(item);
    });
  }

  if (btnClearPhotos) {
    btnClearPhotos.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedPhotoFiles = [];
      if (photoFileInput) photoFileInput.value = '';
      renderPhotoPreviews();
    });
  }

  // Quick Date Buttons
  const btnQuickDateToday = document.getElementById('btnQuickDateToday');
  const btnQuickDateYesterday = document.getElementById('btnQuickDateYesterday');
  const rDateInput = document.getElementById('r-date');

  if (btnQuickDateToday && rDateInput) {
    btnQuickDateToday.addEventListener('click', () => {
      rDateInput.value = new Date().toISOString().split('T')[0];
      saveFormDraft();
    });
  }

  if (btnQuickDateYesterday && rDateInput) {
    btnQuickDateYesterday.addEventListener('click', () => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      rDateInput.value = d.toISOString().split('T')[0];
      saveFormDraft();
    });
  }

  // Draft Auto-Save System
  const draftBadge = document.getElementById('draftStatusBadge');
  function saveFormDraft() {
    const draft = {
      date: document.getElementById('r-date')?.value || '',
      type: document.getElementById('r-type')?.value || '',
      topic: document.getElementById('r-topic')?.value || '',
      status: document.getElementById('r-status')?.value || 'N/A',
      story: document.getElementById('r-story')?.value || '',
      photoLink: document.getElementById('r-photo-link')?.value || ''
    };
    try {
      localStorage.setItem('wkkf_reporting_draft', JSON.stringify(draft));
      if (draftBadge && (draft.topic || draft.story)) {
        draftBadge.style.display = 'inline';
      }
    } catch (e) {}
  }

  function restoreFormDraft() {
    try {
      const saved = JSON.parse(localStorage.getItem('wkkf_reporting_draft'));
      if (saved) {
        if (saved.date) document.getElementById('r-date').value = saved.date;
        if (saved.type) document.getElementById('r-type').value = saved.type;
        if (saved.topic) document.getElementById('r-topic').value = saved.topic;
        if (saved.status) document.getElementById('r-status').value = saved.status;
        if (saved.story) document.getElementById('r-story').value = saved.story;
        if (saved.photoLink) document.getElementById('r-photo-link').value = saved.photoLink;
        if (draftBadge && (saved.topic || saved.story)) {
          draftBadge.style.display = 'inline';
        }
      }
    } catch (e) {}
  }

  // Bind draft auto-saving
  ['r-date', 'r-type', 'r-topic', 'r-status', 'r-story', 'r-photo-link'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', saveFormDraft);
      el.addEventListener('change', saveFormDraft);
    }
  });

  restoreFormDraft();

  if (photoFileInput) {
    photoFileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) {
        Array.from(e.target.files).forEach(f => {
          if (f.type.startsWith('image/')) selectedPhotoFiles.push(f);
        });
        renderPhotoPreviews();
      }
    });
  }

  if (photoDropzone) {
    ['dragenter', 'dragover'].forEach(name => {
      photoDropzone.addEventListener(name, (e) => {
        e.preventDefault();
        photoDropzone.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach(name => {
      photoDropzone.addEventListener(name, (e) => {
        e.preventDefault();
        photoDropzone.classList.remove('dragover');
      });
    });
    photoDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      photoDropzone.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files) {
        Array.from(e.dataTransfer.files).forEach(f => {
          if (f.type.startsWith('image/')) selectedPhotoFiles.push(f);
        });
        renderPhotoPreviews();
      }
    });
  }

  function renderReportsGrid() {
    if (!airtableGridBody) return;
    airtableGridBody.innerHTML = '';
    
    const filteredReports = reports.filter(r => {
      if (currentSeasonFilter === 'all') return true;
      return getSeasonFromDate(r.date) === currentSeasonFilter;
    });

    filteredReports.forEach(record => {
      const tr = document.createElement('tr');
      const attendeeCount = getRecordAttendeeCount(record);
      const namedList = Array.isArray(record.attendees) && record.attendees.length > 0
        ? record.attendees.map(a => attLabel(a)).filter(Boolean).join(', ')
        : '';
      const subLabel = namedList
        ? namedList
        : (record.registrants ? `${record.registrants} Registrants` : (record.attendeeType ? `Type: ${record.attendeeType}` : 'Headcount Logged'));
      
      tr.innerHTML = `
        <td>${record.date || 'N/A'}</td>
        <td><span class="tag tag-active">${record.type || 'General'}</span></td>
        <td>
          <select class="site-select" ${document.documentElement.classList.contains('role-viewer') ? 'disabled' : ''} data-id="${record.id || ''}" title="${SITE_OPTIONS.includes(record.site) ? 'Hosted by' : 'Assumed \u2014 please confirm'}" style="padding:2px 4px; border-radius:6px; font-size:0.78rem; font-weight:600; border:1px ${SITE_OPTIONS.includes(record.site) ? 'solid var(--border-color)' : 'dashed #F59E0B'}; background:#fff;">
            ${SITE_OPTIONS.map(o => `<option value="${o}" ${getSite(record) === o ? 'selected' : ''}>${o}</option>`).join('')}
          </select>
        </td>
        <td><strong>${record.topic || 'N/A'}</strong></td>
        <td>
          <div title="${namedList || subLabel}"><strong>👤 ${attendeeCount} Attendee${attendeeCount !== 1 ? 's' : ''}</strong></div>
          <div style="font-size: 0.75rem; color: var(--text-secondary); max-width: 165px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${subLabel}
          </div>
        </td>
        <td>${renderEvalBadges(record)}</td>
        <td>${record.status || 'N/A'}</td>
        <td title="${(record.story || '').replace(/"/g, '&quot;')}">${record.story ? (record.story.length > 42 ? record.story.substring(0, 42) + '...' : record.story) : 'None'}</td>
        <td>${renderPhotoCell(record)}</td>
      `;
      airtableGridBody.appendChild(tr);
    });

    if (recordCountSpan) {
      recordCountSpan.textContent = `${filteredReports.length} Record${filteredReports.length !== 1 ? 's' : ''}`;
    }

    updateCalendarLiveFeeds();
    updateCompiledReport();
    renderZipTable();
    renderParticipants();
  }

  if (filterReportingSeason) {
    filterReportingSeason.addEventListener('change', (e) => {
      currentSeasonFilter = e.target.value;
      renderReportsGrid();
    });
  }

  // Update Live Calendar Month Feeds
  function updateCalendarLiveFeeds() {
    const seasonMap = {
      'summer-2026': document.getElementById('season-events-summer2026'),
      'fall-2026': document.getElementById('season-events-fall2026'),
      'winter-2026': document.getElementById('season-events-winter2026'),
      'spring-2027': document.getElementById('season-events-spring2027'),
      'summer-2027': document.getElementById('season-events-summer2027')
    };

    Object.values(seasonMap).forEach(container => {
      if (container) container.innerHTML = '';
    });

    reports.forEach(r => {
      const season = getSeasonFromDate(r.date);
      const targetContainer = seasonMap[season];
      if (targetContainer) {
        const attendeeCount = getRecordAttendeeCount(r);
        const chip = document.createElement('div');
        chip.className = 'season-event-chip';
        chip.innerHTML = `
          <span><strong>${r.date}:</strong> ${r.topic} (${r.type})</span>
          <span>👥 ${attendeeCount}</span>
        `;
        targetContainer.appendChild(chip);
      }
    });
  }

  // Host (Sentli / UTRGV / Joint) change handler
  if (airtableGridBody) {
    airtableGridBody.addEventListener('change', async (e) => {
      const sel = e.target.closest('.site-select');
      if (!sel) return;
      const id = sel.getAttribute('data-id');
      const rec = reports.find(r => r.id === id);
      if (!rec) { showToast('Could not find that record to update.', 'error'); return; }
      rec.site = sel.value;
      setCachedData('wkkf_reports', reports);
      try {
        if (db && id) {
          await db.collection('wkkf_reports').doc(id).set({ site: sel.value }, { merge: true });
        }
        showToast(`Marked as ${sel.value}.`, 'success');
      } catch (err) {
        console.warn('Site update failed:', err);
        showToast('Saved locally \u2014 cloud sync pending.', 'warning');
      }
      renderReportsGrid();
    });
  }

  // Initial render
  renderReportsGrid();

  // Live Firestore listener for Reports
  if (db) {
    db.collection('wkkf_reports').onSnapshot((snapshot) => {
      const liveRecords = [];
      snapshot.forEach(doc => {
        liveRecords.push({ id: doc.id, ...doc.data() });
      });

      liveRecords.sort((a, b) => {
        const dateA = new Date((a.date || '1970-01-01') + 'T00:00:00').getTime();
        const dateB = new Date((b.date || '1970-01-01') + 'T00:00:00').getTime();
        if (dateB !== dateA) return dateB - dateA;
        const timeA = a.createdAt ? (a.createdAt.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt).getTime()) : 0;
        const timeB = b.createdAt ? (b.createdAt.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt).getTime()) : 0;
        return timeB - timeA;
      });

      reports = liveRecords;
      setCachedData('wkkf_reports', reports);
      renderReportsGrid();
      updateSyncStatus(true, 'Live Cloud Sync Active');
    }, (err) => {
      console.warn("Reports live listener warning:", err);
      updateSyncStatus(false, 'Local Storage (Offline)');
    });
  }

  // Attendee Tabs Logic
  const attendeeTabs = document.querySelectorAll('.attendee-tab');
  const attendeeContents = document.querySelectorAll('.attendee-content');
  
  attendeeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      attendeeTabs.forEach(t => t.classList.remove('active'));
      attendeeContents.forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      const tabTarget = document.getElementById('tab-' + tab.getAttribute('data-tab'));
      if (tabTarget) tabTarget.classList.add('active');
    });
  });

  const btnAddAttendee = document.getElementById('btnAddAttendee');
  const attendeeTableBody = document.querySelector('#attendeeTable tbody');

  function addAttendeeRow() {
    if (!attendeeTableBody) return;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="text" class="att-name" placeholder="Name"></td>
      <td><input type="text" class="att-phone" placeholder="Phone"></td>
      <td><input type="email" class="att-email" placeholder="Email"></td>
      <td><input type="text" class="att-farm" placeholder="Location"></td>
      <td><button type="button" class="btn-remove-row" title="Remove row">×</button></td>
    `;
    tr.querySelector('.btn-remove-row').addEventListener('click', () => tr.remove());
    attendeeTableBody.appendChild(tr);
  }
  
  if (btnAddAttendee) {
    btnAddAttendee.addEventListener('click', addAttendeeRow);
    addAttendeeRow();
  }

  // Handle Reporting Form Submission
  if (reportingForm) {
    reportingForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const submitBtn = reportingForm.querySelector('.btn-submit');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving Record...';
      }

      let attendeesList = [];
      const activeTabEl = document.querySelector('.attendee-tab.active');
      const activeTab = activeTabEl ? activeTabEl.getAttribute('data-tab') : 'manual';
      
      if (activeTab === 'manual') {
        const rows = attendeeTableBody ? attendeeTableBody.querySelectorAll('tr') : [];
        rows.forEach(row => {
          const nameInput = row.querySelector('.att-name');
          const name = nameInput ? nameInput.value.trim() : '';
          if (name) {
            attendeesList.push({
              name: name,
              phone: row.querySelector('.att-phone')?.value.trim() || '',
              email: row.querySelector('.att-email')?.value.trim() || '',
              location: row.querySelector('.att-farm')?.value.trim() || ''
            });
          }
        });
      } else {
        const bulkData = document.getElementById('r-bulk-attendees')?.value.trim() || '';
        if (bulkData) {
          const lines = bulkData.split('\n');
          lines.forEach(line => {
            const cols = line.split('\t');
            if (cols.length > 0 && cols[0].trim()) {
              attendeesList.push({
                name: cols[0] ? cols[0].trim() : '',
                phone: cols[1] ? cols[1].trim() : '',
                email: cols[2] ? cols[2].trim() : '',
                location: cols[3] ? cols[3].trim() : ''
              });
            }
          });
        }
      }

      const uploadProgressBox = document.getElementById('uploadProgressBox');
      const uploadProgressBarFill = document.getElementById('uploadProgressBarFill');
      const uploadProgressText = document.getElementById('uploadProgressText');

      if (uploadProgressBox) {
        uploadProgressBox.style.display = 'block';
        if (uploadProgressBarFill) uploadProgressBarFill.style.width = '5%';
        if (uploadProgressText) uploadProgressText.textContent = 'Preparing submission...';
      }

      function readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      const uploadedPhotoUrls = [];
      const totalPhotos = selectedPhotoFiles.length;

      if (totalPhotos > 0) {
        for (let i = 0; i < totalPhotos; i++) {
          const rawFile = selectedPhotoFiles[i];
          const pct = Math.round(((i + 1) / totalPhotos) * 85);

          if (submitBtn) submitBtn.textContent = `Processing Photo ${i + 1}/${totalPhotos}...`;
          if (uploadProgressBarFill) uploadProgressBarFill.style.width = `${pct}%`;
          if (uploadProgressText) uploadProgressText.textContent = `Optimizing & saving photo ${i + 1} of ${totalPhotos}...`;

          try {
            // Auto compress image to ~35KB to guarantee ultra-fast batch uploads
            const file = await compressImage(rawFile, 960, 960, 0.65);

            if (typeof firebase !== 'undefined' && firebase.storage) {
              const safeName = (file.name || 'photo.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
              const storageRef = firebase.storage().ref('event_photos/' + Date.now() + '_' + safeName);
              const snapshot = await storageRef.put(file);
              const downloadUrl = await snapshot.ref.getDownloadURL();
              uploadedPhotoUrls.push(downloadUrl);
            } else {
              const base64 = await readFileAsDataUrl(file);
              uploadedPhotoUrls.push(base64);
            }
          } catch (storageErr) {
            console.warn("Storage upload fallback for file:", storageErr);
            try {
              const compressedFile = await compressImage(rawFile, 720, 720, 0.55);
              const base64 = await readFileAsDataUrl(compressedFile);
              uploadedPhotoUrls.push(base64);
            } catch (readErr) {
              console.error("Failed to read image file:", readErr);
            }
          }
        }
      }

      if (uploadProgressBarFill) uploadProgressBarFill.style.width = '95%';
      if (uploadProgressText) uploadProgressText.textContent = 'Finalizing & syncing record...';
      if (submitBtn) submitBtn.textContent = 'Saving Record...';

      const rawPhotoLink = document.getElementById('r-photo-link')?.value.trim() || '';

      // Names/emails/phones go to the staff-only registry; the event keeps participant codes only.
      const codedAttendees = [];
      try {
        for (const a of attendeesList) {
          const c = await resolveParticipant(a);
          if (c) codedAttendees.push(c);
        }
      } catch (regErr) {
        console.error('Participant registry error:', regErr);
        showToast('Could not save participants (' + (regErr.code || regErr.message || 'error') + '). Nothing was submitted.', 'error');
        if (uploadProgressBox) uploadProgressBox.style.display = 'none';
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Submit Record'; }
        return;
      }
      const parseOptNum = (id) => {
        const raw = document.getElementById(id)?.value;
        if (raw === undefined || raw === null || String(raw).trim() === '') return null;
        const n = Number(raw);
        return isNaN(n) ? null : n;
      };

      const explicitHeadcount = parseOptNum('r-attendee-count');
      const computedAttendeeCount = explicitHeadcount !== null ? Math.max(explicitHeadcount, attendeesList.length) : attendeesList.length;

      const evalMetrics = {};
      const evalFieldMap = {
        underserved: 'r-eval-underserved',
        beginner: 'r-eval-beginner',
        regenerative: 'r-eval-regen',
        nutrition: 'r-eval-nutrition',
        sustainableAg: 'r-eval-sustag',
        gainedKnowledge: 'r-eval-knowledge',
        questionsAnswered: 'r-eval-questions',
        newConnections: 'r-eval-connections',
        freqFirst: 'r-eval-freq-first',
        freq1to2: 'r-eval-freq-1to2',
        freq3to5: 'r-eval-freq-3to5',
        freq6Plus: 'r-eval-freq-6plus',
        digitalEvals: 'r-eval-digital',
        paperEvals: 'r-eval-paper'
      };
      Object.entries(evalFieldMap).forEach(([k, elId]) => {
        const val = parseOptNum(elId);
        if (val !== null) evalMetrics[k] = val;
      });

      const newRecord = {
        date: document.getElementById('r-date')?.value || new Date().toISOString().split('T')[0],
        type: document.getElementById('r-type')?.value || 'Workshop',
        topic: document.getElementById('r-topic')?.value || '',
        status: document.getElementById('r-status')?.value || 'N/A',
        story: document.getElementById('r-story')?.value || '',
        registrants: parseOptNum('r-registrants'),
        attendeeCount: computedAttendeeCount,
        attendeeType: document.getElementById('r-attendee-type')?.value || '',
        site: document.getElementById('r-site')?.value || '',
        zipCounts: (() => {
          const zc = {};
          (document.getElementById('r-zips')?.value || '').split(/[\s,;]+/).forEach(z => {
            if (/^\d{5}$/.test(z)) zc[z] = (zc[z] || 0) + 1;
          });
          return zc;
        })(),
        evalMetrics: evalMetrics,
        photoLink: rawPhotoLink || (uploadedPhotoUrls.length > 0 ? uploadedPhotoUrls[0] : ''),
        photos: uploadedPhotoUrls,
        attendees: codedAttendees
      };

      try {
        if (db) {
          await db.collection('wkkf_reports').add({
            ...newRecord,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
          });
          showToast(`Record with ${uploadedPhotoUrls.length} photos synced to cloud!`, "success");
        } else {
          reports.unshift(newRecord);
          setCachedData('wkkf_reports', reports);
          renderReportsGrid();
          showToast("Saved locally in browser (Offline Mode).", "warning");
        }

        // Clear Form & Draft
        reportingForm.reset();
        selectedPhotoFiles = [];
        renderPhotoPreviews();
        try {
          localStorage.removeItem('wkkf_reporting_draft');
          if (draftBadge) draftBadge.style.display = 'none';
        } catch (e) {}

        if (attendeeTableBody) {
          attendeeTableBody.innerHTML = '';
          addAttendeeRow();
        }
      } catch (err) {
        console.error("Error submitting report to Firestore:", err);
        reports.unshift(newRecord);
        setCachedData('wkkf_reports', reports);
        renderReportsGrid();
        showToast("Saved locally — cloud sync pending (" + (err.code || "restricted") + ")", "warning");
      } finally {
        if (uploadProgressBox) uploadProgressBox.style.display = 'none';
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Submit Record';
        }
      }
    });
  }

  // ==========================================
  // Target Surveys & KPIs (Live & Cached)
  // ==========================================
  const surveyTabsBtn = document.querySelectorAll('.survey-tab');
  const surveyPanels = document.querySelectorAll('.survey-panel');
  
  surveyTabsBtn.forEach(tab => {
    tab.addEventListener('click', () => {
      surveyTabsBtn.forEach(t => t.classList.remove('active'));
      surveyPanels.forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      const targetPanel = document.getElementById(tab.getAttribute('data-target'));
      if (targetPanel) targetPanel.classList.add('active');
    });
  });

  function renderSurveyGrid(key, tbodyId, countId, rowRenderer) {
    const data = getCachedData(key);
    const tbody = document.querySelector(`#${tbodyId} tbody`);
    if (tbody) {
      tbody.innerHTML = '';
      data.forEach((item, i) => {
        const tr = rowRenderer(item);
        tr.insertAdjacentHTML('beforeend',
          `<td>${item.summary ? '\u00d7' + surveyQty(item) : '1'}</td>` +
          `<td>${siteBadge(item.site || '', false)}</td>` +
          `<td><button type="button" class="btn-del-survey" data-key="${key}" data-id="${item.id || ''}" data-idx="${i}" title="Delete this entry" style="background:none; border:none; color:#B91C1C; cursor:pointer; font-size:1rem;">\u2715</button></td>`);
        tbody.appendChild(tr);
      });
    }
    const countSpan = document.getElementById(countId);
    if (countSpan) countSpan.textContent = data.reduce((n, it) => n + surveyQty(it), 0);
    updateCompiledReport();
  }

  const renderMarket = () => renderSurveyGrid(SURVEY_KEYS.market, 'gridMarket', 'count-market', (r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.date || 'N/A'}</td><td>${r.location || 'N/A'}</td><td>${r.used || 'N/A'}</td><td>${r.amount ? '$'+r.amount : 'N/A'}</td><td>${r.first || 'N/A'}</td>`;
    return tr;
  });

  const renderMall = () => renderSurveyGrid(SURVEY_KEYS.mall, 'gridMall', 'count-mall', (r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.date || 'N/A'}</td><td>${r.location || 'N/A'}</td><td>${r.zip || 'N/A'}</td><td>${r.learned || 'N/A'}</td><td>${r.materials || 'None'}</td>`;
    return tr;
  });

  const renderCsa = () => renderSurveyGrid(SURVEY_KEYS.csa, 'gridCsa', 'count-csa', (r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.date || 'N/A'}</td><td>${r.city || 'N/A'}</td><td>${r.size || 'N/A'}</td><td>${r.enrolled || 'N/A'}</td>`;
    return tr;
  });

  const renderFarmer = () => renderSurveyGrid(SURVEY_KEYS.farmer, 'gridFarmer', 'count-farmer', (r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.date || 'N/A'}</td><td>${r.name || 'N/A'}</td><td>${r.size || 'N/A'}</td><td title="${r.topics || ''}">${(r.topics || '').substring(0, 20)}...</td><td title="${r.barriers || ''}">${r.barriers ? r.barriers.substring(0, 20) + '...' : 'None'}</td>`;
    return tr;
  });

  // Initial renders
  renderMarket(); renderMall(); renderCsa(); renderFarmer();

  // Quick Totals / One-at-a-time toggle
  function setSurveyMode(key, mode) {
    const ids = { Market: ['formMarketSum', 'formMarket'], Mall: ['formMallSum', 'formMall'], Csa: ['formCsaSum', 'formCsa'], Farmer: ['formFarmerSum', 'formFarmer'] }[key];
    if (!ids) return;
    document.getElementById(ids[0]).style.display = mode === 'summary' ? '' : 'none';
    document.getElementById(ids[1]).style.display = mode === 'single' ? '' : 'none';
    document.querySelectorAll(`.mode-btn[data-key="${key}"]`).forEach(b => {
      const on = b.getAttribute('data-mode') === mode;
      b.style.cssText = `padding:0.4rem 0.8rem; border-radius:8px; font-size:0.8rem; font-weight:600; cursor:pointer; border:1px solid var(--primary-color); background:${on ? 'var(--primary-color)' : '#fff'}; color:${on ? '#fff' : 'var(--primary-color)'};`;
    });
  }
  ['Market', 'Mall', 'Csa', 'Farmer'].forEach(k => setSurveyMode(k, 'summary'));
  document.addEventListener('click', (e) => {
    const mb = e.target.closest('.mode-btn');
    if (mb) setSurveyMode(mb.getAttribute('data-key'), mb.getAttribute('data-mode'));
  });

  // Delete a survey entry
  const SURVEY_RENDERERS = { [SURVEY_KEYS.market]: renderMarket, [SURVEY_KEYS.mall]: renderMall, [SURVEY_KEYS.csa]: renderCsa, [SURVEY_KEYS.farmer]: renderFarmer };
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.btn-del-survey');
    if (!btn) return;
    if (!confirm('Delete this entry? This cannot be undone.')) return;
    const key = btn.getAttribute('data-key');
    const id = btn.getAttribute('data-id');
    const idx = Number(btn.getAttribute('data-idx'));
    try {
      if (db && id) {
        await db.collection(key).doc(id).delete();
        showToast('Entry deleted.', 'success');
      } else {
        const data = getCachedData(key);
        data.splice(idx, 1);
        setCachedData(key, data);
        SURVEY_RENDERERS[key]();
        showToast('Entry deleted.', 'success');
      }
    } catch (err) {
      console.warn('Delete failed:', err);
      showToast('Could not delete (' + (err.code || 'error') + ').', 'error');
    }
  });

  if (db) {
    const surveyConfigs = [
      { key: SURVEY_KEYS.market, renderer: renderMarket },
      { key: SURVEY_KEYS.mall, renderer: renderMall },
      { key: SURVEY_KEYS.csa, renderer: renderCsa },
      { key: SURVEY_KEYS.farmer, renderer: renderFarmer }
    ];

    surveyConfigs.forEach(({ key, renderer }) => {
      db.collection(key).onSnapshot((snapshot) => {
        const liveData = [];
        snapshot.forEach(doc => liveData.push({ id: doc.id, ...doc.data() }));
        
        liveData.sort((a, b) => {
          const timeA = a.createdAt ? (a.createdAt.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt).getTime()) : new Date(a.date || 0).getTime();
          const timeB = b.createdAt ? (b.createdAt.toMillis ? b.createdAt.toMillis() : new Date(b.date || 0).getTime()) : new Date(b.date || 0).getTime();
          return timeB - timeA;
        });

        setCachedData(key, liveData);
        renderer();
      }, (err) => {
        console.warn(`Survey live listener warning for ${key}:`, err);
      });
    });
  }

  const bindSurveyForm = (formId, key, extractor, renderer) => {
    const form = document.getElementById(formId);
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = form.querySelector('.btn-submit');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving...';
      }

      const newRecord = extractor();

      try {
        if (db) {
          await db.collection(key).add({
            ...newRecord,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
          });
          showToast("Survey entry saved & synced to cloud!", "success");
        } else {
          const localData = getCachedData(key);
          localData.unshift(newRecord);
          setCachedData(key, localData);
          renderer();
          showToast("Saved survey locally (Offline Mode).", "warning");
        }

        form.reset();
      } catch (err) {
        console.error(`Error saving survey to ${key}:`, err);
        const localData = getCachedData(key);
        localData.unshift(newRecord);
        setCachedData(key, localData);
        renderer();
        showToast("Saved locally — cloud permission warning (" + (err.code || "offline") + ")", "warning");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Save Survey';
        }
      }
    });
  };

  bindSurveyForm('formMarket', SURVEY_KEYS.market, () => ({
    date: document.getElementById('sm-date')?.value || new Date().toISOString().split('T')[0],
    location: document.getElementById('sm-location')?.value || '',
    used: document.getElementById('sm-used')?.value || 'Yes',
    amount: document.getElementById('sm-amount')?.value || '',
    first: document.getElementById('sm-first')?.value || 'No',
    site: document.getElementById('sm-site')?.value || ''
  }), renderMarket);

  bindSurveyForm('formMall', SURVEY_KEYS.mall, () => ({
    date: document.getElementById('sl-date')?.value || new Date().toISOString().split('T')[0],
    location: document.getElementById('sl-location')?.value || '',
    zip: document.getElementById('sl-zip')?.value || '',
    learned: document.getElementById('sl-learned')?.value || 'Yes',
    materials: document.getElementById('sl-materials')?.value || '',
    site: document.getElementById('sl-site')?.value || ''
  }), renderMall);

  bindSurveyForm('formCsa', SURVEY_KEYS.csa, () => ({
    date: document.getElementById('sc-date')?.value || new Date().toISOString().split('T')[0],
    city: document.getElementById('sc-city')?.value || '',
    size: document.getElementById('sc-size')?.value || '',
    enrolled: document.getElementById('sc-enrolled')?.value || 'Yes',
    site: document.getElementById('sc-site')?.value || ''
  }), renderCsa);

  bindSurveyForm('formFarmer', SURVEY_KEYS.farmer, () => ({
    date: document.getElementById('sf-date')?.value || new Date().toISOString().split('T')[0],
    name: document.getElementById('sf-name')?.value || '',
    size: document.getElementById('sf-size')?.value || '',
    topics: document.getElementById('sf-topics')?.value || '',
    barriers: document.getElementById('sf-barriers')?.value || '',
    site: document.getElementById('sf-site')?.value || ''
  }), renderFarmer);

  // Quick-totals forms
  const todayIso = () => new Date().toISOString().split('T')[0];
  bindSurveyForm('formMarketSum', SURVEY_KEYS.market, () => ({
    date: document.getElementById('sm-s-date')?.value || todayIso(),
    location: document.getElementById('sm-s-location')?.value || '',
    used: 'Yes',
    amount: document.getElementById('sm-s-amount')?.value || '',
    dufb: document.getElementById('sm-s-dufb')?.value || '',
    first: '',
    count: Number(document.getElementById('sm-s-count')?.value) || 0,
    summary: true,
    site: document.getElementById('sm-s-site')?.value || ''
  }), renderMarket);

  bindSurveyForm('formMallSum', SURVEY_KEYS.mall, () => ({
    date: document.getElementById('sl-s-date')?.value || todayIso(),
    location: document.getElementById('sl-s-location')?.value || '',
    zip: '',
    learned: 'Yes',
    materials: document.getElementById('sl-s-materials')?.value || '',
    count: Number(document.getElementById('sl-s-count')?.value) || 0,
    summary: true,
    site: document.getElementById('sl-s-site')?.value || ''
  }), renderMall);

  bindSurveyForm('formCsaSum', SURVEY_KEYS.csa, () => ({
    date: document.getElementById('sc-s-date')?.value || todayIso(),
    city: document.getElementById('sc-s-city')?.value || '',
    size: '',
    enrolled: '',
    households: Number(document.getElementById('sc-s-count')?.value) || 0,
    summary: true,
    site: document.getElementById('sc-s-site')?.value || ''
  }), renderCsa);

  bindSurveyForm('formFarmerSum', SURVEY_KEYS.farmer, () => ({
    date: document.getElementById('sf-s-date')?.value || todayIso(),
    name: '(totals)',
    size: '',
    topics: document.getElementById('sf-s-topics')?.value || '',
    barriers: '',
    count: Number(document.getElementById('sf-s-count')?.value) || 0,
    summary: true,
    site: document.getElementById('sf-s-site')?.value || ''
  }), renderFarmer);

  // ==========================================
  // Compiled Executive Report Calculations
  // ==========================================
  function updateCompiledReport() {
    try { renderSnapDashboard(); renderAttention(); renderReport(); } catch (e) { console.warn('dashboard extras:', e); }
    const marketSurveys = getCachedData(SURVEY_KEYS.market);
    const mallSurveys = getCachedData(SURVEY_KEYS.mall);
    const csaSurveys = getCachedData(SURVEY_KEYS.csa);
    const farmerSurveys = getCachedData(SURVEY_KEYS.farmer);

    // 1. Trainings count & attendees
    const workshopsOnlyCount = reports.filter(r => {
      const t = (r.type || '').toLowerCase();
      return t.includes('workshop') || t.includes('training');
    }).length;
    const trainingsCount = workshopsOnlyCount > 0 ? workshopsOnlyCount : reports.length;
    let totalAttendees = 0;
    const attendeeSet = new Set();
    const staffExcludeRe = /^(maria gonzalez|katelyn amador|katy amador|quinn mejia|sofia mejia|jj alaniz|stephanie kasper|dr\.?\s*alexis racelis|sentli operations team|sentli team representative)$/i;

    const totals = {
      registrants: 0,
      attendees: 0,
      underserved: 0,
      beginner: 0,
      regenerative: 0,
      nutrition: 0,
      sustainableAg: 0,
      gainedKnowledge: 0,
      questionsAnswered: 0,
      freqFirst: 0,
      freq1to2: 0,
      freq3to5: 0,
      freq6Plus: 0,
      newConnections: 0,
      digitalEvals: 0,
      paperEvals: 0
    };

    reports.forEach(r => {
      const count = getRecordAttendeeCount(r);
      totalAttendees += count;
      totals.attendees += count;
      if (Number(r.registrants) > 0) totals.registrants += Number(r.registrants);

      const m = r.evalMetrics || {};
      if (Number(m.underserved) > 0) totals.underserved += Number(m.underserved);
      if (Number(m.beginner) > 0) totals.beginner += Number(m.beginner);
      if (Number(m.regenerative) > 0) totals.regenerative += Number(m.regenerative);
      if (Number(m.nutrition) > 0) totals.nutrition += Number(m.nutrition);
      if (Number(m.sustainableAg) > 0) totals.sustainableAg += Number(m.sustainableAg);
      if (Number(m.gainedKnowledge) > 0) totals.gainedKnowledge += Number(m.gainedKnowledge);
      if (Number(m.questionsAnswered) > 0) totals.questionsAnswered += Number(m.questionsAnswered);
      if (Number(m.freqFirst) > 0) totals.freqFirst += Number(m.freqFirst);
      if (Number(m.freq1to2) > 0) totals.freq1to2 += Number(m.freq1to2);
      if (Number(m.freq3to5) > 0) totals.freq3to5 += Number(m.freq3to5);
      if (Number(m.freq6Plus) > 0) totals.freq6Plus += Number(m.freq6Plus);
      if (Number(m.newConnections) > 0) totals.newConnections += Number(m.newConnections);
      if (Number(m.digitalEvals) > 0) totals.digitalEvals += Number(m.digitalEvals);
      if (Number(m.paperEvals) > 0) totals.paperEvals += Number(m.paperEvals);

      if (r.attendees && Array.isArray(r.attendees)) {
        r.attendees.forEach(a => {
          if (a.staff) return;
          if (a.code) { attendeeSet.add(a.code); return; }
          const cleanName = (a.name || '').trim();
          if (cleanName && !staffExcludeRe.test(cleanName)) {
            attendeeSet.add(cleanName.toLowerCase().replace(/^thomas\s+/, 'tom '));
          }
        });
      }
    });

    const elTrainingsCount = document.getElementById('kpi-trainings-count');
    const elTrainingsBar = document.getElementById('kpi-trainings-bar');
    const elAttendeesTotal = document.getElementById('kpi-attendees-total');
    if (elTrainingsCount) elTrainingsCount.textContent = trainingsCount;
    if (elTrainingsBar) elTrainingsBar.style.width = Math.min(100, Math.round((trainingsCount / 10) * 100)) + '%';
    if (elAttendeesTotal) elAttendeesTotal.textContent = `${totalAttendees} (${reports.length} Total Events)`;

    // 2. Graduates / Multi-Session Cohort (3–5 & 6+ evaluation cohort or unique community participants)
    const repeatEvalCohort = totals.freq3to5 + totals.freq6Plus;
    const graduatesCount = Math.max(repeatEvalCohort, attendeeSet.size);
    const elGraduatesCount = document.getElementById('kpi-graduates-count');
    const elGraduatesBar = document.getElementById('kpi-graduates-bar');
    if (elGraduatesCount) elGraduatesCount.textContent = repeatEvalCohort > 0 ? repeatEvalCohort : graduatesCount;
    if (elGraduatesBar) elGraduatesBar.style.width = Math.min(100, Math.round(((repeatEvalCohort > 0 ? repeatEvalCohort : graduatesCount) / 20) * 100)) + '%';

    // 2B. Render WKKF Outcome Summary Strip & 19-Column Deliverables Matrix
    const summaryStrip = document.getElementById('wkkfOutcomeSummaryStrip');
    if (summaryStrip) {
      const totalEvals = totals.digitalEvals + totals.paperEvals;
      const cards = [
        { label: 'Total Attendees (3.1)', val: totals.attendees, sub: `${totals.registrants} Pre-Registrants · ${reports.length} Events`, bg: '#ECFDF5', border: '#A7F3D0', color: '#065F46' },
        { label: 'Underserved / Socially Disadv. (1.2.2)', val: totals.underserved, sub: 'Historically underserved growers & youth', bg: '#EFF6FF', border: '#BFDBFE', color: '#1E40AF' },
        { label: 'Beginner Farmers (1.2.1)', val: totals.beginner, sub: 'New & beginning producers trained', bg: '#F0FDF4', border: '#BBF7D0', color: '#166534' },
        { label: 'Adopting Regenerative (5.2)', val: totals.regenerative, sub: 'Implementing soil & organic practices', bg: '#ECFEFF', border: '#A5F3FC', color: '#155E75' },
        { label: 'Good Nutrition (6.5)', val: totals.nutrition, sub: 'Healthy eating & food preservation', bg: '#FEF3C7', border: '#FDE68A', color: '#92400E' },
        { label: 'Sustainable Ag (6.4)', val: totals.sustainableAg, sub: 'Conservation agriculture adoption', bg: '#F0FDF4', border: '#86EFAC', color: '#14532D' },
        { label: 'Gained Knowledge', val: totals.gainedKnowledge, sub: `${totals.questionsAnswered} Questions Ans. · ${totals.newConnections} New Connections`, bg: '#FAF5FF', border: '#E9D5FF', color: '#6B21A8' },
        { label: 'Repeat Cohort & Evals', val: `${totals.freq3to5 + totals.freq6Plus} Multi-Session`, sub: `${totals.freqFirst} 1st-Time · ${totals.freq1to2} (1–2) · ${totals.freq3to5} (3–5) · ${totals.freq6Plus} (6+) · ${totalEvals} Evals`, bg: '#F8FAFC', border: '#CBD5E1', color: '#1E293B' }
      ];
      summaryStrip.innerHTML = cards.map(c => `
        <div style="background:${c.bg}; border:1px solid ${c.border}; border-radius:10px; padding:0.75rem 0.9rem;">
          <div style="font-size:0.74rem; font-weight:600; color:${c.color}; opacity:0.9;">${c.label}</div>
          <div style="font-size:1.35rem; font-weight:700; color:${c.color}; margin:0.2rem 0;">${c.val}</div>
          <div style="font-size:0.72rem; color:#475569;">${c.sub}</div>
        </div>
      `).join('');
    }

    const matrixTbody = document.querySelector('#wkkfOutcomeMatrixTable tbody');
    const matrixTfoot = document.querySelector('#wkkfOutcomeMatrixTable tfoot');
    if (matrixTbody) {
      const sortedAsc = [...reports].sort((a, b) => new Date((a.date || '1970-01-01') + 'T00:00:00') - new Date((b.date || '1970-01-01') + 'T00:00:00'));
      const fmtCell = (v) => (v !== undefined && v !== null && v !== '' && !isNaN(Number(v))) ? Number(v) : '<span style="color:#94A3B8;">—</span>';
      matrixTbody.innerHTML = sortedAsc.map(r => {
        const m = r.evalMetrics || {};
        const att = getRecordAttendeeCount(r);
        return `
          <tr>
            <td><strong>${r.topic || 'Event'}</strong></td>
            <td>${r.date || 'N/A'}</td>
            <td>${fmtCell(r.registrants)}</td>
            <td><strong>${att}</strong></td>
            <td>${fmtCell(m.underserved)}</td>
            <td>${fmtCell(m.beginner)}</td>
            <td>${fmtCell(m.regenerative)}</td>
            <td>${fmtCell(m.nutrition)}</td>
            <td>${fmtCell(m.sustainableAg)}</td>
            <td>${fmtCell(m.gainedKnowledge)}</td>
            <td>${fmtCell(m.questionsAnswered)}</td>
            <td>${fmtCell(m.freqFirst)}</td>
            <td>${fmtCell(m.freq1to2)}</td>
            <td>${fmtCell(m.freq3to5)}</td>
            <td>${fmtCell(m.freq6Plus)}</td>
            <td>${fmtCell(m.newConnections)}</td>
            <td>${r.attendeeType ? `<span class="tag tag-primary">${r.attendeeType}</span>` : '<span style="color:#94A3B8;">—</span>'}</td>
            <td>${fmtCell(m.digitalEvals)}</td>
            <td>${fmtCell(m.paperEvals)}</td>
          </tr>
        `;
      }).join('');

      if (matrixTfoot) {
        matrixTfoot.innerHTML = `
          <tr style="background:#F1F5F9; font-weight:700; border-top:2px solid var(--border-color);">
            <td>Total (${sortedAsc.length} Events)</td>
            <td>Jun – Nov 2026</td>
            <td>${totals.registrants}</td>
            <td>${totals.attendees}</td>
            <td>${totals.underserved}</td>
            <td>${totals.beginner}</td>
            <td>${totals.regenerative}</td>
            <td>${totals.nutrition}</td>
            <td>${totals.sustainableAg}</td>
            <td>${totals.gainedKnowledge}</td>
            <td>${totals.questionsAnswered}</td>
            <td>${totals.freqFirst}</td>
            <td>${totals.freq1to2}</td>
            <td>${totals.freq3to5}</td>
            <td>${totals.freq6Plus}</td>
            <td>${totals.newConnections}</td>
            <td>—</td>
            <td>${totals.digitalEvals}</td>
            <td>${totals.paperEvals}</td>
          </tr>
        `;
      }
    }

    // 3. SNAP / DUFB Families
    const snapFamilies = marketSurveys.reduce((n, x) => n + surveyQty(x), 0);
    let totalSnapDollars = 0;
    marketSurveys.forEach(s => {
      if (s.amount) {
        const val = parseFloat(s.amount);
        if (!isNaN(val)) totalSnapDollars += val;
      }
    });
    const elSnapFamilies = document.getElementById('kpi-snap-families');
    const elSnapBar = document.getElementById('kpi-snap-bar');
    const elSnapDollars = document.getElementById('kpi-snap-dollars');
    if (elSnapFamilies) elSnapFamilies.textContent = snapFamilies;
    if (elSnapBar) elSnapBar.style.width = Math.min(100, Math.round((snapFamilies / 30) * 100)) + '%';
    if (elSnapDollars) elSnapDollars.textContent = `$${totalSnapDollars.toFixed(2)}`;

    // 4. MALL Outreach Reach
    const mallCount = mallSurveys.reduce((n, x) => n + surveyQty(x), 0);
    const mallLocations = new Set();
    mallSurveys.forEach(s => {
      if (s.location) mallLocations.add(s.location.trim().toLowerCase());
    });
    const elMallCount = document.getElementById('kpi-mall-count');
    const elMallBar = document.getElementById('kpi-mall-bar');
    const elMallLocations = document.getElementById('kpi-mall-locations');
    if (elMallCount) elMallCount.textContent = mallCount;
    if (elMallBar) elMallBar.style.width = Math.min(100, Math.round((mallCount / 80) * 100)) + '%';
    if (elMallLocations) elMallLocations.textContent = mallLocations.size;

    // 5. CSA Distribution Reach
    const csaCities = new Set();
    let totalCsaHouseholds = 0;
    csaSurveys.forEach(s => {
      if (s.city) csaCities.add(s.city.trim().toLowerCase());
      totalCsaHouseholds += s.summary ? (Number(s.households) || 0) : 1;
    });
    const elCsaCities = document.getElementById('kpi-csa-cities');
    const elCsaBar = document.getElementById('kpi-csa-bar');
    const elCsaHouseholds = document.getElementById('kpi-csa-households');
    if (elCsaCities) elCsaCities.textContent = csaCities.size;
    if (elCsaBar) elCsaBar.style.width = Math.min(100, Math.round((csaCities.size / 5) * 100)) + '%';
    if (elCsaHouseholds) elCsaHouseholds.textContent = totalCsaHouseholds;

    // 6. Farmer TA
    const farmerCount = farmerSurveys.reduce((n, x) => n + surveyQty(x), 0);
    const elFarmerCount = document.getElementById('kpi-farmer-count');
    const elFarmerBar = document.getElementById('kpi-farmer-bar');
    if (elFarmerCount) elFarmerCount.textContent = farmerCount;
    if (elFarmerBar) elFarmerBar.style.width = Math.min(100, Math.round((farmerCount / 10) * 100)) + '%';

    // 7. Monthly Aggregated Summary Breakdown Table
    const monthlySummaryBody = document.querySelector('#compiledMonthlyTable tbody');
    if (monthlySummaryBody) {
      monthlySummaryBody.innerHTML = '';
      const monthsMap = {};

      const recordMonths = [...reports, ...marketSurveys, ...mallSurveys, ...csaSurveys, ...farmerSurveys];
      recordMonths.forEach(item => {
        const m = formatMonthName(item.date);
        const sortKey = item.date ? item.date.substring(0, 7) : '0000-00';
        if (m !== 'N/A' && !monthsMap[m]) {
          monthsMap[m] = { month: m, sortKey, events: 0, attendees: 0, snap: 0, mall: 0, farmer: 0 };
        }
      });

      reports.forEach(r => {
        const m = formatMonthName(r.date);
        if (monthsMap[m]) {
          monthsMap[m].events += 1;
          monthsMap[m].attendees += getRecordAttendeeCount(r);
        }
      });
      marketSurveys.forEach(s => {
        const m = formatMonthName(s.date);
        if (monthsMap[m]) monthsMap[m].snap += surveyQty(s);
      });
      mallSurveys.forEach(s => {
        const m = formatMonthName(s.date);
        if (monthsMap[m]) monthsMap[m].mall += surveyQty(s);
      });
      farmerSurveys.forEach(s => {
        const m = formatMonthName(s.date);
        if (monthsMap[m]) monthsMap[m].farmer += surveyQty(s);
      });

      const monthList = Object.values(monthsMap).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
      if (monthList.length === 0) {
        monthlySummaryBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-secondary); padding: 1.5rem;">No activity data recorded yet.</td></tr>`;
      } else {
        monthList.forEach(item => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td><strong>${item.month}</strong></td>
            <td><span class="tag tag-active">${item.events} Events</span></td>
            <td>👥 ${item.attendees} Attendees</td>
            <td>🥦 ${item.snap} Families</td>
            <td>🚌 ${item.mall} Individuals</td>
            <td>👩‍🌾 ${item.farmer} Sessions</td>
          `;
          monthlySummaryBody.appendChild(tr);
        });
      }
    }

    // 8. Master Activities & Surveys Log Table
    const masterLogBody = document.querySelector('#masterLogTable tbody');
    const masterLogCount = document.getElementById('masterLogCount');
    if (masterLogBody) {
      masterLogBody.innerHTML = '';
      const allEntries = [];

      reports.forEach(r => {
        const count = getRecordAttendeeCount(r);
        const names = r.attendees ? r.attendees.map(a => attLabel(a)).filter(Boolean).join(', ') : '';
        allEntries.push({
          date: r.date || 'N/A',
          rec: r,
          site: getSite(r),
          category: `Activity (${r.type || 'Event'})`,
          focus: r.topic || 'N/A',
          topic: r.topic || '',
          participants: `${count} Attendee${count !== 1 ? 's' : ''}${names ? ': ' + names : (r.registrants ? ` (${r.registrants} reg.)` : '')}`,
          details: r.story || r.status || 'Completed',
          photoLink: r.photoLink || '',
          photos: r.photos || []
        });
      });

      marketSurveys.forEach(s => {
        allEntries.push({
          date: s.date || 'N/A',
          site: s.site || (/sentli/i.test(s.location || '') ? 'Sentli' : 'UTRGV'),
          category: 'Market Survey',
          focus: s.location || 'Farmers Market',
          topic: s.location || '',
          participants: s.summary ? `${surveyQty(s)} families used SNAP/Double Up` : `SNAP/DUFB Used: ${s.used || 'Yes'}`,
          details: s.summary ? `Total redeemed: $${s.amount || '0'}${s.dufb ? ' (Double Up $' + s.dufb + ')' : ''}` : `Amount: $${s.amount || '0'} | First-time: ${s.first || 'No'}`,
          photoLink: '',
          photos: []
        });
      });

      mallSurveys.forEach(s => {
        allEntries.push({
          date: s.date || 'N/A',
          site: s.site || 'UTRGV',
          category: 'MALL Outreach',
          focus: s.location || 'Mobile Lab',
          topic: s.location || '',
          participants: s.summary ? `${surveyQty(s)} people reached` : `Zip: ${s.zip || 'N/A'}`,
          details: `Learned: ${s.learned || 'Yes'} | Materials: ${s.materials || 'None'}`,
          photoLink: '',
          photos: []
        });
      });

      csaSurveys.forEach(s => {
        allEntries.push({
          date: s.date || 'N/A',
          site: s.site || 'Sentli',
          category: 'CSA Distribution',
          focus: `City: ${s.city || 'N/A'}`,
          topic: s.city || '',
          participants: s.summary ? `${surveyQty(s)} households served` : `Household Size: ${s.size || 'N/A'}`,
          details: s.summary ? 'Quick totals entry' : `SNAP/WIC: ${s.enrolled || 'Yes'}`,
          photoLink: '',
          photos: []
        });
      });

      farmerSurveys.forEach(s => {
        allEntries.push({
          date: s.date || 'N/A',
          site: s.site || 'Sentli',
          category: 'Farmer 1-on-1 TA',
          focus: s.name || 'Farmer',
          topic: s.name || '',
          participants: s.summary ? `${surveyQty(s)} farmers assisted` : `Op Size: ${s.size || 'N/A'}`,
          details: `Topics: ${s.topics || 'Wholesale'} | Barriers: ${s.barriers || 'None'}`,
          photoLink: '',
          photos: []
        });
      });

      allEntries.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

      if (masterLogCount) {
        masterLogCount.textContent = `${allEntries.length} Total Entries`;
      }

      window.__masterEntries = allEntries;
      if (allEntries.length === 0) {
        masterLogBody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-secondary); padding: 1.5rem;">No master log records available.</td></tr>`;
      } else {
        allEntries.forEach(entry => {
          const tr = document.createElement('tr');
          tr.innerHTML = `
            <td>${entry.date}</td>
            <td>${siteBadge(entry.site, false)}</td>
            <td><span class="tag tag-primary">${entry.category}</span></td>
            <td><strong>${entry.focus}</strong></td>
            <td style="max-width: 200px; font-size: 0.8rem;">${entry.participants}</td>
            <td style="max-width: 250px; font-size: 0.8rem;">${entry.details}</td>
            <td>${renderPhotoCell(entry)}</td>
            <td><button type="button" class="btn-secondary btn-sm btn-view-profile" data-idx="${allEntries.indexOf(entry)}" style="white-space:nowrap;">\ud83d\udcc4 View</button></td>
          `;
          masterLogBody.appendChild(tr);
        });
      }
    }
  }

  // ==========================================
  // Participant ZIP Code Table (aggregate, anonymous)
  // ==========================================

  function renderZipTable() {
    const tbody = document.querySelector('#zipTable tbody');
    if (!tbody) return;
    const totals = {};
    let coveredEvents = 0, coveredAttendees = 0, signins = 0;
    reports.forEach(r => {
      if (!r.zipCounts || typeof r.zipCounts !== 'object') return;
      const entries = Object.entries(r.zipCounts).filter(([, n]) => Number(n) > 0);
      if (!entries.length) return;
      coveredEvents++;
      coveredAttendees += getRecordAttendeeCount(r);
      entries.forEach(([z, n]) => { totals[z] = (totals[z] || 0) + Number(n); signins += Number(n); });
    });
    const rows = Object.entries(totals).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const countEl = document.getElementById('zipTotalCount');
    if (countEl) countEl.textContent = `${signins} Sign-ins · ${rows.length} ZIPs`;

    tbody.innerHTML = rows.length === 0
      ? `<tr><td colspan="5" style="text-align:center; color: var(--text-secondary); padding:1rem;">No ZIP codes entered yet.</td></tr>`
      : rows.map(([z, n]) => {
          const pct = signins ? Math.round((n / signins) * 100) : 0;
          return `<tr><td><strong>${z}</strong></td><td>${ZIP_AREAS[z] || '—'}</td><td>${n}</td><td>${pct}%</td><td><div style="background:#E2E8F0; border-radius:6px; height:10px;"><div style="background:var(--primary-color); width:${Math.max(3, pct * 2.5 > 100 ? 100 : pct * 2.5)}%; height:10px; border-radius:6px;"></div></div></td></tr>`;
        }).join('');

    const sumEl = document.getElementById('zipSummary');
    if (sumEl) {
      const byArea = {};
      rows.forEach(([z, n]) => { const a = ZIP_AREAS[z]; if (a) byArea[a] = (byArea[a] || 0) + n; });
      const topAreas = Object.entries(byArea).sort((a, b) => b[1] - a[1]).slice(0, 5);
      sumEl.innerHTML = topAreas.map(([a, n]) => `<span class="tag tag-primary" style="font-size:0.78rem;">${a}: ${n}</span>`).join(' ');
    }
    const foot = document.getElementById('zipFootnote');
    if (foot) {
      foot.textContent = rows.length === 0 ? '' :
        `Based on ${coveredEvents} event sign-in sheets with a legible ZIP (~${coveredAttendees} attendees at those events). Counts are sign-ins, not unique people, so repeat visitors are counted each time. ZIPs were read from handwriting and may contain small errors. Areas are shown only where the ZIP-to-city match is certain.`;
    }
  }

  // ==========================================
  // CSV Export Functions
  // ==========================================
  function downloadCsvFile(csvContent, filename) {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  const btnExportReportsCsv = document.getElementById('btnExportReportsCsv');
  if (btnExportReportsCsv) {
    btnExportReportsCsv.addEventListener('click', () => {
      let csv = 'Date,Activity Type,Topic,Registrants,Attendee Count (3.1),Underserved (1.2.2),Beginner Farmers (1.2.1),Regenerative (5.2),Good Nutrition (6.5),Sustainable Ag (6.4),Gained Knowledge,Questions Answered,1st Time,1-2 Events,3-5 Events,6+ Events,New Connections,Attendee Type,Digital Evals,Paper Evals,Attendee Names,Organic Status,Impact Story,Photo Link\n';
      reports.forEach(r => {
        const count = getRecordAttendeeCount(r);
        const m = r.evalMetrics || {};
        const names = r.attendees ? r.attendees.map(a => `${attLabel(a)} (${a.location || ''})`).join('; ') : '';
        const row = [
          `"${r.date || ''}"`,
          `"${r.type || ''}"`,
          `"${(r.topic || '').replace(/"/g, '""')}"`,
          r.registrants ?? '',
          count,
          m.underserved ?? '',
          m.beginner ?? '',
          m.regenerative ?? '',
          m.nutrition ?? '',
          m.sustainableAg ?? '',
          m.gainedKnowledge ?? '',
          m.questionsAnswered ?? '',
          m.freqFirst ?? '',
          m.freq1to2 ?? '',
          m.freq3to5 ?? '',
          m.freq6Plus ?? '',
          m.newConnections ?? '',
          `"${r.attendeeType || ''}"`,
          m.digitalEvals ?? '',
          m.paperEvals ?? '',
          `"${names.replace(/"/g, '""')}"`,
          `"${r.status || ''}"`,
          `"${(r.story || '').replace(/"/g, '""')}"`,
          `"${r.photoLink || ''}"`
        ];
        csv += row.join(',') + '\n';
      });
      downloadCsvFile(csv, `Kellogg_Project_Workbook_${new Date().toISOString().split('T')[0]}.csv`);
    });
  }

  // Live Excel (.xlsx / .csv) Importer for WKKF Deliverables Spreadsheets
  const btnImportExcel = document.getElementById('btnImportExcel');
  const importExcelInput = document.getElementById('importExcelInput');
  if (btnImportExcel && importExcelInput) {
    btnImportExcel.addEventListener('click', () => importExcelInput.click());
    importExcelInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (typeof XLSX === 'undefined') {
        showToast('Excel parser library still loading — please try again in a second.', 'warning');
        return;
      }
      try {
        const data = await file.arrayBuffer();
        const wb = XLSX.read(data, { cellDates: true });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true });
        const toNum = (v) => {
          if (v === undefined || v === null || v === '') return null;
          if (typeof v === 'string' && v.trim().toLowerCase() === 'na') return null;
          const n = Number(v);
          return isNaN(n) ? null : n;
        };
        const toIsoDate = (v) => {
          if (!v) return '';
          if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString().split('T')[0];
          const d = new Date(v);
          return !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : '';
        };
        const inferType = (title) => {
          const t = title.toLowerCase();
          if (t.includes('festival')) return 'Food Festival';
          if (t.includes('field trip') || t.includes('tour')) return 'Field Day';
          if (t.includes('farm visit')) return 'Farm Visit';
          if (t.includes('market')) return 'Farmers Market';
          if (t.includes('gather') || t.includes('fest')) return 'Community Outreach';
          return 'Workshop';
        };

        let imported = 0;
        for (let i = 1; i < rows.length; i++) {
          const row = rows[i];
          if (!row || !row.length) continue;
          const rawTitle = String(row[0] || '').trim();
          if (!rawTitle || rawTitle.toLowerCase() === 'total' || rawTitle.toLowerCase() === 'events') continue;
          const isoDate = toIsoDate(row[1]);
          if (!isoDate) continue;
          const attCount = toNum(row[3]);
          if (attCount === null && toNum(row[2]) === null) continue;

          const slug = rawTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
          const docId = `xlsx-${isoDate}-${slug}`;
          const evalMetrics = {};
          const mapIdx = [
            ['underserved', 4], ['beginner', 5], ['regenerative', 6], ['nutrition', 7],
            ['sustainableAg', 8], ['gainedKnowledge', 9], ['questionsAnswered', 10],
            ['freqFirst', 11], ['freq1to2', 12], ['freq3to5', 13], ['freq6Plus', 14],
            ['newConnections', 15], ['digitalEvals', 17], ['paperEvals', 18]
          ];
          mapIdx.forEach(([k, idx]) => {
            const val = toNum(row[idx]);
            if (val !== null) evalMetrics[k] = val;
          });
          const rawTypeCode = String(row[16] || '').trim();
          const attendeeType = (rawTypeCode && rawTypeCode.toLowerCase() !== 'na') ? rawTypeCode.toUpperCase() : '';

          const recordPayload = {
            date: isoDate,
            type: inferType(rawTitle),
            topic: rawTitle,
            status: 'Exploring',
            registrants: toNum(row[2]),
            attendeeCount: attCount || 0,
            attendeeType: attendeeType,
            evalMetrics: evalMetrics,
            story: `Imported from ${file.name}: ${attCount || 0} attendees.`,
            photoLink: '',
            photos: [],
            attendees: []
          };

          if (db) {
            await db.collection('wkkf_reports').doc(docId).set({
              ...recordPayload,
              createdAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
          } else {
            const existingIdx = reports.findIndex(r => r.id === docId);
            if (existingIdx >= 0) reports[existingIdx] = { id: docId, ...recordPayload };
            else reports.push({ id: docId, ...recordPayload });
          }
          imported++;
        }
        if (!db) {
          setCachedData('wkkf_reports', reports);
          renderReportsGrid();
        }
        showToast(`Imported & synced ${imported} events from ${file.name}!`, 'success');
      } catch (err) {
        console.error('Excel import error:', err);
        showToast('Failed to parse Excel file: ' + (err.message || 'Unknown error'), 'error');
      } finally {
        importExcelInput.value = '';
      }
    });
  }

  const btnExportAllCsv = document.getElementById('btnExportAllCsv');
  if (btnExportAllCsv) {
    btnExportAllCsv.addEventListener('click', () => {
      let csv = 'Record Type,Date,Location/City/Name,Category/Topic,Detail 1,Detail 2,Detail 3\n';
      
      reports.forEach(r => {
        const names = r.attendees ? r.attendees.map(a => attLabel(a)).join('; ') : '';
        csv += `"Activity Event","${r.date || ''}","${r.status || ''}","${(r.topic || '').replace(/"/g, '""')}","Attendees: ${getRecordAttendeeCount(r)}","${names.replace(/"/g, '""')}","${r.photoLink || ''}"\n`;
      });

      const marketSurveys = getCachedData(SURVEY_KEYS.market);
      marketSurveys.forEach(s => {
        csv += `"Market Survey","${s.date || ''}","${s.location || ''}","SNAP/DUFB: ${s.used || 'Yes'}","Amount: $${s.amount || '0'}","First-Time: ${s.first || 'No'}",""\n`;
      });

      const mallSurveys = getCachedData(SURVEY_KEYS.mall);
      mallSurveys.forEach(s => {
        csv += `"MALL Outreach","${s.date || ''}","${s.location || ''}","Zip: ${s.zip || ''}","Learned: ${s.learned || 'Yes'}","Materials: ${(s.materials || '').replace(/"/g, '""')}",""\n`;
      });

      const csaSurveys = getCachedData(SURVEY_KEYS.csa);
      csaSurveys.forEach(s => {
        csv += `"CSA Distribution","${s.date || ''}","${s.city || ''}","Household Size: ${s.size || ''}","SNAP/WIC: ${s.enrolled || 'Yes'}","",""\n`;
      });

      const farmerSurveys = getCachedData(SURVEY_KEYS.farmer);
      farmerSurveys.forEach(s => {
        csv += `"Farmer TA","${s.date || ''}","${s.name || ''}","Size: ${s.size || ''}","Topics: ${(s.topics || '').replace(/"/g, '""')}","Barriers: ${(s.barriers || '').replace(/"/g, '""')}",""\n`;
      });

      downloadCsvFile(csv, `WK_Kellogg_Compiled_Grant_Report_${new Date().toISOString().split('T')[0]}.csv`);
    });
  }

  // ==========================================
  // Anonymous Post-Event Survey Responses
  // ==========================================
  let surveyResponses = getCachedData('wkkf_survey_responses');

  function renderSurveyResponses() {
    const tbody = document.querySelector('#surveyResponsesTable tbody');
    if (!tbody) return;
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const list = (a) => (Array.isArray(a) && a.length) ? a.map(x => `<span class="tag" style="font-size:0.7rem; margin:1px;">${esc(x)}</span>`).join(' ') : '<span style="color:#94A3B8;">\u2014</span>';
    const sorted = [...surveyResponses].sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.respondentCode || '').localeCompare(b.respondentCode || ''));
    tbody.innerHTML = sorted.length === 0
      ? `<tr><td colspan="9" style="text-align:center; color: var(--text-secondary); padding:1rem;">No survey responses entered yet.</td></tr>`
      : sorted.map(r => `
        <tr>
          <td><strong>${esc(r.respondentCode)}</strong></td>
          <td>${esc(r.eventTopic)}</td>
          <td>${esc(r.date)}</td>
          <td>${list(r.roles)}</td>
          <td>${esc(r.questionsAnswered) || '\u2014'}</td>
          <td>${list(r.learned)}</td>
          <td>${list(r.techniques)}</td>
          <td style="white-space:normal; max-width:220px;">${esc(r.topicsWanted) || '\u2014'}</td>
          <td>${r.wantsTA === true ? '\u2705 Yes' : r.wantsTA === false ? 'No' : '\u2014'}</td>
        </tr>`).join('');

    const countEl = document.getElementById('surveyResponseCount');
    if (countEl) countEl.textContent = `${sorted.length} Response${sorted.length !== 1 ? 's' : ''}`;
    const sumEl = document.getElementById('surveyResponseSummary');
    if (sumEl) {
      const n = sorted.length;
      const ta = sorted.filter(r => r.wantsTA === true).length;
      const beg = sorted.filter(r => (r.roles || []).some(x => /beginning/i.test(x))).length;
      const ans = sorted.filter(r => /^yes$/i.test(r.questionsAnswered || '')).length;
      const chip = (t) => `<span class="tag tag-primary" style="font-size:0.78rem;">${t}</span>`;
      sumEl.innerHTML = n === 0 ? '' : [
        chip(`${beg} / ${n} Beginning Farmers`),
        chip(`${ans} / ${n} Questions Answered`),
        chip(`${ta} / ${n} Requested TA`)
      ].join(' ');
    }
  }

  renderSurveyResponses();
  if (db) {
    db.collection('wkkf_survey_responses').onSnapshot((snap) => {
      const live = [];
      snap.forEach(doc => live.push({ id: doc.id, ...doc.data() }));
      surveyResponses = live;
      setCachedData('wkkf_survey_responses', live);
      renderSurveyResponses();
    }, (err) => console.warn('Survey responses listener warning:', err));
  }

  // ==========================================
  // Live Countdown Timers
  // ==========================================
  const timers = document.querySelectorAll('.countdown-timer');
  
  function updateTimers() {
    const now = new Date();
    
    timers.forEach(timer => {
      const targetDateStr = timer.getAttribute('data-target-date');
      if (!targetDateStr) return;
      
      const targetDate = new Date(targetDateStr);
      const diff = targetDate - now;
      
      const clockIcon = `<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`;

      if (diff <= 0) {
        timer.innerHTML = `${clockIcon} Past Due`;
        timer.className = 'countdown-timer status-danger';
        return;
      }
      
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      
      let statusClass = 'status-safe';
      if (days < 30) {
        statusClass = 'status-danger';
      } else if (days < 90) {
        statusClass = 'status-warning';
      }
      
      timer.className = `countdown-timer ${statusClass}`;
      timer.innerHTML = `${clockIcon} ${days}d ${hours}h left`;
    });
  }
  
  updateTimers();
  setInterval(updateTimers, 60000);

  // Initial compiled report trigger
  updateCompiledReport();

  // ----- Event profile / attention links / report controls -----
  document.addEventListener('click', (e) => {
    const vb = e.target.closest('.btn-view-profile');
    if (vb) { const en = (window.__masterEntries || [])[Number(vb.getAttribute('data-idx'))]; if (en) openEventProfileModal(en); return; }
    const al = e.target.closest('.attn-link');
    if (al) { e.preventDefault(); const rec = reports.find(r => r.id === al.getAttribute('data-id')); if (rec) openEventProfileModal({ rec, date: rec.date, site: getSite(rec), category: `Activity (${rec.type || 'Event'})`, focus: rec.topic }); }
    if (e.target.id === 'eventProfileModal') e.target.classList.remove('active');
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.getElementById('eventProfileModal')?.classList.remove('active'); });
  ['rp-start', 'rp-end'].forEach(id => document.getElementById(id)?.addEventListener('change', renderReport));
  document.getElementById('btnReportCsv')?.addEventListener('click', exportReportCsv);
  document.getElementById('btnReportPrint')?.addEventListener('click', () => window.print());
  if (window.STAFF && window.STAFF.role === 'viewer') {
    document.documentElement.classList.add('role-viewer');
    ['navParticipants', 'navStaffAccess'].forEach(id => { const n = document.getElementById(id); if (n) n.style.display = 'none'; });
  }
  renderReport(); renderAttention(); renderSnapDashboard();
  setTimeout(publishPublicSummary, 6000);

  // ----- Participant registry listener + search/export -----
  if (db) {
    db.collection('participant_registry').onSnapshot((snap) => {
      participantRegistry = [];
      snap.forEach(d => participantRegistry.push(d.data()));
      renderParticipants();
    }, (err) => console.warn('Registry listener warning:', err));
  }
  document.getElementById('participantSearch')?.addEventListener('input', renderParticipants);
  document.getElementById('btnExportRegistry')?.addEventListener('click', () => {
    if (!(window.STAFF && window.STAFF.role === 'admin')) { showToast('Only admins can export the registry.', 'warning'); return; }
    const counts = {};
    reports.forEach(r => { const seen = new Set(); (r.attendees || []).forEach(a => { if (a && a.code && !seen.has(a.code)) { seen.add(a.code); counts[a.code] = (counts[a.code] || 0) + 1; } }); });
    const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    let csv = 'Code,Name,Email,Phone,Staff,Events Attended\n';
    participantRegistry.slice().sort((a, b) => a.code.localeCompare(b.code)).forEach(p => {
      csv += [q(p.code), q(p.name), q(p.email), q(p.phone), p.staff ? 'yes' : 'no', counts[p.code] || 0].join(',') + '\n';
    });
    downloadCsvFile(csv, `Participant_Registry_PRIVATE_${new Date().toISOString().split('T')[0]}.csv`);
  });

  // ----- Staff access (admins only) -----
  const navStaff = document.getElementById('navStaffAccess');
  if (window.STAFF && window.STAFF.role === 'admin' && navStaff) {
    navStaff.style.display = '';
    const staffBody = document.querySelector('#staffTable tbody');
    const renderStaff = (docs) => {
      staffBody.innerHTML = docs.map(d => `<tr>
        <td>${d.id}</td><td>${d.name || ''}</td><td><span class="tag ${d.role === 'admin' ? 'tag-primary' : ''}">${d.role}</span></td>
        <td>${d.id === window.STAFF.email ? '<em>you</em>' : `<button type="button" class="btn-del-staff" data-id="${d.id}" style="background:none; border:none; color:#B91C1C; cursor:pointer; font-weight:700;">Remove</button>`}</td>
      </tr>`).join('');
    };
    if (db) db.collection('staff').onSnapshot((snap) => {
      const docs = []; snap.forEach(d => docs.push({ id: d.id, ...d.data() }));
      docs.sort((a, b) => a.id.localeCompare(b.id));
      renderStaff(docs);
    }, (err) => console.warn('Staff list warning:', err));
    document.getElementById('formStaff')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (document.getElementById('st-email').value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+$/.test(email)) { showToast('Enter a valid email.', 'warning'); return; }
      try {
        await db.collection('staff').doc(email).set({
          role: document.getElementById('st-role').value,
          name: (document.getElementById('st-name').value || '').trim(),
          addedBy: window.STAFF.email,
          addedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        showToast(`${email} approved.`, 'success');
        e.target.reset();
      } catch (err) { showToast('Could not add (' + (err.code || 'error') + ').', 'error'); }
    });
    document.addEventListener('click', async (e) => {
      const b = e.target.closest('.btn-del-staff');
      if (!b) return;
      if (!confirm('Remove access for ' + b.getAttribute('data-id') + '?')) return;
      try { await db.collection('staff').doc(b.getAttribute('data-id')).delete(); showToast('Access removed.', 'success'); }
      catch (err) { showToast('Could not remove (' + (err.code || 'error') + ').', 'error'); }
    });
  }

});

