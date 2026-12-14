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
  // Tab Navigation Logic (with URL Hash Deep-Linking)
  // ==========================================
  const navLinks = document.querySelectorAll('.nav-link');
  const viewSections = document.querySelectorAll('.view-section');

  function switchTab(targetId, updateHash = true) {
    if (!targetId) return;
    const targetSection = document.getElementById(targetId);
    if (!targetSection) return;
    navLinks.forEach(l => l.classList.toggle('active', l.getAttribute('data-target') === targetId));
    viewSections.forEach(s => s.classList.toggle('active', s.id === targetId));
    const activeLink = Array.from(navLinks).find(l => l.getAttribute('data-target') === targetId);
    if (updateHash && activeLink && activeLink.getAttribute('href')) {
      try { history.replaceState(null, '', activeLink.getAttribute('href')); } catch (e) {}
    }
    const jamBanner = document.getElementById('jamGlobalBanner');
    if (jamBanner) jamBanner.style.display = targetId === 'jam-view' ? 'none' : 'flex';
    if (targetId === 'compiled-view') updateCompiledReport();
    if (targetId === 'farmers-view' && typeof renderFarmerCrm === 'function') renderFarmerCrm();
    if (targetId === 'ta-view' && typeof renderTaPortal === 'function') renderTaPortal();
    if (targetId === 'jam-view' && typeof renderJamContractGaps === 'function') renderJamContractGaps();
  }
  window.switchKelloggTab = switchTab;

  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      switchTab(link.getAttribute('data-target'), true);
      const scrollId = link.getAttribute('data-scroll-to');
      if (scrollId) {
        setTimeout(() => {
          document.getElementById(scrollId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 40);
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
  let farmerProfiles = getCachedData('farmer_profiles');
  let taLogs = getCachedData('ta_log');
  let farmerOutcomes = getCachedData('farmer_outcomes');

  const STAGE_ORDER = [
    'Curious / Home Gardener',
    'Beginning Grower',
    'Beginning Farmer / Rancher (0-10 yrs)',
    'Established Operation'
  ];
  function stageIndex(st) {
    const idx = STAGE_ORDER.indexOf(st);
    if (idx >= 0) return idx;
    const s = String(st || '').toLowerCase();
    if (s.includes('established') || s.includes('scaling')) return 3;
    if (s.includes('farmer') || s.includes('rancher')) return 2;
    if (s.includes('beginning grower')) return 1;
    return 0;
  }
  function shortStage(st) {
    const idx = stageIndex(st);
    return ['1 · Gardener', '2 · Beg. Grower', '3 · Beg. Farmer', '4 · Established'][idx] || '1 · Gardener';
  }
  function stageBadgeHtml(st, baselineSt) {
    const idx = stageIndex(st);
    const baseIdx = baselineSt ? stageIndex(baselineSt) : idx;
    const palette = [
      ['#F1F5F9', '#334155'],
      ['#ECFDF5', '#065F46'],
      ['#DCFCE7', '#166534'],
      ['#DBEAFE', '#1E40AF']
    ][idx];
    const up = idx > baseIdx ? ` <span title="Advanced from ${escHtml(baselineSt)}" style="color:#15803D; font-weight:800;">↑+${idx - baseIdx}</span>` : '';
    return `<span class="tag" style="background:${palette[0]}; color:${palette[1]}; font-weight:700;">${shortStage(st)}${up}</span>`;
  }
  function normParticipantCode(raw) {
    const s = String(raw || '').trim().toUpperCase();
    if (!s) return '';
    if (/^\d+$/.test(s)) return 'P-' + s.padStart(4, '0');
    if (/^P\d+$/.test(s)) return 'P-' + s.slice(1).padStart(4, '0');
    return s.replace(/[^A-Z0-9_-]/g, '');
  }
  function computeKelloggTaSummary(farmerSurveysList, taList) {
    const codes = new Set();
    let extraTotals = 0;
    let kelloggHours = 0;
    let kelloggSessions = 0;
    (taList || []).forEach(t => {
      const f = String(t.funder || 'Kellogg');
      if (f === 'Kellogg' || f === 'Joint' || !t.funder) {
        if (t.code) codes.add(normParticipantCode(t.code));
        kelloggHours += Number(t.hours) || 0;
        kelloggSessions += 1;
      }
    });
    (farmerSurveysList || []).forEach(s => {
      if (s.summary) {
        extraTotals += surveyQty(s);
      } else {
        const c = normParticipantCode(s.name || '');
        if (c) codes.add(c);
        else extraTotals += 1;
        kelloggSessions += 1;
      }
    });
    return {
      uniqueFarmers: codes.size + extraTotals,
      hours: Math.round(kelloggHours * 100) / 100,
      sessions: kelloggSessions
    };
  }
  function computeIncubatorFarmersCount() {
    const inc = (farmerProfiles || []).filter(p =>
      p.landAccess === 'Hub Incubator Plot' ||
      (Array.isArray(p.programs) && p.programs.includes('Hub Incubator'))
    );
    return inc.length;
  }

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
    const profileByCode = {};
    (farmerProfiles || []).forEach(fp => { if (fp && fp.code) profileByCode[fp.code] = fp; });
    tbody.innerHTML = rows.length === 0
      ? `<tr><td colspan="6" style="text-align:center; color: var(--text-secondary); padding:1rem;">No participants yet.</td></tr>`
      : rows.map(p => {
          const pct = Math.min(100, Math.round((p.events / 5) * 100));
          const done = p.events >= 5;
          const prof = profileByCode[p.code];
          const crmCell = p.staff
            ? '\u2014'
            : (prof
                ? `<button type="button" class="btn-secondary btn-sm btn-open-farmer-360" data-code="${escHtml(p.code)}">🗂️ 360° (${shortStage(prof.stage)})</button>`
                : `<button type="button" class="btn-secondary btn-sm btn-start-farmer-profile crm-write-only" data-code="${escHtml(p.code)}">+ Profile</button> <button type="button" class="btn-secondary btn-sm btn-open-farmer-360" data-code="${escHtml(p.code)}">🗂️ 360°</button>`);
          return `<tr>
            <td><a href="#" class="btn-open-farmer-360" data-code="${escHtml(p.code)}" style="color:var(--primary-color); font-weight:700; text-decoration:none;">${p.code}</a>${p.staff ? ' <span class="tag" style="font-size:0.68rem;">staff</span>' : ''}</td>
            <td>${isAdmin ? (p.name || '') : '<span style="color:#94A3B8;">admin only</span>'}</td>
            <td>${p.events}</td>
            <td style="min-width:150px;"><div style="background:#E2E8F0; border-radius:6px; height:10px;"><div style="background:${done ? '#16A34A' : 'var(--primary-color)'}; width:${pct}%; height:10px; border-radius:6px;"></div></div></td>
            <td>${p.staff ? '\u2014' : (done ? '\u2705 5+ sessions' : (5 - p.events) + ' to go')}</td>
            <td style="white-space:nowrap;">${crmCell}</td>
          </tr>`;
        }).join('');
    if (typeof refreshParticipantDatalist === 'function') refreshParticipantDatalist();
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
    const named = Array.isArray(r.attendees) ? r.attendees.filter(a => !(a && a.staff)).length : 0;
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

  function parseFlexibleZips(rawText) {
    const zc = {};
    const str = String(rawText || '').trim();
    if (!str) return zc;
    // Supports "78542: 6, 78539 x 3, 78501=2" as well as "78542 78542 78539"
    const pairRe = /(\d{5})\s*(?:[:=x×]\s*(\d+))?/gi;
    let m;
    while ((m = pairRe.exec(str)) !== null) {
      const zip = m[1];
      const cnt = m[2] ? Math.max(1, parseInt(m[2], 10)) : 1;
      zc[zip] = (zc[zip] || 0) + cnt;
    }
    return zc;
  }
  function formatZipMapForInput(zc) {
    if (!zc || typeof zc !== 'object') return '';
    return Object.entries(zc)
      .filter(([, n]) => Number(n) > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([z, n]) => Number(n) > 1 ? `${z}:${n}` : z)
      .join(', ');
  }

  function renderAttention() {
    const targets = ['attentionJam', 'attentionCompiled', 'attentionReporting']
      .map(id => ({ id, el: document.getElementById(id) }))
      .filter(x => x.el);
    const groups = {};
    reports.forEach(r => eventIssues(r).forEach(i => { (groups[i.k] = groups[i.k] || []).push({ r, text: i.t }); }));

    // Check zeroed program-level deliverables as well
    const zeroDeliverables = [];
    const mkCnt = getCachedData(SURVEY_KEYS.market).reduce((n, x) => n + surveyQty(x), 0);
    const mlCnt = getCachedData(SURVEY_KEYS.mall).reduce((n, x) => n + surveyQty(x), 0);
    const csCities = new Set(getCachedData(SURVEY_KEYS.csa).map(x => (x.city || '').trim().toLowerCase()).filter(Boolean)).size;
    const incCnt = typeof computeIncubatorFarmersCount === 'function' ? computeIncubatorFarmersCount() : 0;
    const taCnt = typeof computeKelloggTaSummary === 'function'
      ? computeKelloggTaSummary(getCachedData(SURVEY_KEYS.farmer), taLogs).uniqueFarmers
      : getCachedData(SURVEY_KEYS.farmer).reduce((n, x) => n + surveyQty(x), 0);

    if (mkCnt === 0) zeroDeliverables.push({ label: 'SNAP / Double Up Families: 0 / 30 logged', act: 'survey-market', btn: '→ Log SNAP / Market' });
    if (mlCnt === 0) zeroDeliverables.push({ label: 'MALL Mobile Lab Outreach: 0 / 80 people & 0 / 4 sites logged', act: 'survey-mall', btn: '→ Log MALL Visit' });
    if (csCities === 0) zeroDeliverables.push({ label: 'CSA Distribution: 0 / 5 cities logged', act: 'survey-csa', btn: '→ Log CSA Cities' });
    if (incCnt < 5) zeroDeliverables.push({ label: `Hub Incubator Farmers: ${incCnt} / 5 profiled in CRM`, act: 'crm-incubator', btn: '→ Add Incubator Farmer' });
    if (taCnt === 0) zeroDeliverables.push({ label: '1-on-1 Wholesale Farmer TA: 0 / 10 farmers logged', act: 'open-ta', btn: '→ Log 1-on-1 TA' });

    const must = ['count', 'math', 'host', 'eval', 'zip'].reduce((n, k) => n + (groups[k] ? groups[k].length : 0), 0);
    const totalFlags = must + zeroDeliverables.length;

    const navBadge = document.getElementById('navAttentionBadge');
    if (navBadge) {
      navBadge.textContent = totalFlags > 0 ? String(totalFlags) : '✓';
      navBadge.style.background = totalFlags > 0 ? '#F59E0B' : '#16A34A';
    }

    if (!targets.length) return;
    if (!reports.length && !zeroDeliverables.length) {
      targets.forEach(({ el }) => { el.innerHTML = ''; });
      return;
    }

    const buildHtml = (isTopJam) => `
      <div class="card" style="margin-bottom:1.35rem; border:2px solid ${totalFlags ? '#F59E0B' : '#16A34A'}; border-left:6px solid ${totalFlags ? '#D97706' : '#16A34A'};">
        <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:0.6rem; align-items:center; margin-bottom:0.5rem;">
          <div style="display:flex; align-items:center; gap:0.55rem; flex-wrap:wrap;">
            <h3 style="margin:0; font-size:1.1rem;"><span class="jam-live-dot" style="background:${totalFlags ? '#F59E0B' : '#16A34A'};"></span>🛠️ Live Needs Attention</h3>
            ${totalFlags
              ? `<span class="tag" style="background:#FEF3C7; color:#92400E; font-weight:800;">${must} Event Item${must !== 1 ? 's' : ''} · ${zeroDeliverables.length} Open Deliverable${zeroDeliverables.length !== 1 ? 's' : ''}</span>`
              : '<span class="tag" style="background:#DCFCE7; color:#166534; font-weight:800;">All clear ✓</span>'}
          </div>
          <div class="no-print" style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
            ${groups.host && groups.host.length ? `<button type="button" class="btn-secondary btn-sm btn-confirm-all-hosts crm-write-only" style="background:#FEF3C7; border-color:#F59E0B; color:#92400E; font-weight:700;">✓ Confirm All ${groups.host.length} Assumed Hosts</button>` : ''}
            <span class="text-secondary" style="font-size:0.78rem;">Live sync active — click <strong>⚡ Fix Now</strong> on any row to edit &amp; clear immediately.</span>
          </div>
        </div>

        ${zeroDeliverables.length ? `
          <div style="background:#FFFBEB; border:1px solid #FDE68A; border-radius:10px; padding:0.7rem 0.9rem; margin:0.55rem 0 0.75rem;">
            <div style="font-size:0.76rem; font-weight:800; text-transform:uppercase; color:#92400E; margin-bottom:0.4rem;">🚨 Contractual Deliverables Needing First Data Entry / Dump (${zeroDeliverables.length})</div>
            <div style="display:flex; flex-direction:column; gap:0.4rem;">
              ${zeroDeliverables.map(z => `
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; font-size:0.83rem;">
                  <span style="font-weight:600; color:#78350F;">• ${escHtml(z.label)}</span>
                  <button type="button" class="btn-secondary btn-sm btn-attn-jump no-print" data-act="${escHtml(z.act)}" style="padding:2px 9px; font-size:0.76rem; font-weight:700; background:#fff; border-color:#F59E0B; color:#92400E;">${escHtml(z.btn)}</button>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${['count', 'math', 'host', 'eval', 'zip', 'photo'].filter(k => groups[k]).map(k => {
          const openAttr = (isTopJam && ['count', 'math', 'host', 'eval'].includes(k)) || (!isTopJam && ['count', 'math'].includes(k)) ? ' open' : '';
          const badgeColors = {
            count: ['#FEE2E2', '#991B1B'],
            math: ['#FEE2E2', '#991B1B'],
            host: ['#FEF3C7', '#92400E'],
            eval: ['#FEF3C7', '#92400E'],
            zip: ['#EFF6FF', '#1E40AF'],
            photo: ['#F1F5F9', '#475569']
          }[k] || ['#F1F5F9', '#334155'];
          return `
          <details${openAttr} style="margin-top:0.55rem; background:#F8FAFC; border:1px solid var(--border-color); border-radius:9px; padding:0.5rem 0.8rem;">
            <summary style="cursor:pointer; font-weight:700; font-size:0.88rem; display:flex; align-items:center; gap:0.45rem;">
              <span>${ISSUE_LABELS[k]}</span>
              <span class="tag" style="font-size:0.72rem; background:${badgeColors[0]}; color:${badgeColors[1]}; font-weight:800;">${groups[k].length}</span>
            </summary>
            <ul style="margin:0.5rem 0 0.2rem 0.2rem; list-style:none; display:flex; flex-direction:column; gap:0.35rem; font-size:0.82rem;">
              ${groups[k].map(x => {
                const assumedHost = getSite(x.r);
                const hostQuickBtns = k === 'host'
                  ? `<span class="no-print crm-write-only" style="display:inline-flex; gap:3px; margin-left:6px;">
                      ${SITE_OPTIONS.map(opt => `<button type="button" class="btn-quick-set-host" data-id="${escHtml(x.r.id || '')}" data-site="${opt}" style="padding:1px 7px; font-size:0.72rem; border-radius:5px; cursor:pointer; border:1px solid ${opt === assumedHost ? '#16A34A' : '#CBD5E1'}; background:${opt === assumedHost ? '#DCFCE7' : '#fff'}; color:${opt === assumedHost ? '#14532D' : '#334155'}; font-weight:${opt === assumedHost ? '700' : '500'};">${opt === assumedHost ? '✓ ' + opt : opt}</button>`).join('')}
                     </span>`
                  : '';
                return `<li style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.4rem; padding:0.25rem 0.35rem; border-bottom:1px dashed #E2E8F0;">
                  <div>
                    <a href="#" class="attn-link" data-id="${escHtml(x.r.id || '')}" style="color:var(--primary-color); font-weight:700; text-decoration:none;">${escHtml(x.r.date || '')} · ${escHtml(x.r.topic || 'Event')}</a>
                    <span style="margin-left:6px;">${siteBadge(assumedHost, !SITE_OPTIONS.includes(x.r.site))}</span>
                    ${k === 'math' || k === 'count' ? `<span style="color:#B91C1C; font-weight:600; margin-left:6px;">— ${escHtml(x.text)}</span>` : ''}
                    ${hostQuickBtns}
                  </div>
                  <button type="button" class="btn-secondary btn-sm attn-link no-print" data-id="${escHtml(x.r.id || '')}" style="padding:2px 8px; font-size:0.74rem; font-weight:700;">⚡ Fix Now</button>
                </li>`;
              }).join('')}
            </ul>
          </details>`;
        }).join('')}
      </div>`;

    targets.forEach(({ id, el }) => {
      el.innerHTML = buildHtml(id === 'attentionJam');
    });
  }

  // ---------- Event profile pop-up (with live inline Quick-Fix editor!) ----------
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
    const canEdit = !(window.STAFF && window.STAFF.role === 'viewer') && r && r.id;
    const curSite = r ? getSite(r) : (entry.site || 'Sentli');
    const row = (k, v) => `<div style="display:flex; gap:0.75rem; padding:0.4rem 0; border-bottom:1px solid var(--border-color);"><div style="width:130px; font-size:0.78rem; color:var(--text-secondary); font-weight:600; flex-shrink:0;">${k}</div><div style="flex:1; font-size:0.9rem;">${v}</div></div>`;
    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; flex-wrap:wrap;">
        <div><div style="font-size:0.78rem; color:var(--text-secondary); font-weight:600;">EVENT PROFILE</div><h2 style="margin:0.2rem 0 0.5rem;">${escHtml(entry.focus || (r && r.topic) || 'Event')}</h2></div>
        <div class="no-print"><button type="button" class="btn-secondary btn-sm" onclick="window.print()">\ud83d\udda8\ufe0f Print</button> <button type="button" class="btn-secondary btn-sm" id="btnCloseProfile">Close \u2715</button></div>
      </div>
      ${row('Date', escHtml(entry.date || (r && r.date) || ''))}
      ${row('Hosted by', siteBadge(curSite, r ? !SITE_OPTIONS.includes(r.site) : false))}
      ${row('Category', escHtml(entry.category || (r && r.type) || ''))}
      ${row('Event', escHtml(entry.focus || (r && r.topic) || ''))}
      ${row('Attendees', r ? `<strong>${att}</strong> total${r.registrants ? ` \u00b7 ${r.registrants} registered` : ''}${r.attendeeType ? ` \u00b7 type ${escHtml(r.attendeeType)}` : ''}${codes.length ? `<div style="margin-top:0.4rem; display:flex; flex-wrap:wrap; gap:3px;">${codes.map(a => a.code && !a.staff ? `<a href="#" class="tag btn-open-farmer-360" data-code="${escHtml(a.code)}" title="Open 360° Longitudinal Profile" style="font-size:0.7rem; text-decoration:none; color:var(--primary-color); font-weight:700;">${escHtml(attLabel(a))}</a>` : `<span class="tag" style="font-size:0.7rem;${a.staff ? ' opacity:0.55;' : ''}">${escHtml(attLabel(a))}${a.staff ? ' (staff)' : ''}</span>`).join('')}</div>` : ''}` : escHtml(entry.participants || ''))}
      ${row('Impact', escHtml((r && r.story) || entry.details || '') || '<span style="color:#94A3B8;">No story entered yet.</span>')}
      ${evalRows ? row('Evaluation results', `<table class="data-grid" style="font-size:0.8rem;"><tbody>${evalRows}</tbody></table>`) : ''}
      ${zc.length ? row('Where they live', zc.map(([z, n]) => `<span class="tag" style="font-size:0.72rem;">${z}${ZIP_AREAS[z] ? ' ' + ZIP_AREAS[z] : ''} \u00d7${n}</span>`).join(' ')) : ''}
      ${issues.length ? row('Needs attention', `<ul style="margin:0 0 0 1.1rem; color:#92400E; font-size:0.84rem; font-weight:600;">${issues.map(i => `<li>${escHtml(i.t)}</li>`).join('')}</ul>`) : ''}
      ${row('Photo album', photos.length ? `<div style="display:flex; flex-wrap:wrap; gap:8px;">${photos.map(u => `<img src="${escHtml(u)}" class="profile-photo" data-src="${escHtml(u)}" style="width:150px; height:110px; object-fit:cover; border-radius:8px; cursor:zoom-in; border:1px solid var(--border-color);" alt="Event photo">`).join('')}</div>` : '<span style="color:#94A3B8;">No photos attached.</span>')}
      ${canEdit ? `
        <form id="quickFixEventForm" class="no-print" style="margin-top:1rem; background:#FFFBEB; border:1.5px solid #F59E0B; border-radius:12px; padding:1rem 1.15rem;">
          <div style="font-weight:800; font-size:0.9rem; color:#92400E; margin-bottom:0.65rem;">⚡ Quick-Fix Missing Data (Saves Live to Cloud)</div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(155px, 1fr)); gap:0.65rem; margin-bottom:0.65rem;">
            <div>
              <label style="font-size:0.74rem; font-weight:700; color:#475569;">Hosted By *</label>
              <select id="qf-site" style="width:100%; padding:0.45rem; border:1px solid #CBD5E1; border-radius:7px; font-size:0.85rem;">
                ${SITE_OPTIONS.map(opt => `<option value="${opt}" ${curSite === opt ? 'selected' : ''}>${opt}</option>`).join('')}
              </select>
            </div>
            <div>
              <label style="font-size:0.74rem; font-weight:700; color:#475569;">Headcount (3.1 Attendees)</label>
              <input type="number" id="qf-att" min="0" value="${att || ''}" placeholder="e.g., 25" style="width:100%; padding:0.45rem; border:1px solid #CBD5E1; border-radius:7px; font-size:0.85rem;">
            </div>
            <div style="grid-column: span 2;">
              <label style="font-size:0.74rem; font-weight:700; color:#475569;">Home ZIP Codes (e.g., <code>78542:5, 78539:3</code> or <code>78542 78539</code>)</label>
              <input type="text" id="qf-zips" value="${escHtml(formatZipMapForInput(r.zipCounts))}" placeholder="78542:4, 78539:2, 78501:1" style="width:100%; padding:0.45rem; border:1px solid #CBD5E1; border-radius:7px; font-size:0.85rem;">
            </div>
          </div>
          <div style="font-size:0.74rem; font-weight:700; color:#475569; margin-bottom:0.35rem;">Evaluation Survey Counts (leave blank if N/A)</div>
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(115px, 1fr)); gap:0.5rem; margin-bottom:0.65rem;">
            <div><label style="font-size:0.7rem;">Beginner (1.2.1)</label><input type="number" id="qf-beg" min="0" value="${m.beginner ?? ''}" style="width:100%; padding:0.38rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.82rem;"></div>
            <div><label style="font-size:0.7rem;">Underserved (1.2.2)</label><input type="number" id="qf-und" min="0" value="${m.underserved ?? ''}" style="width:100%; padding:0.38rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.82rem;"></div>
            <div><label style="font-size:0.7rem;">Regenerative (5.2)</label><input type="number" id="qf-reg" min="0" value="${m.regenerative ?? ''}" style="width:100%; padding:0.38rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.82rem;"></div>
            <div><label style="font-size:0.7rem;">Nutrition (6.5)</label><input type="number" id="qf-nut" min="0" value="${m.nutrition ?? ''}" style="width:100%; padding:0.38rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.82rem;"></div>
            <div><label style="font-size:0.7rem;">Sust. Ag (6.4)</label><input type="number" id="qf-sus" min="0" value="${m.sustainableAg ?? ''}" style="width:100%; padding:0.38rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.82rem;"></div>
            <div><label style="font-size:0.7rem;">Gained Knowl.</label><input type="number" id="qf-kno" min="0" value="${m.gainedKnowledge ?? ''}" style="width:100%; padding:0.38rem; border:1px solid #CBD5E1; border-radius:6px; font-size:0.82rem;"></div>
          </div>
          <div style="margin-bottom:0.65rem;">
            <label style="font-size:0.74rem; font-weight:700; color:#475569;">Impact Story / Notes</label>
            <textarea id="qf-story" rows="2" style="width:100%; padding:0.45rem; border:1px solid #CBD5E1; border-radius:7px; font-size:0.83rem; font-family:inherit;">${escHtml(r.story || '')}</textarea>
          </div>
          <button type="submit" class="btn-submit" style="margin:0; padding:0.55rem 1.15rem; font-size:0.86rem;">💾 Save &amp; Update Needs Attention</button>
        </form>
      ` : ''}
    `;
    modal.classList.add('active');
    document.getElementById('btnCloseProfile').onclick = () => modal.classList.remove('active');
    body.querySelectorAll('.profile-photo').forEach(img => img.addEventListener('click', () => openLightbox(img.getAttribute('data-src'), entry.focus || '')));

    const qfForm = document.getElementById('quickFixEventForm');
    if (qfForm && r && r.id) {
      qfForm.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const optNum = (id) => {
          const v = document.getElementById(id)?.value;
          if (v === undefined || v === null || String(v).trim() === '') return null;
          const n = Number(v);
          return isNaN(n) ? null : n;
        };
        const nextSite = document.getElementById('qf-site')?.value || curSite;
        const nextAtt = optNum('qf-att');
        const nextZips = parseFlexibleZips(document.getElementById('qf-zips')?.value || '');
        const nextEval = { ...(r.evalMetrics || {}) };
        [
          ['beginner', 'qf-beg'], ['underserved', 'qf-und'], ['regenerative', 'qf-reg'],
          ['nutrition', 'qf-nut'], ['sustainableAg', 'qf-sus'], ['gainedKnowledge', 'qf-kno']
        ].forEach(([k, elId]) => {
          const v = optNum(elId);
          if (v !== null) nextEval[k] = v;
        });
        const patch = {
          site: nextSite,
          ...(nextAtt !== null ? { attendeeCount: nextAtt } : {}),
          zipCounts: nextZips,
          evalMetrics: nextEval,
          story: (document.getElementById('qf-story')?.value || '').trim()
        };
        try {
          if (db) await db.collection('wkkf_reports').doc(r.id).set(patch, { merge: true });
          Object.assign(r, patch);
          setCachedData('wkkf_reports', reports);
          renderReportsGrid();
          updateCompiledReport();
          modal.classList.remove('active');
          showToast(`Updated "${r.topic}" — Needs Attention refreshed!`, 'success');
        } catch (err) {
          showToast('Could not save (' + (err.code || 'error') + ').', 'error');
        }
      });
    }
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
    const taRange = (taLogs || []).filter(x => inRange(x.date, start, end));
    const taRoll = computeKelloggTaSummary(fm, taRange);
    const incCount = computeIncubatorFarmersCount();
    return {
      ev, mk, ml, cs, fm, taRange, taRoll, verified, cohort,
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
        { name: 'Farmers assisted 1-on-1', target: 10, actual: taRoll.uniqueFarmers, mode: 'time', note: taRoll.hours > 0 ? `${taRoll.hours} hrs logged across ${taRoll.sessions} sessions` : '' },
        { name: 'Families served at markets (unique)', target: 500, actual: null, mode: 'manual', note: 'not tracked yet' },
        { name: 'Incubator farmers on plots', target: 5, actual: farmerProfiles.length > 0 ? incCount : null, mode: farmerProfiles.length > 0 ? 'time' : 'manual', note: farmerProfiles.length > 0 ? 'tracked live in Farmer Profiles CRM' : 'add Hub Incubator profiles in Farmer Profiles CRM' },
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
    const { ev, mk, ml, cs, fm, taRoll, goals } = computeGoals(start, end);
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
        <p style="line-height:1.75;">During this period the project held <strong>${ev.length} events</strong> reaching <strong>${attendees.toLocaleString()} attendances</strong>${towns.size ? ` from <strong>${towns.size} communities</strong> across the Rio Grande Valley` : ''}. ${m.beginner ? `Surveys show <strong>${m.beginner}</strong> beginning farmers and <strong>${m.underserved || 0}</strong> participants from historically underserved groups, with <strong>${m.regenerative || 0}</strong> adopting regenerative practices. ` : ''}${snapD ? `Households redeemed <strong>${money(snapD)}</strong> in SNAP and Double Up Food Bucks at our markets. ` : ''}${ml.length ? `The mobile lab reached <strong>${ml.reduce((n, x) => n + surveyQty(x), 0)}</strong> people. ` : ''}${taRoll && taRoll.uniqueFarmers ? `<strong>${taRoll.uniqueFarmers}</strong> farmers received one-on-one technical assistance${taRoll.hours ? ` (${taRoll.hours} hours logged)` : ''}.` : ''}</p>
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
    const namedCount = Array.isArray(record.attendees) ? record.attendees.filter(a => !(a && a.staff)).length : 0;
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
    try {
      renderSnapDashboard();
      renderAttention();
      renderReport();
      if (typeof renderJamContractGaps === 'function') renderJamContractGaps();
    } catch (e) { console.warn('dashboard extras:', e); }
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

    // 6. Farmer TA (merges Target Surveys Farmer TA + 1-on-1 TA Hours Portal)
    const taRoll = computeKelloggTaSummary(farmerSurveys, taLogs);
    const farmerCount = taRoll.uniqueFarmers;
    const elFarmerCount = document.getElementById('kpi-farmer-count');
    const elFarmerBar = document.getElementById('kpi-farmer-bar');
    if (elFarmerCount) elFarmerCount.textContent = farmerCount;
    if (elFarmerBar) elFarmerBar.style.width = Math.min(100, Math.round((farmerCount / 10) * 100)) + '%';
    const elFarmerSub = elFarmerCount?.closest('.kpi-card')?.querySelector('.kpi-subtext');
    if (elFarmerSub) {
      elFarmerSub.textContent = taRoll.hours > 0
        ? `${taRoll.hours} TA hrs · ${taRoll.sessions} 1-on-1 sessions`
        : '1-on-1 Wholesale Readiness';
    }

    // 7. Monthly Aggregated Summary Breakdown Table
    const monthlySummaryBody = document.querySelector('#compiledMonthlyTable tbody');
    if (monthlySummaryBody) {
      monthlySummaryBody.innerHTML = '';
      const monthsMap = {};
      const kelloggTaLogs = (taLogs || []).filter(t => !t.funder || t.funder === 'Kellogg' || t.funder === 'Joint');

      const recordMonths = [...reports, ...marketSurveys, ...mallSurveys, ...csaSurveys, ...farmerSurveys, ...kelloggTaLogs];
      recordMonths.forEach(item => {
        const m = formatMonthName(item.date);
        const sortKey = item.date ? item.date.substring(0, 7) : '0000-00';
        if (m !== 'N/A' && !monthsMap[m]) {
          monthsMap[m] = { month: m, sortKey, events: 0, attendees: 0, snap: 0, mall: 0, farmer: 0, taHours: 0 };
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
      kelloggTaLogs.forEach(t => {
        const m = formatMonthName(t.date);
        if (monthsMap[m]) {
          monthsMap[m].farmer += 1;
          monthsMap[m].taHours += Number(t.hours) || 0;
        }
      });

      const monthList = Object.values(monthsMap).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
      if (monthList.length === 0) {
        monthlySummaryBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-secondary); padding: 1.5rem;">No activity data recorded yet.</td></tr>`;
      } else {
        monthList.forEach(item => {
          const tr = document.createElement('tr');
          const hrsTxt = item.taHours > 0 ? ` (${Math.round(item.taHours * 10) / 10} hrs)` : '';
          tr.innerHTML = `
            <td><strong>${item.month}</strong></td>
            <td><span class="tag tag-active">${item.events} Events</span></td>
            <td>👥 ${item.attendees} Attendees</td>
            <td>🥦 ${item.snap} Families</td>
            <td>🚌 ${item.mall} Individuals</td>
            <td>👩‍🌾 ${item.farmer} Sessions${hrsTxt}</td>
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

      (taLogs || []).filter(t => !t.funder || t.funder === 'Kellogg' || t.funder === 'Joint').forEach(t => {
        const topicsTxt = Array.isArray(t.topics) && t.topics.length ? t.topics.join(', ') : (t.topic || 'General TA');
        allEntries.push({
          date: t.date || 'N/A',
          site: t.site || 'Sentli',
          category: '1-on-1 TA Log',
          focus: `${t.code || 'Grower'} · ${t.mode || 'Consultation'}`,
          topic: topicsTxt,
          participants: `${t.hours || 0} hrs${t.staff ? ' · ' + t.staff : ''}`,
          details: `Topics: ${topicsTxt}${t.barriers ? ' | Barriers: ' + t.barriers : ''}${t.notes ? ' | Actions: ' + t.notes : ''}`,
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
  document.addEventListener('click', async (e) => {
    const vb = e.target.closest('.btn-view-profile');
    if (vb) { const en = (window.__masterEntries || [])[Number(vb.getAttribute('data-idx'))]; if (en) openEventProfileModal(en); return; }

    const qHost = e.target.closest('.btn-quick-set-host');
    if (qHost) {
      e.preventDefault();
      const id = qHost.getAttribute('data-id');
      const siteVal = qHost.getAttribute('data-site');
      const rec = reports.find(r => r.id === id);
      if (rec && SITE_OPTIONS.includes(siteVal)) {
        rec.site = siteVal;
        setCachedData('wkkf_reports', reports);
        if (db) { try { await db.collection('wkkf_reports').doc(id).set({ site: siteVal }, { merge: true }); } catch (err) {} }
        renderReportsGrid();
        updateCompiledReport();
        showToast(`Confirmed Hosted By: ${siteVal}`, 'success');
      }
      return;
    }

    const bulkHost = e.target.closest('.btn-confirm-all-hosts');
    if (bulkHost) {
      e.preventDefault();
      const unconfirmed = reports.filter(r => r.id && !SITE_OPTIONS.includes(r.site));
      if (!unconfirmed.length) return;
      bulkHost.disabled = true;
      bulkHost.textContent = 'Confirming...';
      try {
        for (const rec of unconfirmed) {
          const s = getSite(rec);
          rec.site = s;
          if (db) await db.collection('wkkf_reports').doc(rec.id).set({ site: s }, { merge: true });
        }
        setCachedData('wkkf_reports', reports);
        renderReportsGrid();
        updateCompiledReport();
        showToast(`Confirmed Hosted By on ${unconfirmed.length} events!`, 'success');
      } catch (err) {
        showToast('Could not confirm all (' + (err.code || 'error') + ').', 'error');
      }
      return;
    }

    const attnJump = e.target.closest('.btn-attn-jump');
    if (attnJump) {
      e.preventDefault();
      const act = attnJump.getAttribute('data-act');
      if (act === 'open-ta') {
        switchTab('ta-view');
      } else if (act === 'crm-incubator') {
        switchTab('farmers-view');
        const dr = document.getElementById('farmerIntakeDrawer');
        if (dr) { dr.classList.add('active'); dr.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        const landSel = document.getElementById('fp-land');
        if (landSel) landSel.value = 'Hub Incubator Plot';
      } else if (act && act.startsWith('survey-')) {
        const sub = act.replace('survey-', '');
        switchTab('surveys-view');
        const tabBtn = document.querySelector(`.survey-tab[data-survey="${sub}"]`);
        if (tabBtn) tabBtn.click();
      }
      return;
    }

    const al = e.target.closest('.attn-link');
    if (al) { e.preventDefault(); const rec = reports.find(r => r.id === al.getAttribute('data-id')); if (rec) openEventProfileModal({ rec, date: rec.date, site: getSite(rec), category: `Activity (${rec.type || 'Event'})`, focus: rec.topic }); return; }
    if (e.target.id === 'eventProfileModal') e.target.classList.remove('active');
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.getElementById('eventProfileModal')?.classList.remove('active'); });
  ['rp-start', 'rp-end'].forEach(id => document.getElementById(id)?.addEventListener('change', renderReport));
  document.getElementById('btnReportCsv')?.addEventListener('click', exportReportCsv);
  document.getElementById('btnReportPrint')?.addEventListener('click', () => window.print());
  if (window.STAFF && window.STAFF.role === 'viewer') {
    document.documentElement.classList.add('role-viewer');
    ['navParticipants', 'navFarmers', 'navStaffAccess'].forEach(id => { const n = document.getElementById(id); if (n) n.style.display = 'none'; });
  }
  renderReport(); renderAttention(); renderSnapDashboard();
  setTimeout(publishPublicSummary, 6000);

  // =========================================================
  // PHASE 2 ENGINE: MULTI-YEAR FARMER PROFILES CRM,
  // 1-ON-1 TA HOURS PORTAL, OUTCOMES & 360° GROWER DOSSIER
  // =========================================================
  function addMonthsIso(isoDate, monthsToAdd) {
    if (!isoDate) return '';
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    d.setMonth(d.getMonth() + monthsToAdd);
    return d.toISOString().split('T')[0];
  }

  function getCheckedValues(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return [];
    return Array.from(el.querySelectorAll('input[type="checkbox"]:checked')).map(cb => cb.value);
  }
  function setCheckedValues(containerId, values) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const set = new Set(Array.isArray(values) ? values : []);
    el.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.checked = set.has(cb.value);
    });
  }

  function refreshParticipantDatalist() {
    const dl = document.getElementById('participantCodeList');
    if (!dl) return;
    const isAdmin = window.STAFF && window.STAFF.role === 'admin';
    const map = new Map();
    participantRegistry.forEach(p => {
      if (p && p.code && !p.staff) {
        map.set(p.code, isAdmin && p.name ? `${p.code} — ${p.name}` : p.code);
      }
    });
    farmerProfiles.forEach(fp => {
      if (fp && fp.code && !map.has(fp.code)) {
        map.set(fp.code, `${fp.code} (${shortStage(fp.stage)})`);
      }
    });
    const sortedCodes = Array.from(map.keys()).sort((a, b) => a.localeCompare(b));
    dl.innerHTML = sortedCodes.map(c => `<option value="${escHtml(c)}">${escHtml(map.get(c))}</option>`).join('');
  }

  function buildGrowerRollupMap() {
    const byCode = {};
    const ensure = (rawCode) => {
      const c = normParticipantCode(rawCode);
      if (!c) return null;
      if (!byCode[c]) {
        byCode[c] = {
          code: c,
          profile: null,
          registry: null,
          workshops: [],
          taSessions: [],
          taHours: 0,
          outcomes: [],
          totalSales: 0,
          totalGrants: 0,
          acresAdded: 0
        };
      }
      return byCode[c];
    };
    participantRegistry.forEach(p => {
      if (p && p.code && !p.staff) {
        const g = ensure(p.code);
        if (g) g.registry = p;
      }
    });
    farmerProfiles.forEach(fp => {
      if (fp && fp.code) {
        const g = ensure(fp.code);
        if (g) g.profile = fp;
      }
    });
    reports.forEach(r => {
      const seen = new Set();
      (r.attendees || []).forEach(a => {
        if (a && a.code && !a.staff && !seen.has(a.code)) {
          seen.add(a.code);
          const g = ensure(a.code);
          if (g) g.workshops.push(r);
        }
      });
    });
    taLogs.forEach(t => {
      if (t && t.code) {
        const g = ensure(t.code);
        if (g) {
          g.taSessions.push(t);
          g.taHours += Number(t.hours) || 0;
        }
      }
    });
    farmerOutcomes.forEach(o => {
      if (o && o.code) {
        const g = ensure(o.code);
        if (g) {
          g.outcomes.push(o);
          g.totalSales += Number(o.salesDollars) || 0;
          g.totalGrants += Number(o.fundingDollars) || 0;
          g.acresAdded += Number(o.acresAdded) || 0;
        }
      }
    });
    return byCode;
  }

  function getNextFollowupInfo(g) {
    const todayStr = new Date().toISOString().split('T')[0];
    const candidates = [];
    const fp = g.profile;
    const has6Mo = g.outcomes.some(o => /6-month/i.test(o.checkpoint || ''));
    const has12Mo = g.outcomes.some(o => /12-month/i.test(o.checkpoint || ''));
    if (fp) {
      if (fp.nextFollowupDate) candidates.push({ date: fp.nextFollowupDate, label: 'Outcome follow-up' });
      if (fp.followup6MoDate && !has6Mo) candidates.push({ date: fp.followup6MoDate, label: '6-mo check-in' });
      if (fp.followup12MoDate && !has12Mo) candidates.push({ date: fp.followup12MoDate, label: '12-mo check-in' });
    }
    g.taSessions.forEach(t => {
      if (t.followupDate && t.followupDate >= addMonthsIso(todayStr, -3)) {
        candidates.push({ date: t.followupDate, label: 'TA follow-up' });
      }
    });
    g.outcomes.forEach(o => {
      if (o.nextFollowupDate) candidates.push({ date: o.nextFollowupDate, label: 'Next outcome' });
    });
    if (!candidates.length) return null;
    candidates.sort((a, b) => a.date.localeCompare(b.date));
    // Pick earliest upcoming or most recent overdue
    const upcoming = candidates.find(c => c.date >= todayStr);
    const overdue = candidates.filter(c => c.date < todayStr).pop();
    const chosen = overdue || upcoming;
    if (!chosen) return null;
    const days = Math.round((new Date(chosen.date + 'T00:00:00') - new Date(todayStr + 'T00:00:00')) / 86400000);
    return { ...chosen, days, overdue: days < 0, soon: days >= 0 && days <= 30 };
  }

  function renderFarmerCrm() {
    const strip = document.getElementById('farmerPipelineStrip');
    const tbody = document.querySelector('#farmerProfilesTable tbody');
    const outBody = document.querySelector('#farmerOutcomesTable tbody');
    if (!strip || !tbody) return;

    const isAdmin = window.STAFF && window.STAFF.role === 'admin';
    const rollup = buildGrowerRollupMap();
    const profiledList = Object.values(rollup).filter(g => g.profile);

    // Stage counts & cumulative impact
    const stageCounts = [0, 0, 0, 0];
    let stageGraduations = 0;
    let totalAcres = 0;
    profiledList.forEach(g => {
      const fp = g.profile;
      const idx = stageIndex(fp.stage);
      stageCounts[idx] += 1;
      if (fp.baselineStage && stageIndex(fp.stage) > stageIndex(fp.baselineStage)) {
        stageGraduations += 1;
      }
      totalAcres += Number(fp.currentAcres != null ? fp.currentAcres : fp.acres) || 0;
    });
    const totalSalesAll = farmerOutcomes.reduce((n, o) => n + (Number(o.salesDollars) || 0), 0);
    const totalGrantsAll = farmerOutcomes.reduce((n, o) => n + (Number(o.fundingDollars) || 0), 0);
    const totalAcresAdded = farmerOutcomes.reduce((n, o) => n + (Number(o.acresAdded) || 0), 0);

    strip.innerHTML = `
      <div class="crm-stage-card" style="border-top:3px solid #94A3B8;">
        <div class="stage-step">Stage 1 · Entry</div>
        <div class="stage-name">🌱 Curious / Gardener</div>
        <div class="stage-val">${stageCounts[0]}</div>
        <div class="stage-sub">Home &amp; community plots</div>
      </div>
      <div class="crm-stage-card" style="border-top:3px solid #34D399;">
        <div class="stage-step">Stage 2 · Building</div>
        <div class="stage-name">🌿 Beginning Grower</div>
        <div class="stage-val">${stageCounts[1]}</div>
        <div class="stage-sub">Trialing beds &amp; first sales</div>
      </div>
      <div class="crm-stage-card" style="border-top:3px solid #16A34A;">
        <div class="stage-step">Stage 3 · Enterprise</div>
        <div class="stage-name">🚜 Beginning Farmer (0–10y)</div>
        <div class="stage-val">${stageCounts[2]}</div>
        <div class="stage-sub">Market / CSA / wholesale ready</div>
      </div>
      <div class="crm-stage-card" style="border-top:3px solid #2563EB;">
        <div class="stage-step">Stage 4 · Commercial</div>
        <div class="stage-name">🏛️ Established / Scaling</div>
        <div class="stage-val">${stageCounts[3]}</div>
        <div class="stage-sub">${stageGraduations} upward stage graduation${stageGraduations !== 1 ? 's' : ''}</div>
      </div>
      <div class="crm-stage-card" style="background:#F0FDF4; border-color:#BBF7D0;">
        <div class="stage-step" style="color:#166534;">Land &amp; Stewardship</div>
        <div class="stage-name">🌾 Acres Managed</div>
        <div class="stage-val" style="color:#14532D;">${Math.round(totalAcres * 100) / 100} ac</div>
        <div class="stage-sub">+${Math.round(totalAcresAdded * 100) / 100} ac added post-intake</div>
      </div>
      <div class="crm-stage-card" style="background:#EFF6FF; border-color:#BFDBFE;">
        <div class="stage-step" style="color:#1E40AF;">Longitudinal Outcomes</div>
        <div class="stage-name">💵 Grower Sales &amp; Capital</div>
        <div class="stage-val" style="color:#1E3A8A; font-size:1.3rem;">${money(totalSalesAll)}</div>
        <div class="stage-sub">${money(totalGrantsAll)} grants/loans unlocked</div>
      </div>
    `;

    // Follow-up radar
    const radarEl = document.getElementById('farmerFollowupRadar');
    if (radarEl) {
      const dueItems = profiledList
        .map(g => ({ g, fup: getNextFollowupInfo(g) }))
        .filter(x => x.fup && (x.fup.overdue || x.fup.soon))
        .sort((a, b) => a.fup.days - b.fup.days);
      radarEl.innerHTML = dueItems.length === 0 ? '' : `
        <div class="card" style="margin-bottom:1.25rem; border-left:4px solid #2563EB; padding:0.9rem 1.15rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
            <strong style="font-size:0.9rem;">📅 Longitudinal Follow-Up Radar (${dueItems.length} due or overdue)</strong>
            <span class="text-secondary" style="font-size:0.76rem;">6-month, 12-month, and 1-on-1 TA check-ins</span>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.45rem; margin-top:0.55rem;">
            ${dueItems.slice(0, 12).map(({ g, fup }) => `
              <button type="button" class="btn-secondary btn-sm btn-open-farmer-360" data-code="${escHtml(g.code)}" style="background:${fup.overdue ? '#FEF2F2' : '#EFF6FF'}; border-color:${fup.overdue ? '#FECACA' : '#BFDBFE'}; color:${fup.overdue ? '#991B1B' : '#1E40AF'};">
                <strong>${escHtml(g.code)}</strong> · ${escHtml(fup.label)} (${escHtml(fup.date)}${fup.overdue ? ' · overdue' : ` · in ${fup.days}d`})
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    // Filters
    const q = (document.getElementById('fpSearch')?.value || '').toLowerCase().trim();
    const fStage = document.getElementById('fpFilterStage')?.value || '';
    const fProg = document.getElementById('fpFilterProgram')?.value || '';
    const fSite = document.getElementById('fpFilterSite')?.value || '';

    const filtered = profiledList.filter(g => {
      const fp = g.profile;
      if (fStage && fp.stage !== fStage) return false;
      if (fProg && !(Array.isArray(fp.programs) && fp.programs.includes(fProg))) return false;
      if (fSite && fp.site !== fSite) return false;
      if (q) {
        const hay = [
          g.code,
          isAdmin && g.registry ? g.registry.name : '',
          fp.crops || '',
          (fp.markets || []).join(' '),
          (fp.certifications || []).join(' '),
          fp.goals || '',
          fp.zip || ''
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => stageIndex(b.profile.stage) - stageIndex(a.profile.stage) || (b.taHours - a.taHours) || a.code.localeCompare(b.code));

    const dirCount = document.getElementById('farmerDirectoryCount');
    if (dirCount) dirCount.textContent = `${filtered.length} of ${profiledList.length} Profile${profiledList.length !== 1 ? 's' : ''}`;

    tbody.innerHTML = filtered.length === 0
      ? `<tr><td colspan="9" style="text-align:center; color:var(--text-secondary); padding:1.5rem;">${profiledList.length === 0 ? 'No farmer profiles created yet. Click <strong>+ Intake / Edit Profile (FORM-08)</strong> above — or promote any participant from the <strong>Participants</strong> tab.' : 'No profiles match the current filters.'}</td></tr>`
      : filtered.map(g => {
          const fp = g.profile;
          const acresNow = Number(fp.currentAcres != null ? fp.currentAcres : fp.acres) || 0;
          const baseAc = Number(fp.baselineAcres != null ? fp.baselineAcres : acresNow) || 0;
          const acDelta = Math.round((acresNow - baseAc) * 100) / 100;
          const progs = (fp.programs || []).map(p => `<span class="tag" style="font-size:0.68rem; background:#F1F5F9; color:#334155;">${escHtml(p)}</span>`).join(' ');
          const certs = (fp.certifications || []).filter(c => c !== 'None').map(c => `<span class="tag" style="font-size:0.68rem; background:#ECFDF5; color:#065F46;">${escHtml(c)}</span>`).join(' ');
          const fup = getNextFollowupInfo(g);
          const fupHtml = fup
            ? `<span class="tag" style="font-size:0.72rem; background:${fup.overdue ? '#FEE2E2' : (fup.soon ? '#FEF3C7' : '#F1F5F9')}; color:${fup.overdue ? '#991B1B' : (fup.soon ? '#92400E' : '#334155')};">${escHtml(fup.date)}<br><small>${escHtml(fup.label)}</small></span>`
            : '<span style="color:#94A3B8;">—</span>';
          const adminName = isAdmin && g.registry && g.registry.name ? `<div style="font-size:0.73rem; color:var(--text-secondary);">${escHtml(g.registry.name)}</div>` : '';
          return `<tr>
            <td><a href="#" class="btn-open-farmer-360" data-code="${escHtml(g.code)}" style="color:var(--primary-color); font-weight:700; text-decoration:none;">${escHtml(g.code)}</a>${adminName}</td>
            <td>${stageBadgeHtml(fp.stage, fp.baselineStage)}${fp.yearStarted ? `<div style="font-size:0.72rem; color:var(--text-secondary); margin-top:2px;">Since ${escHtml(fp.yearStarted)}</div>` : ''}</td>
            <td><div style="display:flex; flex-wrap:wrap; gap:3px; align-items:center;">${siteBadge(fp.site || 'Sentli', false)} ${progs}</div></td>
            <td style="max-width:210px; white-space:normal;">
              <strong>${acresNow} ac</strong> (${escHtml(fp.landAccess || 'N/A')})${acDelta > 0 ? ` <span style="color:#15803D; font-weight:700;">+${acDelta}</span>` : ''}
              ${fp.crops ? `<div style="font-size:0.75rem; color:var(--text-secondary);">${escHtml(fp.crops)}</div>` : ''}
              ${certs ? `<div style="margin-top:2px;">${certs}</div>` : ''}
            </td>
            <td><strong>${g.workshops.length}</strong> event${g.workshops.length !== 1 ? 's' : ''}</td>
            <td><strong>${Math.round(g.taHours * 100) / 100} hrs</strong><div style="font-size:0.72rem; color:var(--text-secondary);">${g.taSessions.length} session${g.taSessions.length !== 1 ? 's' : ''}</div></td>
            <td>
              <strong>${money(g.totalSales)}</strong> sales
              ${g.totalGrants > 0 ? `<div style="font-size:0.74rem; color:#1E40AF; font-weight:600;">+${money(g.totalGrants)} grants/loans</div>` : `<div style="font-size:0.72rem; color:var(--text-secondary);">${g.outcomes.length} check-in${g.outcomes.length !== 1 ? 's' : ''}</div>`}
            </td>
            <td>${fupHtml}</td>
            <td style="white-space:nowrap;">
              <button type="button" class="btn-secondary btn-sm btn-open-farmer-360" data-code="${escHtml(g.code)}">🗂️ 360°</button>
              <button type="button" class="btn-secondary btn-sm btn-edit-farmer crm-write-only" data-code="${escHtml(g.code)}" title="Edit Profile">✏️</button>
              <button type="button" class="btn-secondary btn-sm btn-quick-ta crm-write-only" data-code="${escHtml(g.code)}" title="Log 1-on-1 TA">+TA</button>
              <button type="button" class="btn-secondary btn-sm btn-quick-outcome crm-write-only" data-code="${escHtml(g.code)}" title="Log 6/12-Mo Outcome">+📈</button>
              <button type="button" class="btn-del-farmer crm-write-only" data-code="${escHtml(g.code)}" title="Delete Farmer Profile" style="padding:2px 7px; border-radius:6px; border:1px solid #FECACA; background:#FEF2F2; color:#B91C1C; cursor:pointer; font-weight:700;">✕</button>
            </td>
          </tr>`;
        }).join('');

    // Render Outcomes Table
    if (outBody) {
      const sortedOut = [...farmerOutcomes].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      const outCount = document.getElementById('farmerOutcomesCount');
      if (outCount) outCount.textContent = `${sortedOut.length} Check-In${sortedOut.length !== 1 ? 's' : ''}`;
      outBody.innerHTML = sortedOut.length === 0
        ? `<tr><td colspan="10" style="text-align:center; color:var(--text-secondary); padding:1.25rem;">No 6- or 12-month outcomes check-ins logged yet.</td></tr>`
        : sortedOut.map(o => {
            const certs = Array.isArray(o.certificationsObtained) && o.certificationsObtained.length ? o.certificationsObtained.join(', ') : '';
            const mktCert = [o.newMarkets ? `Markets: ${o.newMarkets}` : '', certs ? `Certs: ${certs}` : ''].filter(Boolean).join(' · ') || '—';
            const grantTxt = (Number(o.fundingDollars) > 0 || o.grantsLoansAccessed)
              ? `${Number(o.fundingDollars) > 0 ? money(o.fundingDollars) : ''}${o.grantsLoansAccessed ? ' (' + o.grantsLoansAccessed + ')' : ''}`
              : '—';
            const chalTxt = [o.challenges ? `⚠️ ${o.challenges}` : '', o.helpNeeded ? `➡️ Needs: ${o.helpNeeded}` : ''].filter(Boolean).join(' | ') || '—';
            return `<tr>
              <td>${escHtml(o.date || '')}</td>
              <td><a href="#" class="btn-open-farmer-360" data-code="${escHtml(o.code)}" style="color:var(--primary-color); font-weight:700; text-decoration:none;">${escHtml(o.code)}</a></td>
              <td><span class="tag tag-primary" style="font-size:0.72rem;">${escHtml(o.checkpoint || 'Follow-Up')}</span></td>
              <td>${escHtml(o.funder || 'Kellogg')}</td>
              <td><strong>${money(o.salesDollars || 0)}</strong></td>
              <td>${Number(o.acresAdded) > 0 ? '+' + Number(o.acresAdded) + ' ac' : '—'}</td>
              <td style="max-width:200px; white-space:normal;">${escHtml(mktCert)}</td>
              <td style="max-width:170px; white-space:normal;">${escHtml(grantTxt)}</td>
              <td style="max-width:220px; white-space:normal;">${escHtml(chalTxt)}</td>
              <td>${o.id ? `<button type="button" class="btn-del-outcome" data-id="${escHtml(o.id)}" title="Delete outcome entry" style="padding:2px 7px; border-radius:6px; border:1px solid #FECACA; background:#FEF2F2; color:#B91C1C; cursor:pointer; font-weight:700;">✕</button>` : ''}</td>
            </tr>`;
          }).join('');
    }
  }

  // ---------- 1-on-1 TA Hours Portal Renderer ----------
  function renderTaPortal() {
    const strip = document.getElementById('taKpiStrip');
    const topicEl = document.getElementById('taTopicBreakdown');
    const tbody = document.querySelector('#taLogTable tbody');
    if (!strip || !tbody) return;

    const totalHours = taLogs.reduce((n, t) => n + (Number(t.hours) || 0), 0);
    const uniqueAll = new Set(taLogs.map(t => normParticipantCode(t.code)).filter(Boolean));
    const kelloggRoll = computeKelloggTaSummary(getCachedData(SURVEY_KEYS.farmer), taLogs);
    const bfrdpCodes = new Set(taLogs.filter(t => t.funder === 'BFRDP' || t.funder === 'Joint').map(t => normParticipantCode(t.code)).filter(Boolean));

    const hrsBySite = { Sentli: 0, UTRGV: 0, Joint: 0 };
    const hrsByMode = {};
    const topicStats = {};
    const todayStr = new Date().toISOString().split('T')[0];
    let dueFups = 0;

    taLogs.forEach(t => {
      const h = Number(t.hours) || 0;
      const s = SITE_OPTIONS.includes(t.site) ? t.site : 'Sentli';
      hrsBySite[s] = (hrsBySite[s] || 0) + h;
      const m = t.mode || 'Farm visit';
      hrsByMode[m] = (hrsByMode[m] || 0) + h;
      const tList = Array.isArray(t.topics) && t.topics.length ? t.topics : (t.topic ? [t.topic] : ['General Advising']);
      tList.forEach(tp => {
        if (!tp) return;
        if (!topicStats[tp]) topicStats[tp] = { hours: 0, sessions: 0 };
        topicStats[tp].hours += h;
        topicStats[tp].sessions += 1;
      });
      if (t.followupDate && t.followupDate <= addMonthsIso(todayStr, 1)) dueFups += 1;
    });

    strip.innerHTML = `
      <div class="crm-stage-card" style="border-top:3px solid var(--primary-color);">
        <div class="stage-step">Cumulative Advising</div>
        <div class="stage-name">⏱️ Total 1-on-1 TA Hours</div>
        <div class="stage-val">${Math.round(totalHours * 100) / 100} hrs</div>
        <div class="stage-sub">${taLogs.length} logged session${taLogs.length !== 1 ? 's' : ''}</div>
      </div>
      <div class="crm-stage-card" style="border-top:3px solid #16A34A;">
        <div class="stage-step">Kellogg Goal (10 Farmers)</div>
        <div class="stage-name">👩‍🌾 Kellogg Farmers Assisted</div>
        <div class="stage-val">${kelloggRoll.uniqueFarmers} <small style="font-size:0.85rem; color:var(--text-secondary);">/ 10</small></div>
        <div class="stage-sub">${uniqueAll.size} unique center-wide · ${bfrdpCodes.size} BFRDP</div>
      </div>
      <div class="crm-stage-card" style="border-top:3px solid #D97706;">
        <div class="stage-step">Partner Delivery</div>
        <div class="stage-name">🤝 Hours by Partner</div>
        <div class="stage-val" style="font-size:1.15rem;">Sentli ${Math.round(hrsBySite.Sentli * 10) / 10}h · UTRGV ${Math.round(hrsBySite.UTRGV * 10) / 10}h</div>
        <div class="stage-sub">Joint: ${Math.round(hrsBySite.Joint * 10) / 10} hrs</div>
      </div>
      <div class="crm-stage-card" style="border-top:3px solid #2563EB;">
        <div class="stage-step">Field vs. Remote</div>
        <div class="stage-name">🚜 Delivery Modes</div>
        <div class="stage-val" style="font-size:1.1rem;">${Object.entries(hrsByMode).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k}: ${Math.round(v * 10) / 10}h`).join(' · ') || '0 hrs'}</div>
        <div class="stage-sub">${dueFups} follow-up${dueFups !== 1 ? 's' : ''} scheduled within 30d</div>
      </div>
    `;

    if (topicEl) {
      const entries = Object.entries(topicStats).sort((a, b) => b[1].hours - a[1].hours);
      if (entries.length === 0) {
        topicEl.innerHTML = `<p class="text-secondary" style="font-size:0.83rem; margin:0;">No 1-on-1 TA sessions logged yet. Submit a FORM-07 entry on the left to see hours broken down by technical topic.</p>`;
      } else {
        const maxH = Math.max(...entries.map(([, v]) => v.hours), 1);
        topicEl.innerHTML = entries.map(([tp, v]) => `
          <div style="margin-bottom:0.55rem;">
            <div style="display:flex; justify-content:space-between; font-size:0.8rem; margin-bottom:2px;">
              <strong>${escHtml(tp)}</strong>
              <span class="text-secondary">${Math.round(v.hours * 100) / 100} hrs · ${v.sessions} session${v.sessions !== 1 ? 's' : ''}</span>
            </div>
            <div style="background:#E2E8F0; border-radius:6px; height:8px;">
              <div style="background:var(--primary-color); width:${Math.max(4, Math.round((v.hours / maxH) * 100))}%; height:8px; border-radius:6px;"></div>
            </div>
          </div>
        `).join('');
      }
    }

    const q = (document.getElementById('taSearch')?.value || '').toLowerCase().trim();
    const fFunder = document.getElementById('taFilterFunder')?.value || '';
    const fSite = document.getElementById('taFilterSite')?.value || '';

    const filtered = [...taLogs].filter(t => {
      if (fFunder && (t.funder || 'Kellogg') !== fFunder) return false;
      if (fSite && (t.site || 'Sentli') !== fSite) return false;
      if (q) {
        const hay = [t.code, t.staff, t.mode, (t.topics || []).join(' '), t.topic, t.barriers, t.notes].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const cntEl = document.getElementById('taLedgerCount');
    if (cntEl) cntEl.textContent = `${filtered.length} Session${filtered.length !== 1 ? 's' : ''}`;

    tbody.innerHTML = filtered.length === 0
      ? `<tr><td colspan="8" style="text-align:center; color:var(--text-secondary); padding:1.25rem;">No 1-on-1 TA sessions match.</td></tr>`
      : filtered.map(t => {
          const topicsArr = Array.isArray(t.topics) && t.topics.length ? t.topics : (t.topic ? [t.topic] : []);
          const topicsHtml = topicsArr.map(x => `<span class="tag" style="font-size:0.68rem; margin:1px;">${escHtml(x)}</span>`).join(' ') || '—';
          const barNotes = [t.barriers ? `<strong>Barriers:</strong> ${escHtml(t.barriers)}` : '', t.notes ? `<strong>Actions:</strong> ${escHtml(t.notes)}` : ''].filter(Boolean).join('<br>') || '<span style="color:#94A3B8;">—</span>';
          const isOverdue = t.followupDate && t.followupDate < todayStr;
          return `<tr>
            <td>${escHtml(t.date || '')}</td>
            <td><a href="#" class="btn-open-farmer-360" data-code="${escHtml(t.code)}" style="color:var(--primary-color); font-weight:700; text-decoration:none;">${escHtml(t.code)}</a>${t.staff ? `<div style="font-size:0.72rem; color:var(--text-secondary);">by ${escHtml(t.staff)}</div>` : ''}</td>
            <td>${siteBadge(t.site || 'Sentli', false)} <span class="tag" style="font-size:0.68rem;">${escHtml(t.funder || 'Kellogg')}</span></td>
            <td><strong>${Number(t.hours) || 0} hrs</strong><div style="font-size:0.72rem; color:var(--text-secondary);">${escHtml(t.mode || 'Farm visit')}</div></td>
            <td style="max-width:200px; white-space:normal;">${topicsHtml}</td>
            <td style="max-width:240px; white-space:normal; font-size:0.78rem;">${barNotes}</td>
            <td>${t.followupDate ? `<span class="tag" style="font-size:0.7rem; background:${isOverdue ? '#FEE2E2' : '#F1F5F9'}; color:${isOverdue ? '#991B1B' : '#334155'};">${escHtml(t.followupDate)}</span>` : '—'}</td>
            <td>${t.id ? `<button type="button" class="btn-del-ta" data-id="${escHtml(t.id)}" title="Delete TA session" style="padding:2px 7px; border-radius:6px; border:1px solid #FECACA; background:#FEF2F2; color:#B91C1C; cursor:pointer; font-weight:700;">✕</button>` : ''}</td>
          </tr>`;
        }).join('');
  }

  // ---------- 360° Longitudinal Farmer Dossier Modal ----------
  function openFarmerDossier(rawCode) {
    const code = normParticipantCode(rawCode);
    if (!code) return;
    const modal = document.getElementById('farmerProfileModal');
    const body = document.getElementById('farmerProfileBody');
    if (!modal || !body) return;

    const isAdmin = window.STAFF && window.STAFF.role === 'admin';
    const rollup = buildGrowerRollupMap();
    const g = rollup[code] || { code, profile: null, registry: null, workshops: [], taSessions: [], taHours: 0, outcomes: [], totalSales: 0, totalGrants: 0, acresAdded: 0 };
    const fp = g.profile;
    const reg = g.registry;

    const curStage = fp ? fp.stage : 'Curious / Home Gardener';
    const curIdx = stageIndex(curStage);
    const baseIdx = fp && fp.baselineStage ? stageIndex(fp.baselineStage) : curIdx;
    const curYear = new Date().getFullYear();
    const yrsFarming = fp && Number(fp.yearStarted) > 1900 ? Math.max(0, curYear - Number(fp.yearStarted)) : null;
    const acresNow = fp ? (Number(fp.currentAcres != null ? fp.currentAcres : fp.acres) || 0) : g.acresAdded;

    // Build unified chronological timeline
    const timeline = [];
    if (fp && fp.intakeDate) {
      timeline.push({
        date: fp.intakeDate,
        badge: '📋 Profile Intake (FORM-08)',
        bg: '#ECFDF5', color: '#065F46',
        title: `Onboarded at stage: ${fp.baselineStage || fp.stage}`,
        detail: [
          fp.landAccess ? `Land: ${fp.landAccess} (${fp.baselineAcres != null ? fp.baselineAcres : acresNow} ac)` : '',
          fp.crops ? `Growing: ${fp.crops}` : '',
          fp.goals ? `12-Mo Goals: ${fp.goals}` : ''
        ].filter(Boolean).join(' · ')
      });
    }
    if (fp && Array.isArray(fp.stageHistory)) {
      fp.stageHistory.forEach(sh => {
        if (sh && sh.stage) {
          timeline.push({
            date: sh.date || fp.updatedDate || '',
            badge: '🚀 Lifecycle Progression',
            bg: '#DBEAFE', color: '#1E40AF',
            title: `${sh.from ? sh.from + ' → ' : ''}${sh.stage}`,
            detail: sh.note || ''
          });
        }
      });
    }
    g.workshops.forEach(w => {
      timeline.push({
        date: w.date || '',
        badge: `🌾 ${w.type || 'Workshop'}`,
        bg: '#F0FDF4', color: '#166534',
        title: w.topic || 'Program Event',
        detail: `Hosted by ${getSite(w)}${w.story ? ' — ' + w.story.slice(0, 140) : ''}`
      });
    });
    g.taSessions.forEach(t => {
      const tps = Array.isArray(t.topics) && t.topics.length ? t.topics.join(', ') : (t.topic || 'Advising');
      timeline.push({
        date: t.date || '',
        badge: `🛠️ 1-on-1 TA (${t.hours || 0} hrs · ${t.mode || 'Visit'})`,
        bg: '#FEF3C7', color: '#92400E',
        title: tps,
        detail: [
          t.staff ? `Advisor: ${t.staff} (${t.site || 'Sentli'} · ${t.funder || 'Kellogg'})` : '',
          t.barriers ? `Barriers: ${t.barriers}` : '',
          t.notes ? `Actions: ${t.notes}` : ''
        ].filter(Boolean).join(' · ')
      });
    });
    g.outcomes.forEach(o => {
      timeline.push({
        date: o.date || '',
        badge: `📈 ${o.checkpoint || 'Outcome'} (FORM-09)`,
        bg: '#EFF6FF', color: '#1E40AF',
        title: `Sales: ${money(o.salesDollars || 0)}${Number(o.acresAdded) > 0 ? ` · +${o.acresAdded} ac` : ''}${Number(o.fundingDollars) > 0 ? ` · Grants/Loans: ${money(o.fundingDollars)}` : ''}`,
        detail: [
          o.newMarkets ? `New markets: ${o.newMarkets}` : '',
          Array.isArray(o.certificationsObtained) && o.certificationsObtained.length ? `Certs earned: ${o.certificationsObtained.join(', ')}` : '',
          o.grantsLoansAccessed ? `Capital source: ${o.grantsLoansAccessed}` : '',
          o.challenges ? `Challenges: ${o.challenges}` : '',
          o.helpNeeded ? `Next help: ${o.helpNeeded}` : ''
        ].filter(Boolean).join(' · ')
      });
    });
    timeline.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const stepperHtml = STAGE_ORDER.map((st, i) => {
      const cls = i === curIdx ? 'journey-step current' : (i < curIdx ? 'journey-step reached' : 'journey-step');
      const baseTag = (fp && i === baseIdx && baseIdx !== curIdx) ? `<div style="font-size:0.68rem; color:#475569; margin-top:2px;">Baseline start</div>` : '';
      const nowTag = i === curIdx ? `<div style="font-size:0.68rem; color:#15803D; margin-top:2px;">${fp ? 'Current stage' : 'Default (no intake yet)'}</div>` : '';
      return `<div class="${cls}"><div>${shortStage(st)}</div>${baseTag}${nowTag}</div>`;
    }).join('');

    const mini = (lbl, val, sub) => `<div style="background:#F8FAFC; border:1px solid var(--border-color); border-radius:10px; padding:0.65rem 0.8rem;"><div style="font-size:0.72rem; color:var(--text-secondary); font-weight:600;">${lbl}</div><div style="font-size:1.18rem; font-weight:800; color:var(--text-primary); margin:0.15rem 0;">${val}</div><div style="font-size:0.72rem; color:var(--text-secondary);">${sub}</div></div>`;

    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:1rem; border-bottom:1px solid var(--border-color); padding-bottom:0.9rem;">
        <div>
          <div style="font-size:0.75rem; font-weight:700; letter-spacing:0.06em; color:var(--primary-color);">360° LONGITUDINAL GROWER DOSSIER</div>
          <h2 style="margin:0.2rem 0 0.35rem; display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <span>${escHtml(code)}</span>
            ${fp ? siteBadge(fp.site || 'Sentli', false) : ''}
            ${(fp && fp.programs ? fp.programs : []).map(p => `<span class="tag" style="font-size:0.72rem;">${escHtml(p)}</span>`).join('')}
            ${yrsFarming !== null ? `<span class="tag" style="font-size:0.72rem; background:#ECFDF5; color:#065F46;">${yrsFarming} yr${yrsFarming !== 1 ? 's' : ''} growing${yrsFarming <= 10 ? ' · USDA Beg. Farmer' : ''}</span>` : ''}
          </h2>
          <div style="font-size:0.82rem; color:var(--text-secondary);">
            ${isAdmin && reg ? `<strong>Admin Registry View:</strong> ${escHtml(reg.name || 'Unnamed')}${reg.phone ? ' · ' + escHtml(reg.phone) : ''}${reg.email ? ' · ' + escHtml(reg.email) : ''}` : 'Identity protected in private Staff Registry (pseudonymous code view)'}
            ${fp && fp.zip ? ` · ZIP <strong>${escHtml(fp.zip)}</strong>${ZIP_AREAS[fp.zip] ? ' (' + ZIP_AREAS[fp.zip] + ')' : ''}` : ''}
          </div>
        </div>
        <div class="no-print" style="display:flex; gap:0.4rem; flex-wrap:wrap;">
          <button type="button" class="btn-secondary btn-sm btn-edit-farmer crm-write-only" data-code="${escHtml(code)}">${fp ? '✏️ Edit Profile' : '+ Create FORM-08 Profile'}</button>
          <button type="button" class="btn-secondary btn-sm btn-quick-ta crm-write-only" data-code="${escHtml(code)}">🛠️ + Log TA</button>
          <button type="button" class="btn-secondary btn-sm btn-quick-outcome crm-write-only" data-code="${escHtml(code)}">📈 + Outcome</button>
          <button type="button" class="btn-secondary btn-sm" id="btnPrintFarmerDossier">🖨️ Print</button>
          <button type="button" class="btn-secondary btn-sm" id="btnCloseFarmerDossier">Close ✕</button>
        </div>
      </div>

      <div class="journey-stepper">${stepperHtml}</div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(155px, 1fr)); gap:0.65rem; margin-bottom:1rem;">
        ${mini('Workshops Attended', g.workshops.length, g.workshops.length >= 5 ? '✅ 5+ certificate met' : `${Math.max(0, 5 - g.workshops.length)} to 5-session goal`)}
        ${mini('1-on-1 TA Logged', `${Math.round(g.taHours * 100) / 100} hrs`, `${g.taSessions.length} advising session${g.taSessions.length !== 1 ? 's' : ''}`)}
        ${mini('Land & Acreage', `${Math.round(acresNow * 100) / 100} ac`, fp ? escHtml(fp.landAccess || 'Not set') : 'No intake yet')}
        ${mini('Reported Sales', money(g.totalSales), `${g.outcomes.length} outcome check-in${g.outcomes.length !== 1 ? 's' : ''}`)}
        ${mini('Grants & Loans', money(g.totalGrants), g.totalGrants > 0 ? 'External capital unlocked' : 'None logged yet')}
        ${mini('Certifications', fp && (fp.certifications || []).filter(c => c !== 'None').length ? escHtml(fp.certifications.filter(c => c !== 'None').join(', ')) : 'None yet', fp && (fp.markets || []).length ? escHtml(fp.markets.slice(0, 2).join(', ')) : 'Markets not set')}
      </div>

      ${fp && (fp.crops || fp.goals || (fp.markets && fp.markets.length)) ? `
        <div style="background:#F0FDF4; border:1px solid #BBF7D0; border-radius:10px; padding:0.75rem 1rem; margin-bottom:1rem; font-size:0.84rem; line-height:1.6;">
          ${fp.crops ? `<div><strong>Crops / Livestock:</strong> ${escHtml(fp.crops)}</div>` : ''}
          ${fp.markets && fp.markets.length ? `<div><strong>Active Sales Channels:</strong> ${escHtml(fp.markets.join(', '))}</div>` : ''}
          ${fp.goals ? `<div><strong>12-Month Grower Goals:</strong> ${escHtml(fp.goals)}</div>` : ''}
        </div>
      ` : ''}

      <h3 style="font-size:0.95rem; margin:0 0 0.65rem;">📅 Unified Multi-Year Activity &amp; Impact Timeline (${timeline.length})</h3>
      ${timeline.length === 0
        ? `<p class="text-secondary" style="font-size:0.85rem;">No workshops, TA sessions, or intake records logged for ${escHtml(code)} yet.</p>`
        : `<div class="dossier-timeline">${timeline.map(ev => `
            <div class="dossier-event">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.4rem; margin-bottom:0.2rem;">
                <span class="tag" style="background:${ev.bg}; color:${ev.color}; font-weight:700; font-size:0.72rem;">${escHtml(ev.badge)}</span>
                <span style="font-size:0.76rem; color:var(--text-secondary); font-weight:600;">${escHtml(ev.date || 'Undated')}</span>
              </div>
              <div style="font-weight:700; color:var(--text-primary);">${escHtml(ev.title)}</div>
              ${ev.detail ? `<div style="font-size:0.79rem; color:var(--text-secondary); margin-top:0.15rem;">${escHtml(ev.detail)}</div>` : ''}
            </div>
          `).join('')}</div>`
      }
    `;

    modal.classList.add('active');
    document.getElementById('btnCloseFarmerDossier').onclick = () => modal.classList.remove('active');
    document.getElementById('btnPrintFarmerDossier').onclick = () => {
      document.body.classList.add('printing-modal');
      window.print();
      setTimeout(() => document.body.classList.remove('printing-modal'), 500);
    };
  }

  function populateFarmerFormForCode(rawCode) {
    const code = normParticipantCode(rawCode);
    const codeInput = document.getElementById('fp-code');
    if (codeInput) codeInput.value = code;
    const existing = farmerProfiles.find(p => p.code === code);
    const today = new Date().toISOString().split('T')[0];
    if (existing) {
      document.getElementById('fp-date').value = existing.updatedDate || existing.intakeDate || today;
      document.getElementById('fp-year-started').value = existing.yearStarted || '';
      document.getElementById('fp-site').value = existing.site || 'Sentli';
      document.getElementById('fp-stage').value = STAGE_ORDER.includes(existing.stage) ? existing.stage : STAGE_ORDER[0];
      document.getElementById('fp-land').value = existing.landAccess || 'Own';
      document.getElementById('fp-acres').value = existing.currentAcres != null ? existing.currentAcres : (existing.acres || '');
      document.getElementById('fp-zip').value = existing.zip || '';
      document.getElementById('fp-crops').value = existing.crops || '';
      document.getElementById('fp-goals').value = existing.goals || '';
      document.getElementById('fp-fup6').value = existing.followup6MoDate || addMonthsIso(existing.intakeDate || today, 6);
      document.getElementById('fp-fup12').value = existing.followup12MoDate || addMonthsIso(existing.intakeDate || today, 12);
      setCheckedValues('fp-programs-group', existing.programs || ['Kellogg']);
      setCheckedValues('fp-certs-group', existing.certifications || []);
      setCheckedValues('fp-markets-group', existing.markets || []);
    } else {
      document.getElementById('fp-date').value = today;
      document.getElementById('fp-fup6').value = addMonthsIso(today, 6);
      document.getElementById('fp-fup12').value = addMonthsIso(today, 12);
      setCheckedValues('fp-programs-group', ['Kellogg']);
      setCheckedValues('fp-certs-group', []);
      setCheckedValues('fp-markets-group', []);
    }
  }

  // ---------- Phase 2 UI Bindings & Form Submissions ----------
  const todayIsoStr = () => new Date().toISOString().split('T')[0];
  ['fp-date', 'fo-date', 'ta-date'].forEach(id => {
    const el = document.getElementById(id);
    if (el && !el.value) el.value = todayIsoStr();
  });
  if (document.getElementById('fp-fup6') && !document.getElementById('fp-fup6').value) {
    document.getElementById('fp-fup6').value = addMonthsIso(todayIsoStr(), 6);
    document.getElementById('fp-fup12').value = addMonthsIso(todayIsoStr(), 12);
  }
  document.getElementById('fp-date')?.addEventListener('change', (e) => {
    const d = e.target.value;
    if (!d) return;
    const f6 = document.getElementById('fp-fup6'), f12 = document.getElementById('fp-fup12');
    if (f6 && !f6.value) f6.value = addMonthsIso(d, 6);
    if (f12 && !f12.value) f12.value = addMonthsIso(d, 12);
  });
  document.getElementById('fp-code')?.addEventListener('change', (e) => {
    const c = normParticipantCode(e.target.value);
    e.target.value = c;
    if (farmerProfiles.some(p => p.code === c)) populateFarmerFormForCode(c);
  });

  document.getElementById('btnOpenFarmerIntake')?.addEventListener('click', () => {
    document.getElementById('farmerOutcomeDrawer')?.classList.remove('active');
    document.getElementById('farmerIntakeDrawer')?.classList.toggle('active');
  });
  document.getElementById('btnCloseFarmerIntake')?.addEventListener('click', () => {
    document.getElementById('farmerIntakeDrawer')?.classList.remove('active');
  });
  document.getElementById('btnOpenOutcomeDrawer')?.addEventListener('click', () => {
    document.getElementById('farmerIntakeDrawer')?.classList.remove('active');
    document.getElementById('farmerOutcomeDrawer')?.classList.toggle('active');
  });
  document.getElementById('btnCloseOutcomeDrawer')?.addEventListener('click', () => {
    document.getElementById('farmerOutcomeDrawer')?.classList.remove('active');
  });
  document.getElementById('btnResetFarmerForm')?.addEventListener('click', () => {
    document.getElementById('farmerIntakeForm')?.reset();
    document.getElementById('fp-date').value = todayIsoStr();
    document.getElementById('fp-fup6').value = addMonthsIso(todayIsoStr(), 6);
    document.getElementById('fp-fup12').value = addMonthsIso(todayIsoStr(), 12);
    setCheckedValues('fp-programs-group', ['Kellogg']);
  });

  // Mint code in private participant_registry from detachable FORM-08 slip
  document.getElementById('btnMintFarmerCode')?.addEventListener('click', async () => {
    const name = (document.getElementById('mint-name')?.value || '').trim();
    const phone = (document.getElementById('mint-phone')?.value || '').trim();
    const email = (document.getElementById('mint-email')?.value || '').trim();
    if (!name) { showToast('Enter the grower full name first to mint or look up their P-code.', 'warning'); return; }
    try {
      const res = await resolveParticipant({ name, phone, email });
      if (res && res.code) {
        populateFarmerFormForCode(res.code);
        document.getElementById('mint-name').value = '';
        document.getElementById('mint-phone').value = '';
        document.getElementById('mint-email').value = '';
        const det = document.getElementById('newRegistryMintBox');
        if (det) det.open = false;
        showToast(`Assigned code ${res.code} in private Staff Registry!`, 'success');
      }
    } catch (err) {
      console.error('Mint code error:', err);
      showToast('Could not mint code in cloud registry (' + (err.message || 'offline') + ').', 'error');
    }
  });

  // Save FORM-08 Farmer Profile
  document.getElementById('farmerIntakeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = normParticipantCode(document.getElementById('fp-code')?.value);
    if (!code) { showToast('Enter a valid Participant Code (e.g., P-0001).', 'warning'); return; }
    const existing = farmerProfiles.find(p => p.code === code) || null;
    const dateVal = document.getElementById('fp-date')?.value || todayIsoStr();
    const stageVal = document.getElementById('fp-stage')?.value || STAGE_ORDER[0];
    const acresVal = parseFloat(document.getElementById('fp-acres')?.value);
    const cleanAcres = isNaN(acresVal) ? 0 : acresVal;
    const programs = getCheckedValues('fp-programs-group');
    const certifications = getCheckedValues('fp-certs-group');
    const markets = getCheckedValues('fp-markets-group');

    const stageHistory = existing && Array.isArray(existing.stageHistory) ? [...existing.stageHistory] : [];
    if (existing && existing.stage && existing.stage !== stageVal) {
      stageHistory.push({ date: dateVal, from: existing.stage, stage: stageVal, note: 'Profile stage updated' });
    }

    const payload = {
      code,
      intakeDate: existing && existing.intakeDate ? existing.intakeDate : dateVal,
      updatedDate: dateVal,
      yearStarted: document.getElementById('fp-year-started')?.value ? Number(document.getElementById('fp-year-started').value) : null,
      site: document.getElementById('fp-site')?.value || 'Sentli',
      stage: stageVal,
      baselineStage: existing && existing.baselineStage ? existing.baselineStage : stageVal,
      stageHistory,
      landAccess: document.getElementById('fp-land')?.value || 'Own',
      baselineAcres: existing && existing.baselineAcres != null ? existing.baselineAcres : cleanAcres,
      currentAcres: cleanAcres,
      zip: (document.getElementById('fp-zip')?.value || '').trim(),
      programs: programs.length ? programs : ['Kellogg'],
      crops: (document.getElementById('fp-crops')?.value || '').trim(),
      certifications,
      markets,
      goals: (document.getElementById('fp-goals')?.value || '').trim(),
      followup6MoDate: document.getElementById('fp-fup6')?.value || addMonthsIso(dateVal, 6),
      followup12MoDate: document.getElementById('fp-fup12')?.value || addMonthsIso(dateVal, 12)
    };

    try {
      if (db) {
        await db.collection('farmer_profiles').doc(code).set({
          ...payload,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      }
      const idx = farmerProfiles.findIndex(p => p.code === code);
      if (idx >= 0) farmerProfiles[idx] = payload;
      else farmerProfiles.push(payload);
      setCachedData('farmer_profiles', farmerProfiles);
      renderFarmerCrm();
      renderParticipants();
      updateCompiledReport();
      document.getElementById('farmerIntakeDrawer')?.classList.remove('active');
      showToast(`Saved longitudinal profile for ${code}!`, 'success');
    } catch (err) {
      console.error('Save farmer profile error:', err);
      const idx = farmerProfiles.findIndex(p => p.code === code);
      if (idx >= 0) farmerProfiles[idx] = payload;
      else farmerProfiles.push(payload);
      setCachedData('farmer_profiles', farmerProfiles);
      renderFarmerCrm();
      showToast(`Saved ${code} locally (${err.code || 'offline'}).`, 'warning');
    }
  });

  // Save FORM-09 Post-Season Outcome & Auto-Rollup into Farmer Profile
  document.getElementById('farmerOutcomeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = normParticipantCode(document.getElementById('fo-code')?.value);
    if (!code) { showToast('Enter a valid Participant Code.', 'warning'); return; }
    const dateVal = document.getElementById('fo-date')?.value || todayIsoStr();
    const salesDollars = parseFloat(document.getElementById('fo-sales')?.value) || 0;
    const acresAdded = parseFloat(document.getElementById('fo-acres-added')?.value) || 0;
    const fundingDollars = parseFloat(document.getElementById('fo-grants-amount')?.value) || 0;
    const newStage = document.getElementById('fo-new-stage')?.value || '';
    const certsObtained = getCheckedValues('fo-certs-group');
    const newMarkets = (document.getElementById('fo-new-markets')?.value || '').trim();
    const nextFollowupDate = document.getElementById('fo-next-fup')?.value || '';

    const outcomePayload = {
      code,
      date: dateVal,
      checkpoint: document.getElementById('fo-checkpoint')?.value || '6-Month',
      funder: document.getElementById('fo-funder')?.value || 'Kellogg',
      periodCovered: (document.getElementById('fo-period')?.value || '').trim(),
      contactMethod: document.getElementById('fo-contact')?.value || 'In person',
      completedBy: (document.getElementById('fo-staff')?.value || '').trim(),
      salesDollars,
      acresAdded,
      fundingDollars,
      grantsLoansAccessed: (document.getElementById('fo-grants-desc')?.value || '').trim(),
      newMarkets,
      certificationsObtained: certsObtained,
      newStage,
      challenges: (document.getElementById('fo-challenges')?.value || '').trim(),
      helpNeeded: (document.getElementById('fo-help')?.value || '').trim(),
      nextFollowupDate
    };

    try {
      let savedOutId = 'local-out-' + Date.now();
      if (db) {
        const docRef = await db.collection('farmer_outcomes').add({
          ...outcomePayload,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        savedOutId = docRef.id;
      }
      if (!farmerOutcomes.some(o => o.id === savedOutId)) {
        farmerOutcomes.unshift({ id: savedOutId, ...outcomePayload });
        setCachedData('farmer_outcomes', farmerOutcomes);
      }

      // Roll changes into farmer_profiles/{code}
      const existing = farmerProfiles.find(p => p.code === code);
      const baseAcres = existing ? (Number(existing.currentAcres != null ? existing.currentAcres : existing.acres) || 0) : 0;
      const mergedCerts = Array.from(new Set([...(existing?.certifications || []).filter(c => c !== 'None'), ...certsObtained]));
      const marketTokens = newMarkets ? newMarkets.split(',').map(s => s.trim()).filter(Boolean) : [];
      const mergedMarkets = Array.from(new Set([
        ...(existing?.markets || []).filter(m => !(salesDollars > 0 || marketTokens.length ? m === 'Not selling yet' : false)),
        ...marketTokens
      ]));
      const stageHistory = existing && Array.isArray(existing.stageHistory) ? [...existing.stageHistory] : [];
      const finalStage = newStage || (existing ? existing.stage : 'Beginning Grower');
      if (existing && newStage && existing.stage !== newStage) {
        stageHistory.push({ date: dateVal, from: existing.stage, stage: newStage, note: `${outcomePayload.checkpoint} outcome progression` });
      }
      const profilePatch = {
        code,
        intakeDate: existing?.intakeDate || dateVal,
        updatedDate: dateVal,
        site: existing?.site || 'Sentli',
        stage: finalStage,
        baselineStage: existing?.baselineStage || finalStage,
        stageHistory,
        baselineAcres: existing?.baselineAcres != null ? existing.baselineAcres : baseAcres,
        currentAcres: Math.round((baseAcres + acresAdded) * 100) / 100,
        programs: existing?.programs || [outcomePayload.funder === 'BFRDP' ? 'BFRDP' : 'Kellogg'],
        certifications: mergedCerts,
        markets: mergedMarkets,
        ...(nextFollowupDate ? { nextFollowupDate } : {})
      };
      if (db) {
        await db.collection('farmer_profiles').doc(code).set({
          ...profilePatch,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      }
      const idx = farmerProfiles.findIndex(p => p.code === code);
      if (idx >= 0) farmerProfiles[idx] = { ...farmerProfiles[idx], ...profilePatch };
      else farmerProfiles.push(profilePatch);
      setCachedData('farmer_profiles', farmerProfiles);
      renderFarmerCrm();
      updateCompiledReport();

      e.target.reset();
      document.getElementById('fo-date').value = todayIsoStr();
      document.getElementById('farmerOutcomeDrawer')?.classList.remove('active');
      showToast(`Outcome logged & rolled into ${code}'s profile!`, 'success');
    } catch (err) {
      console.error('Save outcome error:', err);
      showToast('Could not save outcome (' + (err.code || 'error') + ').', 'error');
    }
  });

  // Auto-calculate TA hours from start/end times
  function recalcTaHours() {
    const st = document.getElementById('ta-start')?.value;
    const en = document.getElementById('ta-end')?.value;
    if (!st || !en) return;
    const [sh, sm] = st.split(':').map(Number);
    const [eh, em] = en.split(':').map(Number);
    const diffMins = (eh * 60 + em) - (sh * 60 + sm);
    if (diffMins > 0) {
      const hrs = Math.max(0.25, Math.round((diffMins / 60) * 4) / 4);
      const hIn = document.getElementById('ta-hours');
      if (hIn) hIn.value = hrs;
    }
  }
  document.getElementById('ta-start')?.addEventListener('change', recalcTaHours);
  document.getElementById('ta-end')?.addEventListener('change', recalcTaHours);
  document.getElementById('btnTaToday')?.addEventListener('click', () => {
    const el = document.getElementById('ta-date');
    if (el) el.value = todayIsoStr();
  });

  // Save FORM-07 1-on-1 TA Session
  document.getElementById('taLogForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = normParticipantCode(document.getElementById('ta-code')?.value);
    if (!code) { showToast('Enter a Participant Code (e.g., P-0001).', 'warning'); return; }
    const hours = parseFloat(document.getElementById('ta-hours')?.value);
    if (isNaN(hours) || hours <= 0) { showToast('Enter valid TA hours (e.g., 1.5).', 'warning'); return; }
    const checkedTopics = getCheckedValues('ta-topics-group');
    const otherTopic = (document.getElementById('ta-topic-other')?.value || '').trim();
    if (otherTopic) checkedTopics.push(otherTopic);
    const topics = checkedTopics.length ? checkedTopics : ['General Technical Assistance'];

    const taPayload = {
      date: document.getElementById('ta-date')?.value || todayIsoStr(),
      code,
      site: document.getElementById('ta-site')?.value || 'Sentli',
      funder: document.getElementById('ta-funder')?.value || 'Kellogg',
      mode: document.getElementById('ta-mode')?.value || 'Farm visit',
      staff: (document.getElementById('ta-staff')?.value || '').trim(),
      startTime: document.getElementById('ta-start')?.value || '',
      endTime: document.getElementById('ta-end')?.value || '',
      hours,
      topics,
      topic: topics.join(', ').slice(0, 500),
      barriers: (document.getElementById('ta-barriers')?.value || '').trim(),
      notes: (document.getElementById('ta-notes')?.value || '').trim(),
      followupDate: document.getElementById('ta-followup')?.value || ''
    };

    try {
      let savedTaId = 'local-ta-' + Date.now();
      if (db) {
        const ref = await db.collection('ta_log').add({
          ...taPayload,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        savedTaId = ref.id;
      }
      if (!taLogs.some(t => t.id === savedTaId)) {
        taLogs.unshift({ id: savedTaId, ...taPayload });
        setCachedData('ta_log', taLogs);
      }
      renderTaPortal();
      renderFarmerCrm();
      updateCompiledReport();
      e.target.reset();
      document.getElementById('ta-date').value = todayIsoStr();
      showToast(`Logged ${hours} hr 1-on-1 TA session for ${code}!`, 'success');
    } catch (err) {
      console.error('Save TA log error:', err);
      taLogs.unshift({ id: 'local-ta-' + Date.now(), ...taPayload });
      setCachedData('ta_log', taLogs);
      renderTaPortal();
      renderFarmerCrm();
      updateCompiledReport();
      showToast(`Saved TA session locally (${err.code || 'offline'}).`, 'warning');
    }
  });

  // Delegated clicks for 360° dossier, Edit Profile, +TA, +Outcome, and Delete buttons
  document.addEventListener('click', async (e) => {
    const open360 = e.target.closest('.btn-open-farmer-360');
    if (open360) {
      e.preventDefault();
      document.getElementById('eventProfileModal')?.classList.remove('active');
      openFarmerDossier(open360.getAttribute('data-code'));
      return;
    }
    const startProf = e.target.closest('.btn-start-farmer-profile, .btn-edit-farmer');
    if (startProf) {
      e.preventDefault();
      const c = startProf.getAttribute('data-code');
      document.getElementById('farmerProfileModal')?.classList.remove('active');
      switchTab('farmers-view');
      populateFarmerFormForCode(c);
      document.getElementById('farmerOutcomeDrawer')?.classList.remove('active');
      const dr = document.getElementById('farmerIntakeDrawer');
      if (dr) { dr.classList.add('active'); dr.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      return;
    }
    const qTa = e.target.closest('.btn-quick-ta');
    if (qTa) {
      e.preventDefault();
      const c = normParticipantCode(qTa.getAttribute('data-code'));
      document.getElementById('farmerProfileModal')?.classList.remove('active');
      switchTab('ta-view');
      const inp = document.getElementById('ta-code');
      if (inp) { inp.value = c; inp.focus(); }
      return;
    }
    const qOut = e.target.closest('.btn-quick-outcome');
    if (qOut) {
      e.preventDefault();
      const c = normParticipantCode(qOut.getAttribute('data-code'));
      document.getElementById('farmerProfileModal')?.classList.remove('active');
      switchTab('farmers-view');
      document.getElementById('farmerIntakeDrawer')?.classList.remove('active');
      const dr = document.getElementById('farmerOutcomeDrawer');
      if (dr) { dr.classList.add('active'); dr.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      const inp = document.getElementById('fo-code');
      if (inp) inp.value = c;
      return;
    }
    const delProf = e.target.closest('.btn-del-farmer');
    if (delProf) {
      const code = normParticipantCode(delProf.getAttribute('data-code'));
      if (!code || !confirm(`Delete Farmer Profile for ${code}? (Workshop attendance and private registry code are preserved.)`)) return;
      try {
        if (db) await db.collection('farmer_profiles').doc(code).delete();
        farmerProfiles = farmerProfiles.filter(x => x.code !== code);
        setCachedData('farmer_profiles', farmerProfiles);
        renderFarmerCrm(); renderParticipants(); updateCompiledReport();
        showToast(`Deleted Farmer Profile for ${code}.`, 'success');
      } catch (err) { showToast('Could not delete profile (' + (err.code || 'error') + ').', 'error'); }
      return;
    }
    const delTa = e.target.closest('.btn-del-ta');
    if (delTa) {
      const id = delTa.getAttribute('data-id');
      if (!id || !confirm('Delete this 1-on-1 TA session?')) return;
      try {
        if (db && !id.startsWith('local-')) await db.collection('ta_log').doc(id).delete();
        taLogs = taLogs.filter(x => x.id !== id);
        setCachedData('ta_log', taLogs);
        renderTaPortal(); renderFarmerCrm(); updateCompiledReport();
        showToast('TA session deleted.', 'success');
      } catch (err) { showToast('Could not delete (' + (err.code || 'error') + ').', 'error'); }
      return;
    }
    const delOut = e.target.closest('.btn-del-outcome');
    if (delOut) {
      const id = delOut.getAttribute('data-id');
      if (!id || !confirm('Delete this outcome check-in?')) return;
      try {
        if (db && !id.startsWith('local-')) await db.collection('farmer_outcomes').doc(id).delete();
        farmerOutcomes = farmerOutcomes.filter(x => x.id !== id);
        setCachedData('farmer_outcomes', farmerOutcomes);
        renderFarmerCrm();
        showToast('Outcome check-in deleted.', 'success');
      } catch (err) { showToast('Could not delete (' + (err.code || 'error') + ').', 'error'); }
      return;
    }
    if (e.target.id === 'farmerProfileModal') e.target.classList.remove('active');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.getElementById('farmerProfileModal')?.classList.remove('active');
  });

  // Filter inputs
  ['fpSearch', 'fpFilterStage', 'fpFilterProgram', 'fpFilterSite'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', renderFarmerCrm);
    document.getElementById(id)?.addEventListener('change', renderFarmerCrm);
  });
  ['taSearch', 'taFilterFunder', 'taFilterSite'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', renderTaPortal);
    document.getElementById(id)?.addEventListener('change', renderTaPortal);
  });

  // CSV Exports for CRM & TA Portal
  document.getElementById('btnExportFarmersCsv')?.addEventListener('click', () => {
    const rollup = buildGrowerRollupMap();
    const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    let csv = 'Code,Baseline Stage,Current Stage,Year Started,Partner,Programs,Land Access,Baseline Acres,Current Acres,Crops,Certifications,Markets,Workshops Attended,TA Sessions,TA Hours,Outcome Check-Ins,Cumulative Sales ($),Grants/Loans Unlocked ($),12-Month Goals,6-Mo Follow-Up,12-Mo Follow-Up\n';
    Object.values(rollup).filter(g => g.profile).sort((a, b) => a.code.localeCompare(b.code)).forEach(g => {
      const fp = g.profile;
      csv += [
        q(g.code), q(fp.baselineStage || fp.stage), q(fp.stage), fp.yearStarted || '',
        q(fp.site), q((fp.programs || []).join('; ')), q(fp.landAccess),
        fp.baselineAcres ?? '', fp.currentAcres ?? fp.acres ?? '',
        q(fp.crops), q((fp.certifications || []).join('; ')), q((fp.markets || []).join('; ')),
        g.workshops.length, g.taSessions.length, Math.round(g.taHours * 100) / 100,
        g.outcomes.length, g.totalSales.toFixed(2), g.totalGrants.toFixed(2),
        q(fp.goals), q(fp.followup6MoDate), q(fp.followup12MoDate)
      ].join(',') + '\n';
    });
    downloadCsvFile(csv, `Longitudinal_Farmer_Profiles_CRM_${todayIsoStr()}.csv`);
  });

  document.getElementById('btnExportTaCsv')?.addEventListener('click', () => {
    const q = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    let csv = 'Date,Participant Code,Partner,Funder,Mode,Hours,Start Time,End Time,Advisor/Staff,Topics,Barriers Identified,Notes/Actions Agreed,Next Follow-Up\n';
    [...taLogs].sort((a, b) => (b.date || '').localeCompare(a.date || '')).forEach(t => {
      csv += [
        q(t.date), q(t.code), q(t.site), q(t.funder), q(t.mode), t.hours || 0,
        q(t.startTime), q(t.endTime), q(t.staff),
        q(Array.isArray(t.topics) ? t.topics.join('; ') : t.topic),
        q(t.barriers), q(t.notes), q(t.followupDate)
      ].join(',') + '\n';
    });
    downloadCsvFile(csv, `Technical_Assistance_Hours_Log_${todayIsoStr()}.csv`);
  });

  // Real-time Firestore listeners for farmer_profiles, ta_log, and farmer_outcomes
  renderFarmerCrm();
  renderTaPortal();
  refreshParticipantDatalist();

  if (db) {
    db.collection('farmer_profiles').onSnapshot((snap) => {
      const live = [];
      snap.forEach(doc => live.push({ code: doc.id, ...doc.data() }));
      farmerProfiles = live;
      setCachedData('farmer_profiles', live);
      refreshParticipantDatalist();
      renderFarmerCrm();
      renderParticipants();
      updateCompiledReport();
    }, (err) => console.warn('farmer_profiles listener warning:', err));

    db.collection('ta_log').onSnapshot((snap) => {
      const live = [];
      snap.forEach(doc => live.push({ id: doc.id, ...doc.data() }));
      taLogs = live;
      setCachedData('ta_log', live);
      renderTaPortal();
      renderFarmerCrm();
      updateCompiledReport();
    }, (err) => console.warn('ta_log listener warning:', err));

    db.collection('farmer_outcomes').onSnapshot((snap) => {
      const live = [];
      snap.forEach(doc => live.push({ id: doc.id, ...doc.data() }));
      farmerOutcomes = live;
      setCachedData('farmer_outcomes', live);
      renderFarmerCrm();
    }, (err) => console.warn('farmer_outcomes listener warning:', err));
  }

  // Honor initial URL hash (#farmers, #ta, #compiled, #report, etc.)
  const applyInitialHash = () => {
    const h = (window.location.hash || '').replace(/^#/, '');
    if (!h) return;
    const matchLink = Array.from(navLinks).find(l => (l.getAttribute('href') || '').replace(/^#/, '') === h);
    if (matchLink) switchTab(matchLink.getAttribute('data-target'), false);
  };
  applyInitialHash();
  window.addEventListener('hashchange', applyInitialHash);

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

  // =========================================================
  // PHASE 3 ENGINE: LIVE TEAM JAM SESSION, CONTRACT GAP
  // ASSESSMENT, PROBING PROMPTS & UNIVERSAL CHUNKED FILE DUMP
  // =========================================================
  let jamManifestItems = getCachedData('wkkf_jam_manifests');

  const DEFAULT_JAM_PROBES = [
    {
      code: 'P1',
      owner: 'Sentli / Joint',
      q: 'Undated 8-Name Sign-In Sheet: We have 1 handwritten sign-in sheet with 8 attendees (ZIPs 78542, 78596, 78577) missing an event title & date — which workshop/tour was that so we can add those 8 attendances?',
      why: 'Unlocks +1 event & +8 verified sign-ins immediately.'
    },
    {
      code: 'P2',
      owner: 'UTRGV / Hub Team',
      q: 'Hub of Prosperity March–Dec 2026 Events & Sign-Ins: Only 4 Hub events are currently logged (and several lack ZIP codes, survey counts, or full headcounts). Which Hub workshops, classes, tours, or Saturday farm stands have sheets, Excel trackers, or photos we can dump right now?',
      why: 'Closes the UTRGV vs. Sentli reporting gap and Needs Attention flags.'
    },
    {
      code: 'P3',
      owner: 'UTRGV (MALL)',
      q: 'MALL Mobile Lab Visits (0/4 Schools or Centers · 0/80 Individuals): Has the MALL trailer visited any schools, community centers, or festivals since March 1, 2026 that count here — and which 4 Hidalgo/Cameron County host sites are locked in for Spring 2027?',
      why: 'Required UTRGV deliverable (4 sites + 80 individuals learning where/how to buy local produce).'
    },
    {
      code: 'P4',
      owner: 'UTRGV (Hub Incubator)',
      q: '5 Hub Incubator Farmers (0/5 Profiled): Who are the 5 small-scale growers currently accessing land, water, or tools at the Hub of Prosperity? (Drop a list or type their names below — we will store names strictly in the private registry and create their P-code FORM-08 profiles!)',
      why: 'Directly satisfies the 5 Incubator Farmers contractual milestone.'
    },
    {
      code: 'P5',
      owner: 'Sentli Center',
      q: 'Sentli Market, SNAP/DUFB, CSA & Wholesale TA Numbers: Can we dump or type current totals for (a) families using SNAP/Double Up (goal: 30) & dollars redeemed, (b) CSA cities (goal: 5) & local supplying producers (goal: 8+), (c) weekly farmers markets held (goal: 40+/yr serving 500+ families), and (d) 1-on-1 wholesale TA farmers (goal: 10)?',
      why: 'Turns 5 currently zeroed KPI cards green on the Compiled Report.'
    },
    {
      code: 'P6',
      owner: 'Joint / UTRGV',
      q: '5 Community Centers TA + 1 Pilot Market + rgvagroecology.com (50+ visits) + Hub SNAP Exploration + 20 UTRGV Certificates: (1) Which 5 community centers are receiving market/nutrition TA & which 1 is piloting a market? (2) Are nutrition/agroecology guides posted on rgvagroecology.com with traffic tracking? (3) What is our timeline with UTRGV PEWD for issuing the 20+ certificates (10+ hrs) and hosting the 2 remaining Food Festivals + April Regional Training?',
      why: 'Covers the remaining narrative & systems deliverables before Summer 2027.'
    }
  ];

  function formatBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function renderJamContractGaps() {
    const grid = document.getElementById('jamContractGapGrid');
    if (!grid) return;

    const { ev, mk, ml, cs, fm, taRoll, verified, cohort } = computeGoals(GRANT_START, new Date());
    const markets = ev.filter(r => /market/i.test(r.type || ''));
    const fests = ev.filter(r => /festival/i.test(r.type || ''));
    const festPpl = fests.reduce((n, r) => n + getRecordAttendeeCount(r), 0);
    const snapFam = mk.reduce((n, x) => n + surveyQty(x), 0);
    const snapDol = mk.reduce((n, x) => n + (parseFloat(x.amount) || 0), 0);
    const mallPpl = ml.reduce((n, x) => n + surveyQty(x), 0);
    const mallSites = new Set(ml.map(x => (x.location || '').trim().toLowerCase()).filter(Boolean)).size;
    const csaCities = new Set(cs.map(x => (x.city || '').trim().toLowerCase()).filter(Boolean)).size;
    const csaProds = farmerProfiles.filter(p => Array.isArray(p.programs) && p.programs.includes('Sentli CSA Supplier')).length;
    const incCount = computeIncubatorFarmersCount();
    const hubEvents = ev.filter(r => getSite(r) === 'UTRGV');
    const sentliEvents = ev.filter(r => getSite(r) === 'Sentli');
    const missingZipCount = ev.filter(r => {
      const zc = r.zipCounts && typeof r.zipCounts === 'object' ? r.zipCounts : {};
      return getRecordAttendeeCount(r) > 0 && Object.values(zc).reduce((n, v) => n + (Number(v) || 0), 0) === 0;
    }).length;

    const items = [
      {
        cls: mallPpl >= 80 && mallSites >= 4 ? 'gap-good' : (mallPpl > 0 ? 'gap-partial' : 'gap-urgent'),
        owner: 'UTRGV · MALL',
        title: 'MALL Mobile Lab Outreach',
        stat: `${mallSites} / 4 Sites · ${mallPpl} / 80 People`,
        action: mallPpl === 0 ? 'URGENT DUMP: Upload any completed school/center visits & schedule 4 sites.' : 'Keep logging site sign-ins & handouts.'
      },
      {
        cls: incCount >= 5 ? 'gap-good' : (incCount > 0 ? 'gap-partial' : 'gap-urgent'),
        owner: 'UTRGV · Hub',
        title: 'Hub Incubator Farmers',
        stat: `${incCount} / 5 Small-Scale Farmers`,
        action: incCount < 5 ? 'NEEDED TODAY: Name the 5 Hub plot growers so we mint P-codes & FORM-08 profiles.' : '5+ incubator growers profiled!'
      },
      {
        cls: snapFam >= 30 ? 'gap-good' : (snapFam > 0 ? 'gap-partial' : 'gap-urgent'),
        owner: 'Sentli · Market',
        title: 'SNAP & Double Up Families',
        stat: `${snapFam} / 30 Families (${money(snapDol)})`,
        action: snapFam === 0 ? 'URGENT DUMP: Drop Sentli SNAP/DUFB market tally or monthly summary.' : 'On track — keep logging monthly totals.'
      },
      {
        cls: csaCities >= 5 && csaProds >= 8 ? 'gap-good' : (csaCities > 0 ? 'gap-partial' : 'gap-urgent'),
        owner: 'Sentli · CSA',
        title: 'CSA 5 Cities & 8+ Producers',
        stat: `${csaCities} / 5 Cities · ${csaProds} / 8 Producers`,
        action: csaCities === 0 ? 'URGENT DUMP: Drop Farm2Go CSA delivery cities, household counts & 8 supplier codes.' : 'Add remaining cities / supplying producers.'
      },
      {
        cls: taRoll.uniqueFarmers >= 10 ? 'gap-good' : (taRoll.uniqueFarmers > 0 ? 'gap-partial' : 'gap-urgent'),
        owner: 'Sentli / Joint',
        title: '1-on-1 Wholesale Farmer TA',
        stat: `${taRoll.uniqueFarmers} / 10 Farmers (${taRoll.hours} hrs)`,
        action: taRoll.uniqueFarmers < 10 ? 'NEEDED: Drop 1-on-1 farmer advising logs or enter in the new TA Hours Portal.' : '10-farmer wholesale TA goal met!'
      },
      {
        cls: markets.length >= 40 ? 'gap-good' : (markets.length > 2 ? 'gap-partial' : 'gap-urgent'),
        owner: 'Joint · Markets',
        title: '40+ Markets/Yr & 500+ Families',
        stat: `${markets.length} / 60 Markets Logged`,
        action: 'Drop weekly/monthly Sentli & Hub Saturday market dates and customer counts.'
      },
      {
        cls: verified >= 20 ? 'gap-good' : 'gap-partial',
        owner: 'Joint / UTRGV PEWD',
        title: '20+ Certified Graduates (10+ Hrs)',
        stat: `${verified} Verified (5+ sheets) · ${cohort} Survey 3+`,
        action: '12 people at 2+ sheets so far. Dump remaining Hub/Sentli sign-ins & align UTRGV certificate rules.'
      },
      {
        cls: fests.length >= 3 && festPpl >= 100 ? 'gap-good' : 'gap-partial',
        owner: 'Joint · Festivals',
        title: '3 Food Festivals (100+ People)',
        stat: `${fests.length} / 3 Festivals · ${festPpl} / 100 People`,
        action: 'Oct 24 Fall Festival logged (33 ppl). Schedule Festivals #2 & #3 for Spring 2027 (67+ ppl).'
      },
      {
        cls: missingZipCount === 0 && hubEvents.length >= 6 ? 'gap-good' : 'gap-partial',
        owner: 'UTRGV vs. Sentli Split',
        title: 'Logged Events & Data Quality',
        stat: `${ev.length} Events (${sentliEvents.length} Sentli · ${hubEvents.length} Hub)`,
        action: `${missingZipCount} events still missing ZIP codes. Drop Hub Fall workshop sign-in sheets & photos!`
      },
      {
        cls: 'gap-urgent',
        owner: 'Joint · Systems',
        title: '5 Community Centers, Web & Regional Training',
        stat: '5 Centers · 1 Pilot · 50 Web Visits · 1 Summit',
        action: 'Confirm the 5 community centers, rgvagroecology.com analytics, Hub SNAP memo, & Apr 2027 Food Summit session.'
      }
    ];

    grid.innerHTML = items.map(it => `
      <div class="jam-gap-item ${it.cls}">
        <div style="font-size:0.7rem; font-weight:700; text-transform:uppercase; letter-spacing:0.04em; color:#64748B;">${escHtml(it.owner)}</div>
        <div style="font-weight:700; font-size:0.92rem; color:#0F172A; margin:0.12rem 0;">${escHtml(it.title)}</div>
        <div style="font-weight:800; font-size:1.02rem; color:var(--primary-color); margin-bottom:0.25rem;">${escHtml(it.stat)}</div>
        <div style="font-size:0.76rem; color:#475569; line-height:1.45;">${escHtml(it.action)}</div>
      </div>
    `).join('');
  }

  function renderJamInboxAndProbes() {
    const tbody = document.querySelector('#jamInboxTable tbody');
    const probesEl = document.getElementById('jamProbesList');
    const countBadge = document.getElementById('jamUploadCountBadge');
    const bannerPill = document.getElementById('jamBannerQueuePill');

    const uploadsAndNotes = jamManifestItems
      .filter(x => x && (x.kind === 'jam_upload' || x.kind === 'jam_note'))
      .sort((a, b) => (b.uploadedAtIso || '').localeCompare(a.uploadedAtIso || ''));

    const dynamicPrompts = jamManifestItems
      .filter(x => x && x.kind === 'jam_prompt' && x.active !== false)
      .sort((a, b) => (b.uploadedAtIso || '').localeCompare(a.uploadedAtIso || ''));

    const fileCount = uploadsAndNotes.filter(x => x.kind === 'jam_upload').length;
    const noteCount = uploadsAndNotes.filter(x => x.kind === 'jam_note').length;
    if (countBadge) countBadge.textContent = `${fileCount} File${fileCount !== 1 ? 's' : ''} · ${noteCount} Note${noteCount !== 1 ? 's' : ''}`;
    if (bannerPill) bannerPill.textContent = `${fileCount} file${fileCount !== 1 ? 's' : ''} in dump`;

    if (tbody) {
      if (uploadsAndNotes.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-secondary); padding:1.25rem;">Inbox ready — drop your first Excel file, photo folder, PDF/Word doc, or scanned sign-in sheet above!</td></tr>`;
      } else {
        tbody.innerHTML = uploadsAndNotes.map(item => {
          const dt = item.uploadedAtIso ? new Date(item.uploadedAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now';
          const st = item.status || 'queued';
          const stBadge = st === 'processed'
            ? `<span class="tag" style="background:#DCFCE7; color:#166534; font-weight:700;">✅ Populated</span>`
            : st === 'processing'
            ? `<span class="tag" style="background:#DBEAFE; color:#1E40AF; font-weight:700;">⚙️ Processing...</span>`
            : st === 'needs_clarification'
            ? `<span class="tag" style="background:#FEF3C7; color:#92400E; font-weight:700;">❓ Question Below</span>`
            : `<span class="tag" style="background:#FEF9C3; color:#854D0E; font-weight:700;">⏳ Queued (~60s)</span>`;

          const isNote = item.kind === 'jam_note';
          const titleHtml = isNote
            ? `<strong>💬 Meeting Note</strong>`
            : `<strong>📄 ${escHtml(item.relativePath || item.fileName || 'File')}</strong>${item.sheetPreview ? `<div style="font-size:0.72rem; color:#065F46;">📊 ${escHtml(item.sheetPreview)}</div>` : ''}`;
          const typeSize = isNote
            ? `<span class="tag" style="font-size:0.7rem;">Team Answer</span>`
            : `${escHtml(item.category || 'File')}<div style="font-size:0.72rem; color:var(--text-secondary);">${formatBytes(item.originalSize || item.storedSize)}</div>`;
          const noteCol = isNote ? escHtml(item.teamNote || '') : escHtml(item.teamNote || '—');
          const summaryCol = item.agentSummary
            ? `<div style="color:#14532D; font-weight:600;">${escHtml(item.agentSummary)}</div>${item.agentFollowup ? `<div style="color:#1D4ED8; font-size:0.76rem; margin-top:2px;">👉 ${escHtml(item.agentFollowup)}</div>` : ''}`
            : `<span style="color:#64748B;">Waiting for next 1-minute watcher cycle...</span>`;

          return `<tr>
            <td style="white-space:nowrap;">${escHtml(dt)}</td>
            <td><strong>${escHtml(item.uploadedBy || 'Team')}</strong></td>
            <td style="max-width:230px; white-space:normal;">${titleHtml}</td>
            <td>${typeSize}</td>
            <td style="max-width:220px; white-space:normal;">${noteCol}</td>
            <td style="white-space:nowrap;">${stBadge}</td>
            <td style="max-width:280px; white-space:normal;">${summaryCol}</td>
          </tr>`;
        }).join('');
      }
    }

    if (probesEl) {
      const liveHtml = dynamicPrompts.map(p => `
        <div class="jam-probe-item agent-live">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.2rem;">
            <span class="tag" style="background:#1D4ED8; color:#fff; font-size:0.7rem; font-weight:700;">🤖 LIVE AGENT FOLLOW-UP · ${escHtml(p.owner || 'Team')}</span>
            <span style="font-size:0.72rem; color:#475569;">${p.uploadedAtIso ? new Date(p.uploadedAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
          </div>
          <div style="font-weight:700; color:#0F172A;">${escHtml(p.question || p.teamNote || '')}</div>
          ${p.why ? `<div style="font-size:0.77rem; color:#1E40AF; margin-top:0.15rem;">${escHtml(p.why)}</div>` : ''}
        </div>
      `).join('');

      const baseHtml = DEFAULT_JAM_PROBES.map(p => `
        <div class="jam-probe-item">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.18rem;">
            <span style="font-size:0.72rem; font-weight:800; color:#1E40AF; text-transform:uppercase;">${escHtml(p.code)} · ${escHtml(p.owner)}</span>
            <span style="font-size:0.72rem; color:#64748B;">${escHtml(p.why)}</span>
          </div>
          <div style="font-weight:600; color:#0F172A; line-height:1.5;">${escHtml(p.q)}</div>
        </div>
      `).join('');

      probesEl.innerHTML = liveHtml + baseHtml;
      const badge = document.getElementById('jamPromptCountBadge');
      if (badge) badge.textContent = `${dynamicPrompts.length + DEFAULT_JAM_PROBES.length} Active Probes`;
    }
  }

  // High-res scan/photo optimizer (keeps handwriting sharp at 2000px while fitting in 1 fast chunk)
  function optimizeFileForJamDump(file) {
    return new Promise((resolve) => {
      const isStandardImg = file && /^image\/(jpeg|png|webp)$/i.test(file.type || '');
      if (!isStandardImg || file.size <= 850 * 1024) {
        return resolve(file);
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 2000;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => {
            if (blob && blob.size < file.size) {
              resolve(new File([blob], file.name.replace(/\.[^/.]+$/, '') + '.jpg', { type: 'image/jpeg' }));
            } else {
              resolve(file);
            }
          }, 'image/jpeg', 0.85);
        };
        img.onerror = () => resolve(file);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const comma = res.indexOf(',');
        resolve(comma >= 0 ? res.slice(comma + 1) : res);
      };
      reader.onerror = () => reject(reader.error || new Error('File read error'));
      reader.readAsDataURL(blob);
    });
  }

  async function inspectSpreadsheetPreview(file) {
    try {
      if (typeof XLSX === 'undefined') return '';
      if (!/\.(xlsx|xls|csv)$/i.test(file.name || '')) return '';
      if (file.size > 12 * 1024 * 1024) return '';
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { cellDates: true });
      const summaries = wb.SheetNames.slice(0, 4).map(sn => {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1 });
        const nonEmpty = rows.filter(r => Array.isArray(r) && r.some(c => c !== null && c !== undefined && String(c).trim() !== '')).length;
        return `${sn} (${nonEmpty} rows)`;
      });
      return `${wb.SheetNames.length} sheet${wb.SheetNames.length !== 1 ? 's' : ''}: ${summaries.join(', ')}`;
    } catch (e) {
      return '';
    }
  }

  // Recursive folder drag-and-drop traversal
  async function extractFilesFromDataTransfer(dataTransfer) {
    const out = [];
    const items = dataTransfer.items ? Array.from(dataTransfer.items) : [];
    const entries = items.map(it => (typeof it.webkitGetAsEntry === 'function' ? it.webkitGetAsEntry() : null)).filter(Boolean);
    if (!entries.length) {
      return Array.from(dataTransfer.files || []).map(f => ({ file: f, relPath: f.webkitRelativePath || f.name }));
    }
    async function walkEntry(entry, prefix) {
      if (entry.isFile) {
        await new Promise((res) => {
          entry.file((f) => {
            out.push({ file: f, relPath: prefix ? `${prefix}/${f.name}` : f.name });
            res();
          }, () => res());
        });
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        const readAll = async () => {
          const batch = await new Promise((res) => reader.readEntries(res, () => res([])));
          if (!batch.length) return;
          for (const child of batch) {
            await walkEntry(child, prefix ? `${prefix}/${entry.name}` : entry.name);
          }
          await readAll();
        };
        await readAll();
      }
    }
    for (const en of entries) {
      await walkEntry(en, '');
    }
    return out;
  }

  async function uploadFilesToJamInbox(fileEntries) {
    const valid = (fileEntries || []).filter(({ file }) => {
      if (!file || !file.name) return false;
      if (file.name === '.DS_Store' || file.name.startsWith('~$') || file.name.startsWith('._')) return false;
      return file.size > 0;
    });
    if (!valid.length) {
      showToast('No non-empty files selected.', 'warning');
      return;
    }
    if (!db) {
      showToast('Cloud connection offline — refresh page and try again.', 'error');
      return;
    }

    const wrap = document.getElementById('jamUploadProgressWrap');
    const bar = document.getElementById('jamUploadProgressBar');
    const txt = document.getElementById('jamUploadProgressText');
    const uploadedBy = document.getElementById('jam-uploader')?.value || 'UTRGV / Hub Team';
    const category = document.getElementById('jam-category')?.value || 'Auto-Detect / Mixed Dump';
    const teamNote = (document.getElementById('jam-note')?.value || '').trim();

    if (wrap) wrap.style.display = 'block';
    let successCount = 0;
    const CHUNK_CHARS = 650000; // ~487 KB binary, safely under Firestore 1 MiB doc ceiling

    for (let i = 0; i < valid.length; i++) {
      const { file, relPath } = valid[i];
      if (file.size > 120 * 1024 * 1024) {
        showToast(`Skipped ${file.name} (>120 MB single-file limit).`, 'warning');
        continue;
      }
      try {
        if (txt) txt.textContent = `Preparing (${i + 1}/${valid.length}): ${relPath}...`;
        const sheetPreview = await inspectSpreadsheetPreview(file);
        const prepared = await optimizeFileForJamDump(file);
        const b64 = await blobToBase64(prepared);
        const totalChunks = Math.max(1, Math.ceil(b64.length / CHUNK_CHARS));
        const uploadId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        for (let c = 0; c < totalChunks; c += 3) {
          const batchPromises = [];
          for (let k = c; k < Math.min(totalChunks, c + 3); k++) {
            const slice = b64.slice(k * CHUNK_CHARS, (k + 1) * CHUNK_CHARS);
            const chunkDocId = `chunk_${uploadId}_${String(k).padStart(4, '0')}`;
            batchPromises.push(
              db.collection('form_catalog').doc(chunkDocId).set({
                kind: 'jam_chunk',
                uploadId,
                index: k,
                totalChunks,
                data: slice
              })
            );
          }
          await Promise.all(batchPromises);
          const fileFrac = Math.min(1, (c + 3) / totalChunks);
          const overallPct = Math.round(((i + fileFrac) / valid.length) * 100);
          if (bar) bar.style.width = `${overallPct}%`;
          if (txt) txt.textContent = `Uploading (${i + 1}/${valid.length}): ${relPath} (${Math.round(fileFrac * 100)}%)...`;
        }

        const manifestPayload = {
          isManifest: true,
          kind: 'jam_upload',
          uploadId,
          fileName: file.name,
          relativePath: relPath || file.name,
          mimeType: prepared.type || file.type || 'application/octet-stream',
          originalSize: file.size,
          storedSize: prepared.size,
          totalChunks,
          uploadedBy,
          category,
          teamNote,
          sheetPreview,
          status: 'queued',
          agentSummary: '',
          agentFollowup: '',
          uploadedAtIso: new Date().toISOString(),
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        await db.collection('form_catalog').doc(`jam_${uploadId}`).set(manifestPayload);
        if (!jamManifestItems.some(x => x.uploadId === uploadId)) {
          jamManifestItems.unshift(manifestPayload);
          renderJamInboxAndProbes();
        }
        successCount++;
      } catch (err) {
        console.error('Jam file dump upload error:', file.name, err);
        showToast(`Failed uploading ${file.name}: ${err.code || err.message || 'error'}`, 'error');
      }
    }

    if (bar) bar.style.width = '100%';
    if (txt) txt.textContent = `✓ Uploaded ${successCount} of ${valid.length} file(s) — live agent watcher will process within ~60 seconds!`;
    if (successCount > 0) {
      showToast(`Dropped ${successCount} file(s) into Live Jam Inbox!`, 'success');
    }
    setTimeout(() => { if (wrap) wrap.style.display = 'none'; if (bar) bar.style.width = '0%'; }, 4500);
  }

  document.getElementById('btnJumpToJam')?.addEventListener('click', () => switchTab('jam-view'));
  const jamDropzone = document.getElementById('jamDropzone');
  const jamFileInput = document.getElementById('jamFileInput');
  const jamFolderInput = document.getElementById('jamFolderInput');

  document.getElementById('btnJamPickFiles')?.addEventListener('click', (e) => {
    e.stopPropagation();
    jamFileInput?.click();
  });
  document.getElementById('btnJamPickFolder')?.addEventListener('click', (e) => {
    e.stopPropagation();
    jamFolderInput?.click();
  });
  jamDropzone?.addEventListener('click', (e) => {
    if (e.target.closest('button') || e.target.closest('input')) return;
    jamFileInput?.click();
  });
  jamFileInput?.addEventListener('change', async (e) => {
    const list = Array.from(e.target.files || []).map(f => ({ file: f, relPath: f.name }));
    await uploadFilesToJamInbox(list);
    jamFileInput.value = '';
  });
  jamFolderInput?.addEventListener('change', async (e) => {
    const list = Array.from(e.target.files || []).map(f => ({ file: f, relPath: f.webkitRelativePath || f.name }));
    await uploadFilesToJamInbox(list);
    jamFolderInput.value = '';
  });
  jamDropzone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    jamDropzone.classList.add('dragover');
  });
  jamDropzone?.addEventListener('dragleave', () => jamDropzone.classList.remove('dragover'));
  jamDropzone?.addEventListener('drop', async (e) => {
    e.preventDefault();
    jamDropzone.classList.remove('dragover');
    const extracted = await extractFilesFromDataTransfer(e.dataTransfer);
    await uploadFilesToJamInbox(extracted);
  });

  document.getElementById('jamTeamNoteForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const author = (document.getElementById('jam-note-author')?.value || '').trim() || 'Meeting Team';
    const body = (document.getElementById('jam-note-body')?.value || '').trim();
    if (!body) return;
    if (!db) { showToast('Offline — cannot send note right now.', 'error'); return; }
    const noteId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const payload = {
      isManifest: true,
      kind: 'jam_note',
      uploadId: noteId,
      uploadedBy: author,
      teamNote: body,
      status: 'queued',
      agentSummary: '',
      agentFollowup: '',
      uploadedAtIso: new Date().toISOString(),
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    try {
      await db.collection('form_catalog').doc(`note_${noteId}`).set(payload);
      document.getElementById('jam-note-body').value = '';
      showToast('Sent meeting note to Live Agent watcher!', 'success');
    } catch (err) {
      showToast('Could not send note (' + (err.code || 'error') + ').', 'error');
    }
  });

  renderJamContractGaps();
  renderJamInboxAndProbes();

  if (db) {
    db.collection('form_catalog').where('isManifest', '==', true).onSnapshot((snap) => {
      const live = [];
      snap.forEach(doc => live.push({ docId: doc.id, ...doc.data() }));
      jamManifestItems = live;
      setCachedData('wkkf_jam_manifests', live);
      renderJamInboxAndProbes();
    }, (err) => console.warn('Jam inbox listener warning:', err));
  }

});

