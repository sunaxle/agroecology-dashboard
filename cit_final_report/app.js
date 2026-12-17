(window.whenStaffReady || (f => document.addEventListener('DOMContentLoaded', f)))(() => {
  'use strict';

  const firebaseConfig = {
    apiKey: "AIzaSyBnTnx7-DIPo2fv-q169akzKgJxVS2Jk4Q",
    authDomain: "kellogg-dashboard.firebaseapp.com",
    projectId: "kellogg-dashboard",
    storageBucket: "kellogg-dashboard.firebasestorage.app",
    messagingSenderId: "527209517018",
    appId: "1:527209517018:web:15e9cb82173bd5e83e7ae3"
  };

  const COLLECTION = 'master_command_assets';
  const PROJECT_TAG = 'cit_final_report';
  const TRACKER_DOC_ID = 'cit_final_report_tracker_v1';
  const CHUNK_CHARS = 650000; // ~487 KB binary per Firestore doc (safely under 1 MiB)

  let db = null;
  let dumpItems = [];
  let trackerState = { checked: {}, custom: [] };

  const DEFAULT_DOCS = [
    { id: 'doc_template', title: 'Official NRCS Final Technical Report Word Template (.docx)', meta: 'Needed for Sections 1–3 boilerplate & official layout (ask Dr. Racelis / NRCS technical contact).' },
    { id: 'doc_noa_budget', title: 'Final Financial Spend Report (Budget Reconciled: $1,899,545 Fed + $914,038 Match)', meta: 'Original budget reconciled from 03/16/2021 Revised Budget Narrative; still need final actual-spend & cumulative EQIP totals from Dahlia/Mari Perez.' },
    { id: 'doc_txst_pdfs', title: 'Bonny Amin (2025) Thesis PDF — [✅ Dr. Liu Exit Interviews, Anup Sharma PDF & Prapti/Pandey Confirmations Received!]', meta: 'Dr. Liu 2025 4-farm exit interviews & Anup Sharma (2024, 51 pp.) folded into Live Draft v6; just need Bonny Amin 2025 PDF downloaded from her email.' },
    { id: 'doc_qulina_final', title: 'Qulina Rai Final 2025–2026 Synthesis Outputs', meta: '4-year Bayesian Organic Matter figures, SEM/NMDS outputs, and final Ward Labs tables.' },
    { id: 'doc_agu_esa', title: 'ESA 2025 (Anai Cruz) & ASA 2024 (Olivia Starkweather) Slides/Abstracts — [✅ AGU 2024 & 2025 Received from Brad!]', meta: 'Dr. Christoffersen AGU 2024/2025 abstracts, 4-yr summary & AGU Eos DOI received and folded into Live Draft v3; still need ESA 2025 & ASA 2024 from Dr. Soti.' },
    { id: 'doc_feldman_ms', title: 'Mackenzie Feldman et al. — [✅ Accepted / In Press Dec 2026, Ag & Human Values!]', meta: 'Confirmed accepted Dec 16, 2026 (not yet published; waiting on Dr. Anna Erwin for DOI/exact proof status). Second water-focused manuscript planned for 2027.' },
    { id: 'doc_equip_disp', title: 'Equipment Disposition Sign-Off ($222k Identified: 2 Grain Drills $95k + METER Observatory/HYPROP $127k)', meta: 'Exact items pulled from Revised Budget Narrative; confirm closeout disposition status with UTRGV OSP.' }
  ];

  const DEFAULT_LANG = [
    { id: 'lang_sec7_counts', title: 'Exact Section 7 Outputs Counts (ATTRA Downloads, Field Days, NCAT Videos, Radio/Blogs)', meta: 'Original proposal promised tracked ATTRA fact-sheet downloads + NCAT media/video views + April 2023 & 2024 Field Day headcounts.' },
    { id: 'lang_farm_names', title: 'Farm Naming vs. Anonymization Decision', meta: 'Confirm whether Hunter Wilde, Travis Johnson, Craig Teplicek, Frank Machac, Joseph Kim, Fausto Salinas, Darren Kotzur are named or anonymized ("Farms 1–4").' },
    { id: 'lang_usda_boiler', title: 'Mandatory USDA Funding Acknowledgment & Non-Discrimination Boilerplate', meta: 'Exact verbatim statement from the official NRCS template/NOA.' },
    { id: 'lang_equip_exempt', title: 'Farmer-Incentive Equipment Exemption Language', meta: 'Confirm wording noting equipment paid via farmer incentive payments is exempt from disposition.' },
    { id: 'lang_nrcs_amp', title: 'Media & Highlight Picks for NRCS Amplification (nrcscig@usda.gov)', meta: 'Confirm sending The Guardian, Texas Tribune, The Heat Will Kill You First, & Year 3 Summary Sheet.' },
    { id: 'lang_nrcs_policy', title: 'NRCS Practice Standard & Grazing Termination Recommendation Language', meta: 'Exact recommendation wording asking NRCS to clarify cattle grazing termination & semi-arid RGV windows.' },
    { id: 'lang_copyright', title: 'Copyright & Published-Work Sign-Off (Fajemisin DOIs / Pandey Firewall)', meta: 'Confirm summarizing published findings + linking DOIs (no reprinted figures) & keeping Pandey 2025 separated.' }
  ];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatBytes(bytes) {
    if (!bytes) return '—';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0, n = bytes;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function showToast(msg, type = 'success') {
    const wrap = document.getElementById('toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function setSync(ok, text) {
    const pill = document.getElementById('syncPill');
    const txt = document.getElementById('syncText');
    if (pill) pill.className = ok ? 'sync-pill' : 'sync-pill error';
    if (txt) txt.textContent = text;
  }

  // Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById(btn.dataset.tab);
      if (target) target.classList.add('active');
    });
  });

  // Init Firebase
  if (typeof firebase !== 'undefined' && firebase.firestore) {
    try {
      if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
      db = firebase.firestore();
      setSync(true, 'Live Cloud Sync Active');
    } catch (e) {
      console.error('Firebase init error:', e);
      setSync(false, 'Offline (Local Only)');
    }
  } else {
    setSync(false, 'Firebase Unavailable');
  }

  // Render Trackers
  function getAllItems() {
    const customDocs = (trackerState.custom || []).filter(c => c.group === 'docs');
    const customLang = (trackerState.custom || []).filter(c => c.group === 'lang');
    return {
      docs: [...DEFAULT_DOCS, ...customDocs],
      lang: [...DEFAULT_LANG, ...customLang]
    };
  }

  function renderTrackers() {
    const { docs, lang } = getAllItems();
    const docsEl = document.getElementById('missingDocsList');
    const langEl = document.getElementById('missingLangList');

    const renderList = (items) => items.map(item => {
      const isDone = !!trackerState.checked[item.id];
      return `
        <div class="checklist-item ${isDone ? 'done' : ''}">
          <input type="checkbox" data-chk-id="${esc(item.id)}" ${isDone ? 'checked' : ''} />
          <div style="flex:1;">
            <div class="chk-title">${esc(item.title)}</div>
            ${item.meta ? `<div class="chk-meta">${esc(item.meta)}</div>` : ''}
          </div>
          ${item.isCustom ? `<button type="button" class="btn btn-danger btn-sm" data-del-custom="${esc(item.id)}" title="Remove">✕</button>` : ''}
        </div>
      `;
    }).join('');

    if (docsEl) docsEl.innerHTML = renderList(docs);
    if (langEl) langEl.innerHTML = renderList(lang);

    const all = [...docs, ...lang];
    const doneCount = all.filter(x => trackerState.checked[x.id]).length;
    const leftDocs = docs.filter(x => !trackerState.checked[x.id]).length;
    const leftLang = lang.filter(x => !trackerState.checked[x.id]).length;
    const totalLeft = leftDocs + leftLang;
    const pct = all.length ? Math.round((doneCount / all.length) * 100) : 0;

    const lbl = document.getElementById('overallProgressLabel');
    const fill = document.getElementById('overallProgressFill');
    const tb = document.getElementById('tabTrackerBadge');
    const dbadge = document.getElementById('docsLeftBadge');
    const lbadge = document.getElementById('langLeftBadge');

    if (lbl) lbl.textContent = `Hunt Checklist: ${doneCount} / ${all.length} Resolved (${pct}%)`;
    if (fill) fill.style.width = `${pct}%`;
    if (tb) tb.textContent = totalLeft === 0 ? 'All Done!' : `${totalLeft} left`;
    if (dbadge) dbadge.textContent = `${leftDocs} left`;
    if (lbadge) lbadge.textContent = `${leftLang} left`;

    // Bind checkboxes
    document.querySelectorAll('input[data-chk-id]').forEach(chk => {
      chk.addEventListener('change', async (e) => {
        const id = e.target.dataset.chkId;
        trackerState.checked[id] = e.target.checked;
        await saveTrackerState();
        renderTrackers();
      });
    });

    document.querySelectorAll('button[data-del-custom]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delCustom;
        trackerState.custom = (trackerState.custom || []).filter(c => c.id !== id);
        delete trackerState.checked[id];
        await saveTrackerState();
        renderTrackers();
      });
    });
  }

  async function saveTrackerState() {
    try {
      localStorage.setItem('cit_tracker_state_v1', JSON.stringify(trackerState));
    } catch (_) {}
    if (!db) return;
    try {
      await db.collection(COLLECTION).doc(TRACKER_DOC_ID).set({
        project: PROJECT_TAG,
        kind: 'cit_tracker',
        checked: trackerState.checked || {},
        custom: trackerState.custom || [],
        updatedAtIso: new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      console.warn('Tracker save error:', err);
      showToast('Could not sync checklist to cloud (check login).', 'warn');
    }
  }

  // Add custom tracker item
  document.getElementById('btnAddTrackItem')?.addEventListener('click', async () => {
    const group = document.getElementById('customTrackGroup')?.value || 'docs';
    const input = document.getElementById('customTrackText');
    const text = (input?.value || '').trim();
    if (!text) return;
    const id = `custom_${Date.now()}`;
    trackerState.custom = trackerState.custom || [];
    trackerState.custom.push({ id, group, title: text, meta: 'Added manually in War Room', isCustom: true });
    input.value = '';
    await saveTrackerState();
    renderTrackers();
    showToast('Added to Hunt List!');
  });

  // Render Dump Queue
  function renderDumpTable() {
    const tbody = document.getElementById('dumpTableBody');
    const items = dumpItems
      .filter(x => x && (x.kind === 'cit_upload' || x.kind === 'cit_note'))
      .sort((a, b) => (b.uploadedAtIso || '').localeCompare(a.uploadedAtIso || ''));

    const files = items.filter(x => x.kind === 'cit_upload');
    const notes = items.filter(x => x.kind === 'cit_note');

    const countPill = document.getElementById('dumpCountPill');
    const tabBadge = document.getElementById('tabDumpBadge');
    const qTag = document.getElementById('queueSummaryTag');
    if (countPill) countPill.textContent = `${files.length} File${files.length !== 1 ? 's' : ''} · ${notes.length} Note${notes.length !== 1 ? 's' : ''}`;
    if (tabBadge) tabBadge.textContent = String(items.length);
    if (qTag) qTag.textContent = `${items.length} Item${items.length !== 1 ? 's' : ''} in Bin`;

    if (!tbody) return;
    if (items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--muted); padding:1.5rem;">Dump bin is clean and ready — drag files from your school folder or drop a quick note above!</td></tr>`;
      return;
    }

    tbody.innerHTML = items.map(item => {
      const dt = item.uploadedAtIso
        ? new Date(item.uploadedAtIso).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
        : 'Just now';
      const isNote = item.kind === 'cit_note';
      const titleHtml = isNote
        ? `<strong>💬 Quick Note</strong>`
        : `<strong>📄 ${esc(item.fileName || 'File')}</strong><div style="font-size:0.74rem; color:var(--muted);">${formatBytes(item.fileSize)} · ${item.totalChunks || 1} chunk${(item.totalChunks || 1) > 1 ? 's' : ''}</div>`;
      const st = item.status || 'queued';
      const stBadge = st === 'ingested'
        ? `<span class="tag tag-green">✅ Ingested</span>`
        : `<span class="tag tag-gold">⏳ Ready for AI</span>`;
      const actions = isNote
        ? `<button type="button" class="btn btn-secondary btn-sm" data-toggle-st="${esc(item.docId)}">${st === 'ingested' ? 'Re-open' : 'Mark Done'}</button>
           <button type="button" class="btn btn-danger btn-sm" data-del-item="${esc(item.docId)}">✕</button>`
        : `<button type="button" class="btn btn-primary btn-sm" data-dl-item="${esc(item.docId)}">⬇️</button>
           <button type="button" class="btn btn-secondary btn-sm" data-toggle-st="${esc(item.docId)}">${st === 'ingested' ? 'Re-open' : '✓'}</button>
           <button type="button" class="btn btn-danger btn-sm" data-del-item="${esc(item.docId)}">✕</button>`;

      return `
        <tr>
          <td style="white-space:nowrap; font-size:0.78rem; color:var(--muted);">${esc(dt)}</td>
          <td>${titleHtml}</td>
          <td><span class="tag tag-blue">${esc(item.bucket || 'General')}</span></td>
          <td style="white-space:nowrap;">${esc(item.uploadedBy || 'Team')}</td>
          <td>${esc(item.note || '—')}</td>
          <td>${stBadge}</td>
          <td style="white-space:nowrap; display:flex; gap:0.35rem;">${actions}</td>
        </tr>
      `;
    }).join('');

    // Wire row actions
    tbody.querySelectorAll('button[data-dl-item]').forEach(btn => {
      btn.addEventListener('click', () => downloadDumpFile(btn.dataset.dlItem));
    });
    tbody.querySelectorAll('button[data-toggle-st]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const docId = btn.dataset.toggleSt;
        const found = dumpItems.find(x => x.docId === docId);
        if (!found || !db) return;
        const nextSt = found.status === 'ingested' ? 'queued' : 'ingested';
        await db.collection(COLLECTION).doc(docId).set({ status: nextSt }, { merge: true });
        showToast(nextSt === 'ingested' ? 'Marked as ingested!' : 'Re-opened for AI ingestion.');
      });
    });
    tbody.querySelectorAll('button[data-del-item]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const docId = btn.dataset.delItem;
        if (!confirm('Delete this item from the CIT Dump Bin?')) return;
        await deleteDumpItem(docId);
      });
    });
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function base64ToBlob(b64, mime) {
    const byteChars = atob(b64);
    const slices = [];
    for (let offset = 0; offset < byteChars.length; offset += 65536) {
      const slice = byteChars.slice(offset, offset + 65536);
      const byteNumbers = new Array(slice.length);
      for (let i = 0; i < slice.length; i++) byteNumbers[i] = slice.charCodeAt(i);
      slices.push(new Uint8Array(byteNumbers));
    }
    return new Blob(slices, { type: mime || 'application/octet-stream' });
  }

  async function uploadFiles(fileList) {
    if (!db) {
      showToast('Cloud database not connected — please sign in first.', 'error');
      return;
    }
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const wrap = document.getElementById('uploadProgress');
    const bar = document.getElementById('uploadProgressFill');
    const txt = document.getElementById('uploadProgressText');
    const uploadedBy = document.getElementById('uploaderSelect')?.value || 'Desi Romero';
    const bucket = document.getElementById('bucketSelect')?.value || 'Auto-Detect / Mixed';
    const note = (document.getElementById('fileNoteInput')?.value || '').trim();

    if (wrap) wrap.style.display = 'block';
    let okCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > 120 * 1024 * 1024) {
        showToast(`Skipped ${file.name} (exceeds 120 MB limit).`, 'warn');
        continue;
      }
      try {
        if (txt) txt.textContent = `Encoding (${i + 1}/${files.length}): ${file.name}...`;
        const b64 = await blobToBase64(file);
        const totalChunks = Math.max(1, Math.ceil(b64.length / CHUNK_CHARS));
        const uploadId = `cit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

        for (let c = 0; c < totalChunks; c += 3) {
          const batch = [];
          for (let k = c; k < Math.min(totalChunks, c + 3); k++) {
            const slice = b64.slice(k * CHUNK_CHARS, (k + 1) * CHUNK_CHARS);
            const chunkId = `${uploadId}_chunk_${String(k).padStart(4, '0')}`;
            batch.push(
              db.collection(COLLECTION).doc(chunkId).set({
                chunkProject: PROJECT_TAG,
                kind: 'cit_chunk',
                uploadId,
                index: k,
                totalChunks,
                data: slice
              })
            );
          }
          await Promise.all(batch);
          const pct = Math.round(((i + Math.min(1, (c + 3) / totalChunks)) / files.length) * 100);
          if (bar) bar.style.width = `${pct}%`;
          if (txt) txt.textContent = `Uploading (${i + 1}/${files.length}): ${file.name} (${pct}%)`;
        }

        await db.collection(COLLECTION).doc(uploadId).set({
          project: PROJECT_TAG,
          kind: 'cit_upload',
          uploadId,
          fileName: file.name,
          mimeType: file.type || 'application/octet-stream',
          fileSize: file.size,
          totalChunks,
          uploadedBy,
          bucket,
          note,
          status: 'queued',
          uploadedAtIso: new Date().toISOString()
        });
        okCount++;
      } catch (err) {
        console.error('Upload error:', err);
        showToast(`Upload failed for ${file.name}: ${err.message || err}`, 'error');
      }
    }

    if (wrap) setTimeout(() => { wrap.style.display = 'none'; if (bar) bar.style.width = '0%'; }, 1200);
    if (okCount > 0) {
      const noteEl = document.getElementById('fileNoteInput');
      if (noteEl) noteEl.value = '';
      showToast(`Uploaded ${okCount} file${okCount > 1 ? 's' : ''} to CIT Dump Bin!`);
    }
  }

  async function downloadDumpFile(docId) {
    const item = dumpItems.find(x => x.docId === docId);
    if (!item || !db) return;
    showToast(`Downloading ${item.fileName}...`);
    try {
      const total = item.totalChunks || 1;
      const parts = [];
      for (let k = 0; k < total; k++) {
        const chunkId = `${item.uploadId}_chunk_${String(k).padStart(4, '0')}`;
        const snap = await db.collection(COLLECTION).doc(chunkId).get();
        if (!snap.exists) throw new Error(`Missing chunk ${k + 1}/${total}`);
        parts.push(snap.data().data || '');
      }
      const blob = base64ToBlob(parts.join(''), item.mimeType);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.fileName || 'cit_file';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download failed:', err);
      showToast(`Download failed: ${err.message || err}`, 'error');
    }
  }

  async function deleteDumpItem(docId) {
    const item = dumpItems.find(x => x.docId === docId);
    if (!db) return;
    try {
      if (item && item.kind === 'cit_upload' && item.uploadId) {
        const total = item.totalChunks || 1;
        for (let k = 0; k < total; k++) {
          const chunkId = `${item.uploadId}_chunk_${String(k).padStart(4, '0')}`;
          await db.collection(COLLECTION).doc(chunkId).delete().catch(() => {});
        }
      }
      await db.collection(COLLECTION).doc(docId).delete();
      showToast('Deleted from Dump Bin.');
    } catch (err) {
      console.error('Delete failed:', err);
      showToast('Could not delete item.', 'error');
    }
  }

  // Send quick note
  document.getElementById('btnSendNote')?.addEventListener('click', async () => {
    const input = document.getElementById('quickNoteInput');
    const text = (input?.value || '').trim();
    if (!text) return;
    if (!db) { showToast('Cloud database not connected.', 'error'); return; }
    const docId = `cit_note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await db.collection(COLLECTION).doc(docId).set({
        project: PROJECT_TAG,
        kind: 'cit_note',
        uploadedBy: document.getElementById('uploaderSelect')?.value || 'Desi Romero',
        bucket: document.getElementById('bucketSelect')?.value || 'Auto-Detect / Mixed',
        note: text,
        status: 'queued',
        uploadedAtIso: new Date().toISOString()
      });
      input.value = '';
      showToast('Note saved to CIT War Room!');
    } catch (err) {
      console.error('Note save error:', err);
      showToast('Failed to save note.', 'error');
    }
  });

  // Dropzone wiring
  const dz = document.getElementById('dropzone');
  const fi = document.getElementById('fileInput');
  if (dz && fi) {
    dz.addEventListener('click', () => fi.click());
    fi.addEventListener('change', (e) => {
      if (e.target.files?.length) uploadFiles(e.target.files);
      fi.value = '';
    });
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      if (e.dataTransfer?.files?.length) uploadFiles(e.dataTransfer.files);
    });
  }

  // Export JSON manifest
  document.getElementById('btnCopyDraft')?.addEventListener('click', async () => {
    const el = document.getElementById('liveDraftArticle');
    if (!el) return;
    try {
      await navigator.clipboard.writeText(el.innerText);
      showToast('Copied full Live Paper Draft to clipboard!');
    } catch (_) {
      showToast('Select and copy text manually (clipboard blocked).', 'warn');
    }
  });

  document.getElementById('btnExportManifest')?.addEventListener('click', () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      agreement: 'NR213A750013G034',
      tracker: trackerState,
      dumpQueue: dumpItems.filter(x => x.kind === 'cit_upload' || x.kind === 'cit_note')
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cit_war_room_manifest_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Hydrate local fallback first
  try {
    const saved = JSON.parse(localStorage.getItem('cit_tracker_state_v1') || 'null');
    if (saved) trackerState = saved;
  } catch (_) {}
  renderTrackers();

  // Live Firestore subscriptions
  if (db) {
    db.collection(COLLECTION).doc(TRACKER_DOC_ID).onSnapshot((doc) => {
      if (doc.exists) {
        const d = doc.data() || {};
        trackerState = {
          checked: d.checked || {},
          custom: Array.isArray(d.custom) ? d.custom : []
        };
        renderTrackers();
      }
    }, (err) => console.warn('Tracker listener error:', err));

    db.collection(COLLECTION).where('project', '==', PROJECT_TAG).onSnapshot((snap) => {
      dumpItems = [];
      snap.forEach(doc => {
        const d = doc.data();
        if (d && (d.kind === 'cit_upload' || d.kind === 'cit_note')) {
          dumpItems.push({ docId: doc.id, ...d });
        }
      });
      renderDumpTable();
    }, (err) => {
      console.warn('Dump listener error:', err);
      setSync(false, 'Sign-in Required');
    });
  }

  // ==========================================
  // LIVE PI LANGUAGE EDITOR ON SOURCES TABLES
  // ==========================================
  const PI_NOTES_DOC_ID = 'cit_source_pi_notes_v1';
  let piNotesMap = {};
  try {
    piNotesMap = JSON.parse(localStorage.getItem('cit_pi_notes_v1') || '{}') || {};
  } catch (_) { piNotesMap = {}; }

  function mountPiSourceColumns() {
    document.querySelectorAll('table.pi-source-table tbody tr[data-source-id]').forEach(tr => {
      if (tr.dataset.piMounted === '1') return;
      tr.dataset.piMounted = '1';
      const sid = tr.dataset.sourceId;
      const defPi = tr.dataset.defaultPi || '';

      const tdPi = document.createElement('td');
      const inpPi = document.createElement('input');
      inpPi.type = 'text';
      inpPi.className = 'pi-input';
      inpPi.placeholder = 'PI / Lead';
      inpPi.dataset.piField = 'pi';
      inpPi.dataset.sourceId = sid;
      inpPi.value = (piNotesMap[sid]?.pi !== undefined) ? piNotesMap[sid].pi : defPi;
      tdPi.appendChild(inpPi);

      const tdSt = document.createElement('td');
      const selSt = document.createElement('select');
      selSt.className = 'pi-input';
      selSt.dataset.piField = 'status';
      selSt.dataset.sourceId = sid;
      ['Pending Review', 'Approved As-Is', 'Needs Edits', 'Exclude'].forEach(opt => {
        const o = document.createElement('option');
        o.value = opt;
        o.textContent = opt;
        selSt.appendChild(o);
      });
      selSt.value = piNotesMap[sid]?.status || 'Pending Review';
      tdSt.appendChild(selSt);

      const tdLang = document.createElement('td');
      const ta = document.createElement('textarea');
      ta.className = 'pi-textarea';
      ta.placeholder = 'Write your own exact language, caveats, or citation edits here...';
      ta.dataset.piField = 'language';
      ta.dataset.sourceId = sid;
      ta.value = piNotesMap[sid]?.language || '';
      const hint = document.createElement('div');
      hint.className = 'pi-save-hint';
      hint.id = `pi_hint_${sid}`;
      tdLang.appendChild(ta);
      tdLang.appendChild(hint);

      tr.appendChild(tdPi);
      tr.appendChild(tdSt);
      tr.appendChild(tdLang);

      const saveRow = async () => {
        piNotesMap[sid] = {
          pi: inpPi.value.trim(),
          status: selSt.value,
          language: ta.value.trim(),
          updatedAtIso: new Date().toISOString()
        };
        try { localStorage.setItem('cit_pi_notes_v1', JSON.stringify(piNotesMap)); } catch (_) {}
        if (db) {
          try {
            await db.collection(COLLECTION).doc(PI_NOTES_DOC_ID).set({
              project: PROJECT_TAG,
              kind: 'cit_pi_notes',
              notes: piNotesMap,
              updatedAtIso: new Date().toISOString()
            }, { merge: true });
            hint.textContent = 'Saved to cloud';
            setTimeout(() => { if (hint.textContent === 'Saved to cloud') hint.textContent = ''; }, 2500);
          } catch (err) {
            console.warn('PI note save error:', err);
            hint.textContent = 'Saved locally (sign in to sync)';
          }
        }
      };

      inpPi.addEventListener('change', saveRow);
      selSt.addEventListener('change', saveRow);
      ta.addEventListener('change', saveRow);
    });
  }

  function hydratePiSourceInputs() {
    document.querySelectorAll('table.pi-source-table tbody tr[data-source-id]').forEach(tr => {
      const sid = tr.dataset.sourceId;
      const saved = piNotesMap[sid];
      if (!saved) return;
      const inp = tr.querySelector('[data-pi-field="pi"]');
      const sel = tr.querySelector('[data-pi-field="status"]');
      const ta = tr.querySelector('[data-pi-field="language"]');
      if (inp && document.activeElement !== inp && saved.pi !== undefined) inp.value = saved.pi;
      if (sel && document.activeElement !== sel && saved.status) sel.value = saved.status;
      if (ta && document.activeElement !== ta && saved.language !== undefined) ta.value = saved.language;
    });
  }

  mountPiSourceColumns();

  if (db) {
    db.collection(COLLECTION).doc(PI_NOTES_DOC_ID).onSnapshot((doc) => {
      if (doc.exists && doc.data()?.notes) {
        piNotesMap = doc.data().notes;
        try { localStorage.setItem('cit_pi_notes_v1', JSON.stringify(piNotesMap)); } catch (_) {}
        hydratePiSourceInputs();
      }
    }, (err) => console.warn('PI notes listener error:', err));
  }

  document.getElementById('btnCopyPiNotes')?.addEventListener('click', async () => {
    const lines = [];
    document.querySelectorAll('table.pi-source-table tbody tr[data-source-id]').forEach(tr => {
      const sid = tr.dataset.sourceId;
      const name = tr.cells[0]?.innerText?.trim() || sid;
      const d = piNotesMap[sid];
      if (d && (d.language || (d.status && d.status !== 'Pending Review'))) {
        lines.push(`[${d.status || 'Pending'}] ${name} (${d.pi || 'PI'}): ${d.language || '(no custom text)'}`);
      }
    });
    const out = lines.length ? lines.join('\n\n') : 'No PI language notes entered yet.';
    try {
      await navigator.clipboard.writeText(out);
      showToast(lines.length ? `Copied ${lines.length} PI language note(s)!` : 'No PI notes entered yet.');
    } catch (_) {
      showToast('Clipboard blocked.', 'warn');
    }
  });
});
