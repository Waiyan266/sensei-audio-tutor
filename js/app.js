/* ==========================================================
   Sensei Audio Tutor v2 — Main Application Controller
   ========================================================== */

(() => {
  const Storage = window.SenseiStorage;
  const AudioEng = window.SenseiAudio;
  const PdfEng = window.SenseiPdf;
  const Gemini = window.SenseiGemini;

  const SPEED_STEPS = [0.6, 0.75, 0.9, 1, 1.15, 1.3, 1.5];

  const state = {
    view: 'studio',        // 'studio' | 'library' | 'settings'
    mobileView: 'create',  // 'create' | 'lesson'
    outputTab: 'cards',    // 'cards' | 'script'
    mode: 'detailed',      // 'detailed' | 'summary' | 'vocab_exam'
    showFurigana: true,
    fontSize: 16,
    theme: 'light',
    isGenerating: false,
    abortController: null,
    deferredInstallPrompt: null,

    // Input queue items: { id, sourceType: 'pdf-page' | 'image', label, pageNum?, mimeType, base64, previewUrl }
    queue: [],
    selectedPdfPages: new Set(),
    pdfRenderSeq: 0,

    // Active lesson & audio
    activeLessonId: null,
    activeLesson: null,
    audioBlobUrl: null,
    wavBlob: null,
    mp3Blob: null,
    peaks: AudioEng.createIdlePeaks(84),
    isSeekingWaveform: false,
    hoverRatio: null,

    // Cached library list
    lessons: []
  };

  // DOM Cache
  const $ = (id) => document.getElementById(id);
  const els = {
    metaThemeColor: $('metaThemeColor'),
    toastContainer: $('toastContainer'),
    installPwaBtn: $('installPwaBtn'),
    themeToggleBtn: $('themeToggleBtn'),
    sunIcon: $('sunIcon'),
    moonIcon: $('moonIcon'),
    desktopLibBadge: $('desktopLibBadge'),
    desktopApiDot: $('desktopApiDot'),

    studioView: $('studioView'),
    libraryView: $('libraryView'),
    settingsView: $('settingsView'),
    apiMissingBanner: $('apiMissingBanner'),
    goSettingsBtn: $('goSettingsBtn'),

    // Input
    dropZone: $('dropZone'),
    fileInput: $('fileInput'),
    cameraInput: $('cameraInput'),
    pickFilesBtn: $('pickFilesBtn'),
    cameraBtn: $('cameraBtn'),
    pasteBtn: $('pasteBtn'),
    inputStatusBadge: $('inputStatusBadge'),
    pdfPickerSection: $('pdfPickerSection'),
    pdfFileName: $('pdfFileName'),
    pdfFileMeta: $('pdfFileMeta'),
    pdfSelectClearBtn: $('pdfSelectClearBtn'),
    pdfCloseBtn: $('pdfCloseBtn'),
    pdfThumbStatus: $('pdfThumbStatus'),
    pdfThumbGrid: $('pdfThumbGrid'),
    queueSection: $('queueSection'),
    queueCount: $('queueCount'),
    queueStrip: $('queueStrip'),
    clearQueueBtn: $('clearQueueBtn'),

    // Mode & prompt
    modeGrid: $('modeGrid'),
    targetSectionInput: $('targetSectionInput'),
    generateBtn: $('generateBtn'),
    generateBtnText: $('generateBtnText'),
    cancelGenBtn: $('cancelGenBtn'),
    progressPanel: $('progressPanel'),
    step1Row: $('step1Row'),
    step1Icon: $('step1Icon'),
    step1Label: $('step1Label'),
    step2Row: $('step2Row'),
    step2Icon: $('step2Icon'),
    step2Label: $('step2Label'),

    // Player
    audioDot: $('audioDot'),
    playerTitle: $('playerTitle'),
    downloadMp3Btn: $('downloadMp3Btn'),
    downloadWavBtn: $('downloadWavBtn'),
    lessonAudio: $('lessonAudio'),
    waveformWrap: $('waveformWrap'),
    waveformCanvas: $('waveformCanvas'),
    currentTimeLabel: $('currentTimeLabel'),
    durationLabel: $('durationLabel'),
    rewindBtn: $('rewindBtn'),
    playPauseBtn: $('playPauseBtn'),
    playIcon: $('playIcon'),
    pauseIcon: $('pauseIcon'),
    forwardBtn: $('forwardBtn'),
    speedSelect: $('speedSelect'),

    // Mini Player
    miniPlayer: $('miniPlayer'),
    miniProgressFill: $('miniProgressFill'),
    miniPlayPauseBtn: $('miniPlayPauseBtn'),
    miniPlayIcon: $('miniPlayIcon'),
    miniPauseIcon: $('miniPauseIcon'),
    miniInfoTap: $('miniInfoTap'),
    miniTitle: $('miniTitle'),
    miniTime: $('miniTime'),
    miniSpeedBtn: $('miniSpeedBtn'),

    // Output
    furiganaToggleBtn: $('furiganaToggleBtn'),
    furiganaHint: $('furiganaHint'),
    fontSizeSlider: $('fontSizeSlider'),
    lessonEmptyState: $('lessonEmptyState'),
    cardsTabPanel: $('cardsTabPanel'),
    scriptTabPanel: $('scriptTabPanel'),
    lessonModeBadge: $('lessonModeBadge'),
    lessonSourceBadge: $('lessonSourceBadge'),
    lessonDateBadge: $('lessonDateBadge'),
    lessonTitleJp: $('lessonTitleJp'),
    lessonTitleMm: $('lessonTitleMm'),
    sentenceCardsList: $('sentenceCardsList'),
    copyLessonBtn: $('copyLessonBtn'),
    scriptCharHint: $('scriptCharHint'),
    regenerateAudioBtn: $('regenerateAudioBtn'),
    copyScriptBtn: $('copyScriptBtn'),
    scriptOutput: $('scriptOutput'),

    // Library
    libraryStorageInfo: $('libraryStorageInfo'),
    librarySearchInput: $('librarySearchInput'),
    libraryModeFilter: $('libraryModeFilter'),
    libraryEmptyState: $('libraryEmptyState'),
    libraryGrid: $('libraryGrid'),

    // Settings
    apiKeyStatusBadge: $('apiKeyStatusBadge'),
    apiKeyInput: $('apiKeyInput'),
    toggleKeyBtn: $('toggleKeyBtn'),
    testApiKeyBtn: $('testApiKeyBtn'),
    fetchModelsBtn: $('fetchModelsBtn'),
    apiTestResult: $('apiTestResult'),
    modelsListBox: $('modelsListBox'),
    modelsChipList: $('modelsChipList'),
    scriptModelInput: $('scriptModelInput'),
    ttsModelInput: $('ttsModelInput'),
    voiceSelect: $('voiceSelect'),
    previewVoiceBtn: $('previewVoiceBtn'),
    autoFallbackCheckbox: $('autoFallbackCheckbox'),
    exportBackupBtn: $('exportBackupBtn'),
    importBackupBtn: $('importBackupBtn'),
    importBackupInput: $('importBackupInput')
  };

  // ---------------- Toast Helper ----------------
  function showToast(message, type = 'info', duration = 3600) {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    els.toastContainer.appendChild(el);
    setTimeout(() => {
      el.classList.add('fade-out');
      setTimeout(() => el.remove(), 260);
    }, duration);
  }

  // ---------------- Theme & Study Prefs ----------------
  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    els.sunIcon.classList.toggle('hidden', state.theme !== 'dark');
    els.moonIcon.classList.toggle('hidden', state.theme === 'dark');
    els.metaThemeColor.setAttribute('content', state.theme === 'dark' ? '#12151B' : '#2B4C7E');
    Storage.saveSetting('theme', state.theme);
    renderWaveform();
  }

  function applyFontSize(size) {
    const clamped = Math.max(13, Math.min(22, Number(size) || 16));
    state.fontSize = clamped;
    document.documentElement.style.setProperty('--study-font-size', `${clamped}px`);
    els.fontSizeSlider.value = String(clamped);
    Storage.saveSetting('font_size', String(clamped));
  }

  function applyFurigana(show) {
    state.showFurigana = !!show;
    els.furiganaToggleBtn.classList.toggle('active', state.showFurigana);
    els.cardsTabPanel.classList.toggle('hide-furigana', !state.showFurigana);
    els.furiganaHint.textContent = state.showFurigana
      ? 'Furigana ဖွင့်ထားပါသည် (ပိတ်ပြီး စာမေးပွဲအတွက် လေ့ကျင့်နိုင်ပါသည်)'
      : 'Furigana ပိတ်ထားပါသည် — Kanji ပေါ် ထိ/တင်ကြည့်ရင် ဖတ်နည်းပေါ်လာပါမည်';
    Storage.saveSetting('show_furigana', state.showFurigana ? '1' : '0');
  }

  // ---------------- Navigation ----------------
  function switchView(view, mobileTab = null) {
    state.view = view;
    els.studioView.classList.toggle('hidden', view !== 'studio');
    els.libraryView.classList.toggle('hidden', view !== 'library');
    els.settingsView.classList.toggle('hidden', view !== 'settings');

    document.querySelectorAll('[data-nav-view]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-nav-view') === view);
    });

    if (view === 'studio') {
      const targetMobile = mobileTab || state.mobileView || 'create';
      state.mobileView = targetMobile;
      document.body.setAttribute('data-mobile-view', targetMobile);
      updateBottomNavActive(targetMobile);
      if (targetMobile === 'lesson') {
        requestAnimationFrame(() => renderWaveform());
      }
    } else {
      updateBottomNavActive(view);
      if (view === 'library') renderLibrary();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function updateBottomNavActive(active) {
    document.querySelectorAll('[data-mobile-nav]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-mobile-nav') === active);
    });
  }

  function switchOutputTab(tab) {
    state.outputTab = tab;
    document.querySelectorAll('[data-output-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-output-tab') === tab);
    });
    const hasLesson = !!state.activeLesson;
    els.lessonEmptyState.classList.toggle('hidden', hasLesson);
    els.cardsTabPanel.classList.toggle('hidden', !hasLesson || tab !== 'cards');
    els.scriptTabPanel.classList.toggle('hidden', !hasLesson || tab !== 'script');
  }

  // ---------------- API Key Status UI ----------------
  function updateApiKeyStatus() {
    const key = els.apiKeyInput.value.trim();
    const ok = key.length > 10;
    els.desktopApiDot.classList.toggle('ready', ok);
    els.apiMissingBanner.classList.toggle('hidden', ok);
    if (ok) {
      els.apiKeyStatusBadge.textContent = 'ထည့်သွင်းပြီးပါပြီ';
      els.apiKeyStatusBadge.className = 'status-pill';
    } else {
      els.apiKeyStatusBadge.textContent = 'မထည့်ရသေးပါ';
      els.apiKeyStatusBadge.className = 'status-pill err';
    }
  }

  // ---------------- Input: PDF Thumbnail Picker & Queue ----------------
  function updateQueueUI() {
    const count = state.queue.length;
    els.queueCount.textContent = String(count);
    els.queueSection.classList.toggle('hidden', count === 0);
    els.inputStatusBadge.classList.toggle('hidden', count === 0);
    els.inputStatusBadge.textContent = `${count} ပုံ အဆင်သင့်`;

    els.queueStrip.innerHTML = '';
    state.queue.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'queue-item';
      card.innerHTML = `
        <img src="${item.previewUrl}" alt="${Gemini.escapeHtml(item.label)}" />
        <button type="button" class="queue-item-remove" title="ဖယ်ရှား" data-remove-idx="${idx}">✕</button>
        <div class="queue-item-move">
          ${idx > 0 ? `<button type="button" title="ဘယ်ရွှေ့" data-move-left="${idx}">‹</button>` : '<span></span>'}
          ${idx < count - 1 ? `<button type="button" title="ညာရွှေ့" data-move-right="${idx}">›</button>` : '<span></span>'}
        </div>
        <div class="queue-item-label">${Gemini.escapeHtml(item.label)}</div>
      `;
      els.queueStrip.appendChild(card);
    });
  }

  function syncPdfThumbHighlights() {
    els.pdfThumbGrid.querySelectorAll('.pdf-thumb').forEach((btn) => {
      const p = Number(btn.getAttribute('data-page'));
      btn.classList.toggle('selected', state.selectedPdfPages.has(p));
    });
  }

  async function handleIncomingFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const pdfs = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''));
    const imgs = files.filter((f) => (f.type && f.type.startsWith('image/')) || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name || ''));

    if (pdfs.length === 0 && imgs.length === 0) {
      showToast('PDF ဖိုင် သို့မဟုတ် ပုံဖိုင် (.png, .jpg, .webp) ကိုသာ ရွေးချယ်ပါ။', 'error');
      return;
    }

    // Handle images first
    for (const imgFile of imgs) {
      try {
        const compressed = await PdfEng.compressImageFile(imgFile);
        state.queue.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          sourceType: 'image',
          label: imgFile.name ? imgFile.name.replace(/\.[^.]+$/, '').slice(0, 12) : 'Image',
          mimeType: compressed.mimeType,
          base64: compressed.base64,
          previewUrl: compressed.previewUrl
        });
      } catch (err) {
        showToast(`ပုံဖတ်မရပါ: ${err.message}`, 'error');
      }
    }
    if (imgs.length > 0) {
      updateQueueUI();
      showToast(`ပုံ ${imgs.length} ပုံ ထည့်သွင်းပြီးပါပြီ။`, 'success');
    }

    // Handle PDF (open first PDF in visual page picker)
    if (pdfs.length > 0) {
      await openPdfIntoPicker(pdfs[0]);
    }
  }

  async function openPdfIntoPicker(pdfFile) {
    const seq = ++state.pdfRenderSeq;
    // Remove previous pdf-page items from queue when loading a new PDF
    state.queue = state.queue.filter((q) => q.sourceType !== 'pdf-page');
    state.selectedPdfPages.clear();
    updateQueueUI();

    els.pdfPickerSection.classList.remove('hidden');
    els.pdfFileName.textContent = pdfFile.name || 'document.pdf';
    els.pdfFileMeta.textContent = 'ဖတ်ယူနေပါသည်...';
    els.pdfThumbStatus.textContent = 'PDF စာမျက်နှာ Thumbnail များ ပြင်ဆင်နေပါသည်...';
    els.pdfThumbGrid.innerHTML = '';

    try {
      const info = await PdfEng.openPdfFile(pdfFile);
      if (seq !== state.pdfRenderSeq) return;

      els.pdfFileMeta.textContent = `${info.numPages} မျက်နှာ • ${info.sizeKB} KB`;

      // Render placeholder cards immediately so UI feels instant
      for (let p = 1; p <= info.numPages; p++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pdf-thumb';
        btn.setAttribute('data-page', String(p));
        btn.innerHTML = `
          <div style="width:100%; aspect-ratio:3/4; display:grid; place-items:center; font-size:11px; color:var(--ink-muted); background:var(--bg-card);">P.${p}</div>
          <span class="pdf-thumb-check">✓</span>
          <div class="pdf-thumb-footer"><span>Page ${p}</span></div>
        `;
        btn.addEventListener('click', () => togglePdfPageSelection(p, btn));
        els.pdfThumbGrid.appendChild(btn);
      }

      // Render thumbnails sequentially (lightweight JPEG)
      const maxAutoThumb = Math.min(info.numPages, 60);
      for (let p = 1; p <= maxAutoThumb; p++) {
        if (seq !== state.pdfRenderSeq) return;
        try {
          const thumbUrl = await PdfEng.renderPageToDataUrl(p, 210, 0.68);
          if (seq !== state.pdfRenderSeq) return;
          const btn = els.pdfThumbGrid.querySelector(`[data-page="${p}"]`);
          if (btn) {
            const placeholder = btn.firstElementChild;
            const img = document.createElement('img');
            img.src = thumbUrl;
            img.alt = `Page ${p}`;
            img.loading = 'lazy';
            btn.replaceChild(img, placeholder);
          }
        } catch (err) {
          console.warn(`Thumbnail error p${p}:`, err);
        }
        els.pdfThumbStatus.textContent = `Thumbnail ဆွဲနေသည် (${p}/${maxAutoThumb}) — လိုချင်သော စာမျက်နှာကို နှိပ်ရွေးပါ။`;
      }

      els.pdfThumbStatus.textContent = info.numPages > maxAutoThumb
        ? `ပထမ ${maxAutoThumb} မျက်နှာ Thumbnail ပြထားပါသည် (အခြား page များကိုလည်း နှိပ်ရွေးနိုင်ပါသည်)။`
        : 'လေ့လာလိုသော စာမျက်နှာ(များ) ကို နှိပ်ရွေးပါ — ရွေးထားသည့် စာမျက်နှာကိုသာ ပုံအဖြစ်ပြောင်းပို့ပေးပါမည်။';

      // Auto-select Page 1 if single-page PDF
      if (info.numPages === 1) {
        const firstBtn = els.pdfThumbGrid.querySelector('[data-page="1"]');
        if (firstBtn) togglePdfPageSelection(1, firstBtn);
      }
      showToast('PDF ဖတ်ယူပြီးပါပြီ! လိုချင်သော စာမျက်နှာကို ရွေးပါ။', 'success');
    } catch (err) {
      console.error(err);
      els.pdfThumbStatus.textContent = `PDF ဖတ်မရပါ: ${err.message}`;
      showToast('PDF ဖိုင်ဖတ်ရာတွင် အခက်အခဲရှိနေပါသည်။', 'error');
    }
  }

  async function togglePdfPageSelection(pageNum, btnEl) {
    if (!PdfEng.hasOpenPdf()) return;

    if (state.selectedPdfPages.has(pageNum)) {
      state.selectedPdfPages.delete(pageNum);
      state.queue = state.queue.filter((q) => !(q.sourceType === 'pdf-page' && q.pageNum === pageNum));
      syncPdfThumbHighlights();
      updateQueueUI();
      return;
    }

    if (btnEl) btnEl.style.opacity = '0.6';
    try {
      const rendered = await PdfEng.renderPageHighRes(pageNum);
      state.selectedPdfPages.add(pageNum);
      state.queue.push({
        id: `pdf-p${pageNum}-${Date.now()}`,
        sourceType: 'pdf-page',
        pageNum,
        label: `P.${pageNum}`,
        mimeType: rendered.mimeType,
        base64: rendered.base64,
        previewUrl: rendered.previewUrl
      });
      syncPdfThumbHighlights();
      updateQueueUI();
    } catch (err) {
      showToast(`Page ${pageNum} ပုံပြောင်းမရပါ: ${err.message}`, 'error');
    } finally {
      if (btnEl) btnEl.style.opacity = '1';
    }
  }

  // ---------------- Progress UI ----------------
  function setStepState(step, status, text) {
    const row = step === 1 ? els.step1Row : els.step2Row;
    const icon = step === 1 ? els.step1Icon : els.step2Icon;
    const label = step === 1 ? els.step1Label : els.step2Label;

    row.className = 'progress-step';
    icon.textContent = '';
    if (status === 'loading') {
      row.classList.add('active');
    } else if (status === 'done') {
      row.classList.add('done');
      icon.textContent = '✓';
    } else if (status === 'error') {
      row.classList.add('error');
      icon.textContent = '!';
    }
    label.textContent = text;
  }

  function updateScriptCharHint() {
    const len = els.scriptOutput.value.length;
    if (len > 4500) {
      els.scriptCharHint.textContent = `${len.toLocaleString()} characters — စာအနည်းငယ်ရှည်ပါသည် (TTS အချိန်ကြာနိုင်ပါသည်)`;
      els.scriptCharHint.className = 'char-hint warn';
    } else {
      els.scriptCharHint.textContent = `${len.toLocaleString()} characters`;
      els.scriptCharHint.className = 'char-hint';
    }
  }

  // ---------------- Render Structured Lesson Cards ----------------
  function renderActiveLesson(lessonRecord) {
    state.activeLesson = lessonRecord;
    state.activeLessonId = lessonRecord ? lessonRecord.id : null;

    if (!lessonRecord) {
      els.lessonEmptyState.classList.remove('hidden');
      els.cardsTabPanel.classList.add('hidden');
      els.scriptTabPanel.classList.add('hidden');
      els.copyScriptBtn.disabled = true;
      els.regenerateAudioBtn.disabled = true;
      return;
    }

    const data = lessonRecord.structured || {};
    els.lessonModeBadge.textContent = Gemini.MODE_LABELS[lessonRecord.mode] || lessonRecord.mode || 'Lesson';
    els.lessonSourceBadge.textContent = lessonRecord.sourceLabel || 'Uploaded';
    els.lessonDateBadge.textContent = formatShortDate(lessonRecord.createdAt);

    els.lessonTitleJp.innerHTML = Gemini.sanitizeRubyHtml(data.title_ruby || data.title_plain || 'ဂျပန်စာ သင်ခန်းစာ');
    els.lessonTitleMm.textContent = data.title_mm || '';
    els.playerTitle.textContent = data.title_mm || data.title_plain || 'AI ဂျပန်ဆရာမ အသံသင်ခန်းစာ';
    els.miniTitle.textContent = data.title_mm || data.title_plain || 'သင်ခန်းစာ';

    els.sentenceCardsList.innerHTML = '';
    const cards = Array.isArray(data.cards) ? data.cards : [];
    cards.forEach((c, idx) => {
      const card = document.createElement('article');
      card.className = 'sentence-card';

      const breakdownHtml = Array.isArray(c.breakdown) && c.breakdown.length > 0
        ? `<div class="breakdown-grid">${c.breakdown.map((b) => `
            <div class="breakdown-chip">
              <span class="bd-jp">${Gemini.escapeHtml(b.jp || '')}${b.reading && b.reading !== b.jp ? ` <small style="font-weight:400; color:var(--ink-muted);">(${Gemini.escapeHtml(b.reading)})</small>` : ''}</span>
              <span class="bd-mm">${Gemini.escapeHtml(b.mm || '')}</span>
            </div>
          `).join('')}</div>`
        : '';

      card.innerHTML = `
        <div class="sentence-card-top">
          <span class="sentence-num">အပိုင်း ${idx + 1}</span>
          <button type="button" class="btn btn-soft btn-sm" style="padding:3px 8px; font-size:11px;" data-copy-card="${idx}">ကူးယူ</button>
        </div>
        ${c.kanji_ruby ? `<p class="jp-main">${Gemini.sanitizeRubyHtml(c.kanji_ruby)}</p>` : ''}
        ${c.hiragana ? `<p class="jp-hiragana">${Gemini.escapeHtml(c.hiragana)}</p>` : ''}
        ${breakdownHtml}
        ${c.summary_mm ? `<div class="summary-box"><span class="summary-label">အနှစ်ချုပ်</span><div>${Gemini.escapeHtml(c.summary_mm)}</div></div>` : ''}
      `;

      // Tap Japanese sentence to peek Furigana when hidden
      const jpMain = card.querySelector('.jp-main');
      if (jpMain) {
        jpMain.addEventListener('click', () => {
          if (!state.showFurigana) jpMain.classList.toggle('peek-furi');
        });
      }

      const copyBtn = card.querySelector('[data-copy-card]');
      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          const plainJp = String(c.kanji_ruby || '').replace(/<rt>.*?<\/rt>/gi, '').replace(/<[^>]+>/g, '');
          const text = [plainJp, c.hiragana, c.summary_mm].filter(Boolean).join('\n');
          copyText(text, `အပိုင်း ${idx + 1} ကို ကူးယူပြီးပါပြီ။`);
        });
      }

      els.sentenceCardsList.appendChild(card);
    });

    els.scriptOutput.value = lessonRecord.ttsScript || data.tts_script || '';
    updateScriptCharHint();
    els.copyScriptBtn.disabled = false;
    els.regenerateAudioBtn.disabled = false;

    applyFurigana(state.showFurigana);
    switchOutputTab(state.outputTab);
  }

  // ---------------- Audio Player & Waveform ----------------
  function renderWaveform() {
    const dur = els.lessonAudio.duration || 0;
    const progress = dur > 0 ? els.lessonAudio.currentTime / dur : 0;
    AudioEng.drawWaveform(els.waveformCanvas, state.peaks, progress, state.hoverRatio);
  }

  function loadAudioIntoPlayer({ blob, wavBlob = null, mp3Blob = null, peaks = null }) {
    if (state.audioBlobUrl) {
      URL.revokeObjectURL(state.audioBlobUrl);
      state.audioBlobUrl = null;
    }

    const playBlob = blob || mp3Blob || wavBlob;
    state.wavBlob = wavBlob;
    state.mp3Blob = mp3Blob;

    if (!playBlob) {
      els.lessonAudio.removeAttribute('src');
      els.playPauseBtn.disabled = true;
      els.rewindBtn.disabled = true;
      els.forwardBtn.disabled = true;
      els.waveformWrap.classList.add('disabled');
      els.downloadWavBtn.classList.add('hidden');
      els.downloadMp3Btn.classList.add('hidden');
      els.miniPlayer.classList.add('hidden');
      document.body.classList.remove('has-mini-player');
      els.audioDot.className = 'player-dot';
      state.peaks = AudioEng.createIdlePeaks(84);
      renderWaveform();
      return;
    }

    state.audioBlobUrl = URL.createObjectURL(playBlob);
    els.lessonAudio.src = state.audioBlobUrl;
    els.lessonAudio.playbackRate = parseFloat(els.speedSelect.value || '1');

    els.playPauseBtn.disabled = false;
    els.rewindBtn.disabled = false;
    els.forwardBtn.disabled = false;
    els.waveformWrap.classList.remove('disabled');
    els.audioDot.className = 'player-dot ready';

    els.downloadWavBtn.classList.toggle('hidden', !state.wavBlob);
    els.downloadWavBtn.disabled = !state.wavBlob;
    els.downloadMp3Btn.classList.toggle('hidden', !state.mp3Blob);
    els.downloadMp3Btn.disabled = !state.mp3Blob;

    els.miniPlayer.classList.remove('hidden');
    document.body.classList.add('has-mini-player');

    if (peaks && peaks.length > 0) {
      state.peaks = peaks;
      renderWaveform();
    } else {
      AudioEng.extractPeaksFromBlob(playBlob, 88).then((p) => {
        state.peaks = p;
        renderWaveform();
      });
    }
  }

  function updatePlayButtons(isPlaying) {
    els.playIcon.classList.toggle('hidden', isPlaying);
    els.pauseIcon.classList.toggle('hidden', !isPlaying);
    els.miniPlayIcon.classList.toggle('hidden', isPlaying);
    els.miniPauseIcon.classList.toggle('hidden', !isPlaying);
    if (state.audioBlobUrl) {
      els.audioDot.className = isPlaying ? 'player-dot playing' : 'player-dot ready';
    }
  }

  function seekFromPointer(clientX) {
    const dur = els.lessonAudio.duration || 0;
    if (!dur) return;
    const rect = els.waveformCanvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    els.lessonAudio.currentTime = ratio * dur;
    renderWaveform();
  }

  function togglePlay() {
    if (!els.lessonAudio.src) return;
    if (els.lessonAudio.paused) {
      els.lessonAudio.play().catch((err) => showToast(err.message, 'error'));
    } else {
      els.lessonAudio.pause();
    }
  }

  function cycleSpeed() {
    const cur = parseFloat(els.speedSelect.value || '1');
    const idx = SPEED_STEPS.findIndex((s) => Math.abs(s - cur) < 0.01);
    const next = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
    els.speedSelect.value = String(next);
    els.lessonAudio.playbackRate = next;
    els.miniSpeedBtn.textContent = `${next}x`;
    Storage.saveSetting('speed', String(next));
  }

  // ---------------- Generate Full Lesson ----------------
  async function handleGenerateLesson() {
    if (state.isGenerating) return;

    const apiKey = els.apiKeyInput.value.trim();
    if (!apiKey) {
      showToast('Gemini API Key ကို Setting ထဲမှာ အရင်ထည့်ပေးပါ။', 'error');
      switchView('settings');
      els.apiKeyInput.focus();
      return;
    }

    if (state.queue.length === 0) {
      showToast('PDF စာမျက်နှာ သို့မဟုတ် ပုံဖိုင် အနည်းဆုံး ၁ ပုံ ရွေးထည့်ပေးပါ။', 'error');
      return;
    }

    const targetSection = els.targetSectionInput.value.trim();
    const scriptModel = els.scriptModelInput.value.trim() || 'gemini-4-hydrogen';
    const ttsModel = els.ttsModelInput.value.trim() || 'gemini-3.8-flash-tts';
    const voiceName = els.voiceSelect.value || 'Sulafat';
    const autoFallback = els.autoFallbackCheckbox.checked;

    const sourceLabel = state.queue.some((q) => q.sourceType === 'pdf-page')
      ? `${PdfEng.getPdfName().slice(0, 22)} (${state.queue.map((q) => q.label).join(', ')})`
      : `Images (${state.queue.length})`;

    const abortController = new AbortController();
    state.abortController = abortController;
    state.isGenerating = true;

    els.generateBtn.disabled = true;
    els.generateBtnText.textContent = 'ဖန်တီးနေပါသည်...';
    els.cancelGenBtn.classList.remove('hidden');
    els.progressPanel.classList.remove('hidden');

    setStepState(1, 'loading', 'အဆင့် (က) Script & Structured Cards ထုတ်လုပ်နေပါသည်...');
    setStepState(2, 'pending', 'အဆင့် (ခ) Audio အသံဖိုင် ထုတ်လုပ်ရန် စောင့်ဆိုင်းနေသည်');

    let draftRecord = null;

    try {
      // Step 1: Script + Structured JSON
      const scriptRes = await Gemini.generateLessonScript({
        apiKey,
        model: scriptModel,
        autoFallback,
        mode: state.mode,
        targetSection,
        images: state.queue,
        signal: abortController.signal,
        onStatus: (msg) => setStepState(1, 'loading', `အဆင့် (က) ${msg}`)
      });

      if (scriptRes.didFallback) {
        showToast(`Script Model ကို ${scriptRes.usedModel} သို့ ပြောင်းသုံးထားပါသည်။`, 'warn');
      }

      draftRecord = {
        id: `lesson-${Date.now()}`,
        createdAt: Date.now(),
        mode: state.mode,
        sourceLabel,
        voiceName,
        scriptModel: scriptRes.usedModel,
        ttsModel: '',
        structured: scriptRes.lesson,
        ttsScript: scriptRes.lesson.tts_script,
        audioBlob: null,
        audioMime: null,
        peaks: null
      };

      renderActiveLesson(draftRecord);
      setStepState(1, 'done', `အဆင့် (က) Script ပြီးစီးပါပြီ (${scriptRes.usedModel})`);

      // On mobile, show the lesson tab smoothly once script is ready
      if (window.innerWidth < 1024) {
        switchView('studio', 'lesson');
      }

      // Step 2: Single TTS Audio
      setStepState(2, 'loading', `အဆင့် (ခ) ${ttsModel} ဖြင့် အသံဖိုင် ထုတ်လုပ်နေပါသည်...`);
      const ttsRes = await Gemini.generateTtsAudio({
        apiKey,
        ttsModel,
        voiceName,
        autoFallback,
        scriptText: draftRecord.ttsScript,
        signal: abortController.signal,
        onStatus: (msg) => setStepState(2, 'loading', `အဆင့် (ခ) ${msg}`)
      });

      if (ttsRes.didFallback) {
        showToast(`TTS Model ကို ${ttsRes.usedModel} သို့ ပြောင်းသုံးထားပါသည်။`, 'warn');
      }

      const wavBlob = AudioEng.pcmToWavBlob(ttsRes.pcmBytes, ttsRes.sampleRate, 1, 16);
      const mp3Blob = AudioEng.pcmToMp3Blob(ttsRes.pcmBytes, ttsRes.sampleRate, 64);
      const peaks = AudioEng.extractPeaksFromPcm(ttsRes.pcmBytes, 88);

      draftRecord.ttsModel = ttsRes.usedModel;
      draftRecord.audioBlob = mp3Blob || wavBlob;
      draftRecord.audioMime = mp3Blob ? 'audio/mpeg' : 'audio/wav';
      draftRecord.peaks = peaks;

      loadAudioIntoPlayer({ blob: mp3Blob || wavBlob, wavBlob, mp3Blob, peaks });
      await Storage.putLesson(draftRecord);
      await refreshLibraryCache();

      setStepState(2, 'done', `အဆင့် (ခ) အသံဖိုင် အဆင်သင့်ဖြစ်ပြီး Library ထဲ သိမ်းပြီးပါပြီ (${ttsRes.usedModel})`);
      showToast('သင်ခန်းစာ ဖန်တီးပြီး Offline Library ထဲ သိမ်းထားပြီးပါပြီ။', 'success');
    } catch (err) {
      if (err.name === 'AbortError') {
        if (!draftRecord) setStepState(1, 'error', 'ရပ်တန့်လိုက်ပါပြီ (Cancelled)');
        else setStepState(2, 'error', 'အသံထုတ်လုပ်မှု ရပ်တန့်လိုက်ပါပြီ');
        showToast('ဖန်တီးမှုကို ရပ်တန့်လိုက်ပါပြီ။', 'warn');
      } else {
        console.error(err);
        if (!draftRecord) setStepState(1, 'error', `အမှား: ${err.message}`);
        else setStepState(2, 'error', `အမှား: ${err.message}`);
        showToast(err.message || 'အမှားတစ်ခု ဖြစ်ပွားပါသည်။', 'error', 5000);
      }
    } finally {
      state.isGenerating = false;
      state.abortController = null;
      els.generateBtn.disabled = false;
      els.generateBtnText.textContent = 'Generate Lesson';
      els.cancelGenBtn.classList.add('hidden');
    }
  }

  // ---------------- Regenerate Audio from Edited Script ----------------
  async function handleRegenerateAudio() {
    if (state.isGenerating) return;
    const apiKey = els.apiKeyInput.value.trim();
    const scriptText = els.scriptOutput.value.trim();
    if (!apiKey) {
      showToast('Gemini API Key ထည့်သွင်းပေးပါ။', 'error');
      switchView('settings');
      return;
    }
    if (!scriptText) return;

    const ttsModel = els.ttsModelInput.value.trim() || 'gemini-3.8-flash-tts';
    const voiceName = els.voiceSelect.value || 'Sulafat';
    const autoFallback = els.autoFallbackCheckbox.checked;

    const abortController = new AbortController();
    state.abortController = abortController;
    state.isGenerating = true;
    els.regenerateAudioBtn.disabled = true;
    els.regenerateAudioBtn.textContent = 'ထုတ်နေသည်...';
    els.cancelGenBtn.classList.remove('hidden');
    els.progressPanel.classList.remove('hidden');
    setStepState(2, 'loading', 'အဆင့် (ခ) Script အသစ်ဖြင့် အသံပြန်ထုတ်နေပါသည်...');

    try {
      const ttsRes = await Gemini.generateTtsAudio({
        apiKey,
        ttsModel,
        voiceName,
        autoFallback,
        scriptText,
        signal: abortController.signal,
        onStatus: (msg) => setStepState(2, 'loading', `အဆင့် (ခ) ${msg}`)
      });

      const wavBlob = AudioEng.pcmToWavBlob(ttsRes.pcmBytes, ttsRes.sampleRate, 1, 16);
      const mp3Blob = AudioEng.pcmToMp3Blob(ttsRes.pcmBytes, ttsRes.sampleRate, 64);
      const peaks = AudioEng.extractPeaksFromPcm(ttsRes.pcmBytes, 88);

      loadAudioIntoPlayer({ blob: mp3Blob || wavBlob, wavBlob, mp3Blob, peaks });

      if (state.activeLesson) {
        state.activeLesson.ttsScript = scriptText;
        state.activeLesson.audioBlob = mp3Blob || wavBlob;
        state.activeLesson.audioMime = mp3Blob ? 'audio/mpeg' : 'audio/wav';
        state.activeLesson.ttsModel = ttsRes.usedModel;
        state.activeLesson.peaks = peaks;
        await Storage.putLesson(state.activeLesson);
        await refreshLibraryCache();
      }

      setStepState(2, 'done', `အသံဖိုင်အသစ် ပြီးစီးပါပြီ (${ttsRes.usedModel})`);
      showToast('အသံဖိုင်အသစ် ထုတ်ပြီး Library ထဲ update လုပ်ပြီးပါပြီ။', 'success');
    } catch (err) {
      if (err.name === 'AbortError') {
        setStepState(2, 'error', 'ရပ်တန့်လိုက်ပါပြီ');
        showToast('အသံထုတ်လုပ်မှု ရပ်တန့်လိုက်ပါပြီ။', 'warn');
      } else {
        setStepState(2, 'error', `အမှား: ${err.message}`);
        showToast(err.message, 'error', 5000);
      }
    } finally {
      state.isGenerating = false;
      state.abortController = null;
      els.regenerateAudioBtn.disabled = false;
      els.regenerateAudioBtn.textContent = 'အသံပြန်ထုတ်မည်';
      els.cancelGenBtn.classList.add('hidden');
    }
  }

  // ---------------- Library ----------------
  async function refreshLibraryCache() {
    try {
      state.lessons = await Storage.getAllLessons();
      els.desktopLibBadge.textContent = String(state.lessons.length);
      els.libraryStorageInfo.textContent = `${state.lessons.length} ခု`;
      if (state.view === 'library') renderLibrary();
    } catch (err) {
      console.warn('Library read error:', err);
    }
  }

  function formatShortDate(ts) {
    if (!ts) return '';
    try {
      return new Date(ts).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return '';
    }
  }

  function renderLibrary() {
    const query = els.librarySearchInput.value.trim().toLowerCase();
    const filterMode = els.libraryModeFilter.value;

    const filtered = state.lessons.filter((item) => {
      if (filterMode !== 'all' && item.mode !== filterMode) return false;
      if (!query) return true;
      const hay = [
        item.structured?.title_plain,
        item.structured?.title_mm,
        item.sourceLabel,
        item.ttsScript
      ].join(' ').toLowerCase();
      return hay.includes(query);
    });

    els.libraryEmptyState.classList.toggle('hidden', filtered.length > 0);
    els.libraryGrid.innerHTML = '';

    filtered.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'lib-card';
      const titleMm = item.structured?.title_mm || item.structured?.title_plain || 'သင်ခန်းစာ';
      const titleJp = item.structured?.title_plain || '';
      const hasAudio = !!item.audioBlob;
      const sizeKB = item.audioBlob ? Math.round(item.audioBlob.size / 1024) : 0;

      card.innerHTML = `
        <div>
          <span class="meta-badge" style="margin-bottom:6px; display:inline-block;">${Gemini.escapeHtml(Gemini.MODE_LABELS[item.mode] || item.mode)}</span>
          <h3 class="lib-card-title">${Gemini.escapeHtml(titleMm)}</h3>
          ${titleJp ? `<p class="lib-card-jp">${Gemini.escapeHtml(titleJp)}</p>` : ''}
        </div>
        <div class="lib-card-meta">
          <span>${Gemini.escapeHtml(formatShortDate(item.createdAt))}</span>
          <span>•</span>
          <span>${Gemini.escapeHtml(item.sourceLabel || '')}</span>
          ${hasAudio ? `<span>• 🎧 ${sizeKB} KB</span>` : ''}
        </div>
        <div class="lib-card-actions">
          <button type="button" class="btn btn-primary btn-sm" style="flex:1" data-open-id="${item.id}">ဖွင့်ကြည့် / နားထောင်</button>
          <button type="button" class="btn btn-soft btn-sm" title="ခေါင်းစဉ်ပြင်" data-rename-id="${item.id}">✎</button>
          <button type="button" class="btn btn-danger btn-sm" title="ဖျက်မည်" data-del-id="${item.id}">🗑</button>
        </div>
      `;

      card.querySelector('[data-open-id]').addEventListener('click', () => {
        renderActiveLesson(item);
        if (item.audioBlob) {
          const isWav = item.audioMime === 'audio/wav';
          loadAudioIntoPlayer({
            blob: item.audioBlob,
            wavBlob: isWav ? item.audioBlob : null,
            mp3Blob: !isWav ? item.audioBlob : null,
            peaks: item.peaks || null
          });
        } else {
          loadAudioIntoPlayer({ blob: null });
        }
        switchView('studio', 'lesson');
      });

      card.querySelector('[data-rename-id]').addEventListener('click', async () => {
        const nextTitle = prompt('သင်ခန်းစာ ခေါင်းစဉ်အသစ် ရိုက်ထည့်ပါ:', titleMm);
        if (!nextTitle || !nextTitle.trim()) return;
        item.structured = item.structured || {};
        item.structured.title_mm = nextTitle.trim();
        await Storage.putLesson(item);
        if (state.activeLessonId === item.id) renderActiveLesson(item);
        await refreshLibraryCache();
        showToast('ခေါင်းစဉ် ပြောင်းလဲပြီးပါပြီ။', 'success');
      });

      card.querySelector('[data-del-id]').addEventListener('click', async () => {
        if (!confirm(`"${titleMm}" ကို Library ထဲမှ ဖျက်မှာ သေချာပါသလား?`)) return;
        await Storage.deleteLesson(item.id);
        await refreshLibraryCache();
        showToast('သင်ခန်းစာကို ဖျက်လိုက်ပါပြီ။', 'info');
      });

      els.libraryGrid.appendChild(card);
    });
  }

  // ---------------- Copy Utility ----------------
  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg, 'success');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(successMsg, 'success');
    }
  }

  // ---------------- Voice Preview & API Tools ----------------
  async function handlePreviewVoice() {
    const apiKey = els.apiKeyInput.value.trim();
    if (!apiKey) {
      showToast('API Key ကို အရင်ထည့်သွင်းပေးပါ။', 'error');
      return;
    }
    const ttsModel = els.ttsModelInput.value.trim() || 'gemini-3.8-flash-tts';
    const voiceName = els.voiceSelect.value || 'Sulafat';
    const autoFallback = els.autoFallbackCheckbox.checked;

    els.previewVoiceBtn.disabled = true;
    els.previewVoiceBtn.textContent = 'နမူနာထုတ်နေသည်...';
    try {
      const sample = 'こんにちは。一緒に 楽しく 日本語を 勉強しましょう。မင်္ဂလာပါ၊ ဂျပန်စာကို အတူတူ လေ့လာကြရအောင်နော်။';
      const res = await Gemini.generateTtsAudio({
        apiKey,
        ttsModel,
        voiceName,
        autoFallback,
        scriptText: sample
      });
      const wav = AudioEng.pcmToWavBlob(res.pcmBytes, res.sampleRate, 1, 16);
      const url = URL.createObjectURL(wav);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
      showToast(`${voiceName} (${res.usedModel}) အသံနမူနာ ဖွင့်ပြနေပါသည်။`, 'success');
    } catch (err) {
      showToast(`Voice Preview အမှား: ${err.message}`, 'error');
    } finally {
      els.previewVoiceBtn.disabled = false;
      els.previewVoiceBtn.textContent = 'အသံနမူနာ နားထောင်ရန်';
    }
  }

  // ---------------- Init Settings & Event Bindings ----------------
  function initSettings() {
    els.apiKeyInput.value = Storage.loadSetting('api_key', '');
    els.scriptModelInput.value = Storage.loadSetting('script_model', 'gemini-4-hydrogen');
    els.ttsModelInput.value = Storage.loadSetting('tts_model', 'gemini-3.8-flash-tts');
    els.voiceSelect.value = Storage.loadSetting('voice', 'Sulafat');
    els.autoFallbackCheckbox.checked = Storage.loadSetting('auto_fallback', '1') !== '0';
    els.speedSelect.value = Storage.loadSetting('speed', '1');
    els.miniSpeedBtn.textContent = `${els.speedSelect.value}x`;

    applyTheme(Storage.loadSetting('theme', 'light'));
    applyFontSize(Storage.loadSetting('font_size', '16'));
    applyFurigana(Storage.loadSetting('show_furigana', '1') !== '0');
    updateApiKeyStatus();
  }

  function bindEvents() {
    // Nav
    document.querySelectorAll('[data-nav-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.getAttribute('data-nav-view')));
    });
    document.querySelectorAll('[data-mobile-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-mobile-nav');
        if (target === 'create' || target === 'lesson') switchView('studio', target);
        else switchView(target);
      });
    });
    els.goSettingsBtn.addEventListener('click', () => switchView('settings'));

    // Output tabs
    document.querySelectorAll('[data-output-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchOutputTab(btn.getAttribute('data-output-tab')));
    });

    // Theme / Study controls
    els.themeToggleBtn.addEventListener('click', () => applyTheme(state.theme === 'dark' ? 'light' : 'dark'));
    els.furiganaToggleBtn.addEventListener('click', () => applyFurigana(!state.showFurigana));
    els.fontSizeSlider.addEventListener('input', (e) => applyFontSize(e.target.value));

    // PWA Install prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      els.installPwaBtn.classList.remove('hidden');
    });
    els.installPwaBtn.addEventListener('click', async () => {
      if (!state.deferredInstallPrompt) return;
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      els.installPwaBtn.classList.add('hidden');
    });

    // File / Camera / Drop / Paste
    els.dropZone.addEventListener('click', () => els.fileInput.click());
    els.dropZone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        els.fileInput.click();
      }
    });
    els.pickFilesBtn.addEventListener('click', () => els.fileInput.click());
    els.cameraBtn.addEventListener('click', () => els.cameraInput.click());
    els.fileInput.addEventListener('change', (e) => {
      handleIncomingFiles(e.target.files);
      e.target.value = '';
    });
    els.cameraInput.addEventListener('change', (e) => {
      handleIncomingFiles(e.target.files);
      e.target.value = '';
    });

    els.dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      els.dropZone.classList.add('active');
    });
    els.dropZone.addEventListener('dragleave', () => els.dropZone.classList.remove('active'));
    els.dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      els.dropZone.classList.remove('active');
      handleIncomingFiles(e.dataTransfer.files);
    });

    document.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      const imgs = [];
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) imgs.push(f);
        }
      }
      if (imgs.length > 0) handleIncomingFiles(imgs);
    });

    els.pasteBtn.addEventListener('click', async () => {
      if (navigator.clipboard && navigator.clipboard.read) {
        try {
          const items = await navigator.clipboard.read();
          const files = [];
          for (const item of items) {
            const imgType = item.types.find((t) => t.startsWith('image/'));
            if (imgType) {
              const blob = await item.getType(imgType);
              files.push(new File([blob], `pasted_${Date.now()}.png`, { type: imgType }));
            }
          }
          if (files.length > 0) {
            handleIncomingFiles(files);
          } else {
            showToast('Clipboard ထဲမှာ ပုံမတွေ့ပါ။', 'warn');
          }
        } catch {
          showToast('Ctrl+V နှိပ်ပြီး ပုံကူးထည့်နိုင်ပါသည်။', 'info');
        }
      } else {
        showToast('Ctrl+V နှိပ်ပြီး ပုံကူးထည့်နိုင်ပါသည်။', 'info');
      }
    });

    // PDF Picker toolbar
    els.pdfSelectClearBtn.addEventListener('click', () => {
      state.selectedPdfPages.clear();
      state.queue = state.queue.filter((q) => q.sourceType !== 'pdf-page');
      syncPdfThumbHighlights();
      updateQueueUI();
    });
    els.pdfCloseBtn.addEventListener('click', async () => {
      state.pdfRenderSeq++;
      await PdfEng.closePdf();
      state.selectedPdfPages.clear();
      state.queue = state.queue.filter((q) => q.sourceType !== 'pdf-page');
      els.pdfPickerSection.classList.add('hidden');
      els.pdfThumbGrid.innerHTML = '';
      updateQueueUI();
    });

    // Queue strip actions
    els.queueStrip.addEventListener('click', (e) => {
      const rem = e.target.closest('[data-remove-idx]');
      if (rem) {
        const idx = Number(rem.getAttribute('data-remove-idx'));
        const item = state.queue[idx];
        if (item && item.sourceType === 'pdf-page') {
          state.selectedPdfPages.delete(item.pageNum);
          syncPdfThumbHighlights();
        }
        state.queue.splice(idx, 1);
        updateQueueUI();
        return;
      }
      const left = e.target.closest('[data-move-left]');
      if (left) {
        const idx = Number(left.getAttribute('data-move-left'));
        if (idx > 0) {
          [state.queue[idx - 1], state.queue[idx]] = [state.queue[idx], state.queue[idx - 1]];
          updateQueueUI();
        }
        return;
      }
      const right = e.target.closest('[data-move-right]');
      if (right) {
        const idx = Number(right.getAttribute('data-move-right'));
        if (idx < state.queue.length - 1) {
          [state.queue[idx + 1], state.queue[idx]] = [state.queue[idx], state.queue[idx + 1]];
          updateQueueUI();
        }
      }
    });

    els.clearQueueBtn.addEventListener('click', () => {
      state.queue = [];
      state.selectedPdfPages.clear();
      syncPdfThumbHighlights();
      updateQueueUI();
    });

    // Mode selector
    els.modeGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      state.mode = btn.getAttribute('data-mode');
      els.modeGrid.querySelectorAll('[data-mode]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
    });

    // Quick prompt chips
    document.querySelectorAll('.quick-prompt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        els.targetSectionInput.value = btn.getAttribute('data-prompt') || '';
        els.targetSectionInput.focus();
      });
    });

    // Generate / Cancel / Regenerate
    els.generateBtn.addEventListener('click', handleGenerateLesson);
    els.cancelGenBtn.addEventListener('click', () => {
      if (state.abortController) state.abortController.abort();
    });
    els.regenerateAudioBtn.addEventListener('click', handleRegenerateAudio);

    // Copy buttons
    els.scriptOutput.addEventListener('input', updateScriptCharHint);
    els.copyScriptBtn.addEventListener('click', () => copyText(els.scriptOutput.value, 'TTS Script ကို ကူးယူပြီးပါပြီ။'));
    els.copyLessonBtn.addEventListener('click', () => {
      if (!state.activeLesson) return;
      const d = state.activeLesson.structured || {};
      const lines = [d.title_plain, d.title_mm, ''];
      (d.cards || []).forEach((c, i) => {
        const plainJp = String(c.kanji_ruby || '').replace(/<rt>.*?<\/rt>/gi, '').replace(/<[^>]+>/g, '');
        lines.push(`[${i + 1}] ${plainJp}`);
        if (c.hiragana) lines.push(c.hiragana);
        if (c.summary_mm) lines.push(`→ ${c.summary_mm}`);
        lines.push('');
      });
      copyText(lines.join('\n'), 'သင်ခန်းစာအားလုံးကို ကူးယူပြီးပါပြီ။');
    });

    // Audio player
    els.playPauseBtn.addEventListener('click', togglePlay);
    els.miniPlayPauseBtn.addEventListener('click', togglePlay);
    els.miniInfoTap.addEventListener('click', () => switchView('studio', 'lesson'));
    els.miniSpeedBtn.addEventListener('click', cycleSpeed);

    els.rewindBtn.addEventListener('click', () => {
      els.lessonAudio.currentTime = Math.max(0, els.lessonAudio.currentTime - 5);
      renderWaveform();
    });
    els.forwardBtn.addEventListener('click', () => {
      els.lessonAudio.currentTime = Math.min(els.lessonAudio.duration || 0, els.lessonAudio.currentTime + 10);
      renderWaveform();
    });
    els.speedSelect.addEventListener('change', (e) => {
      const rate = parseFloat(e.target.value || '1');
      els.lessonAudio.playbackRate = rate;
      els.miniSpeedBtn.textContent = `${rate}x`;
      Storage.saveSetting('speed', String(rate));
    });

    els.downloadWavBtn.addEventListener('click', () => {
      if (!state.wavBlob) return;
      const base = AudioEng.sanitizeFilename(state.activeLesson?.structured?.title_plain || 'sensei_lesson');
      AudioEng.triggerDownload(state.wavBlob, `${base}.wav`);
    });
    els.downloadMp3Btn.addEventListener('click', () => {
      if (!state.mp3Blob) return;
      const base = AudioEng.sanitizeFilename(state.activeLesson?.structured?.title_plain || 'sensei_lesson');
      AudioEng.triggerDownload(state.mp3Blob, `${base}.mp3`);
    });

    // Audio events
    els.lessonAudio.addEventListener('play', () => updatePlayButtons(true));
    els.lessonAudio.addEventListener('pause', () => updatePlayButtons(false));
    els.lessonAudio.addEventListener('ended', () => updatePlayButtons(false));
    els.lessonAudio.addEventListener('loadedmetadata', () => {
      const dur = els.lessonAudio.duration || 0;
      els.durationLabel.textContent = AudioEng.formatTime(dur);
      els.miniTime.textContent = `${AudioEng.formatTime(els.lessonAudio.currentTime)} / ${AudioEng.formatTime(dur)}`;
      renderWaveform();
    });
    els.lessonAudio.addEventListener('timeupdate', () => {
      const cur = els.lessonAudio.currentTime || 0;
      const dur = els.lessonAudio.duration || 0;
      els.currentTimeLabel.textContent = AudioEng.formatTime(cur);
      els.miniTime.textContent = `${AudioEng.formatTime(cur)} / ${AudioEng.formatTime(dur)}`;
      els.miniProgressFill.style.width = dur > 0 ? `${(cur / dur) * 100}%` : '0%';
      renderWaveform();
    });

    // Waveform scrubbing (mouse + touch)
    els.waveformWrap.addEventListener('pointerdown', (e) => {
      if (!els.lessonAudio.duration) return;
      state.isSeekingWaveform = true;
      els.waveformWrap.setPointerCapture(e.pointerId);
      seekFromPointer(e.clientX);
    });
    els.waveformWrap.addEventListener('pointermove', (e) => {
      const rect = els.waveformCanvas.getBoundingClientRect();
      state.hoverRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      if (state.isSeekingWaveform) seekFromPointer(e.clientX);
      else renderWaveform();
    });
    els.waveformWrap.addEventListener('pointerup', () => { state.isSeekingWaveform = false; });
    els.waveformWrap.addEventListener('pointerleave', () => {
      state.hoverRatio = null;
      state.isSeekingWaveform = false;
      renderWaveform();
    });

    window.addEventListener('resize', () => renderWaveform());

    // Keyboard shortcuts (ignore when typing in inputs)
    document.addEventListener('keydown', (e) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (!els.lessonAudio.src) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowLeft') {
        els.lessonAudio.currentTime = Math.max(0, els.lessonAudio.currentTime - 5);
      } else if (e.code === 'ArrowRight') {
        els.lessonAudio.currentTime = Math.min(els.lessonAudio.duration || 0, els.lessonAudio.currentTime + 10);
      }
    });

    // Library filters
    els.librarySearchInput.addEventListener('input', renderLibrary);
    els.libraryModeFilter.addEventListener('change', renderLibrary);

    // Settings
    els.apiKeyInput.addEventListener('input', (e) => {
      Storage.saveSetting('api_key', e.target.value.trim());
      updateApiKeyStatus();
    });
    els.toggleKeyBtn.addEventListener('click', () => {
      els.apiKeyInput.type = els.apiKeyInput.type === 'password' ? 'text' : 'password';
    });
    els.scriptModelInput.addEventListener('input', (e) => Storage.saveSetting('script_model', e.target.value.trim()));
    els.ttsModelInput.addEventListener('input', (e) => Storage.saveSetting('tts_model', e.target.value.trim()));
    els.voiceSelect.addEventListener('change', (e) => Storage.saveSetting('voice', e.target.value));
    els.autoFallbackCheckbox.addEventListener('change', (e) => Storage.saveSetting('auto_fallback', e.target.checked ? '1' : '0'));
    els.previewVoiceBtn.addEventListener('click', handlePreviewVoice);

    els.testApiKeyBtn.addEventListener('click', async () => {
      const key = els.apiKeyInput.value.trim();
      if (!key) {
        showToast('API Key အရင်ထည့်ပါ။', 'error');
        return;
      }
      els.testApiKeyBtn.disabled = true;
      els.apiTestResult.textContent = 'စမ်းသပ်နေပါသည်...';
      try {
        const res = await Gemini.testApiKey(key);
        els.apiTestResult.textContent = `✓ API Key အဆင်ပြေပါသည် — Gemini models ${res.count} ခုတွေ့ရှိသည် (${res.hasTts ? 'TTS Ready' : 'TTS Model မတွေ့ပါ'})`;
        els.apiTestResult.style.color = 'var(--accent-emerald)';
        showToast('API Key စစ်ဆေးမှု အောင်မြင်ပါသည်။', 'success');
      } catch (err) {
        els.apiTestResult.textContent = `✕ ${err.message}`;
        els.apiTestResult.style.color = 'var(--accent-vermilion)';
        showToast(err.message, 'error');
      } finally {
        els.testApiKeyBtn.disabled = false;
      }
    });

    els.fetchModelsBtn.addEventListener('click', async () => {
      const key = els.apiKeyInput.value.trim();
      if (!key) {
        showToast('API Key အရင်ထည့်ပါ။', 'error');
        return;
      }
      els.fetchModelsBtn.disabled = true;
      try {
        const models = await Gemini.fetchAvailableModels(key);
        els.modelsChipList.innerHTML = '';
        models.forEach((m) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'chip';
          btn.textContent = m.id;
          btn.title = m.id.includes('tts') ? 'TTS Model အဖြစ် သုံးရန် နှိပ်ပါ' : 'Script Model အဖြစ် သုံးရန် နှိပ်ပါ';
          btn.addEventListener('click', () => {
            if (m.id.includes('tts')) {
              els.ttsModelInput.value = m.id;
              Storage.saveSetting('tts_model', m.id);
              showToast(`TTS Model ကို ${m.id} ပြောင်းလိုက်ပါပြီ။`, 'success');
            } else {
              els.scriptModelInput.value = m.id;
              Storage.saveSetting('script_model', m.id);
              showToast(`Script Model ကို ${m.id} ပြောင်းလိုက်ပါပြီ။`, 'success');
            }
          });
          els.modelsChipList.appendChild(btn);
        });
        els.modelsListBox.classList.remove('hidden');
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        els.fetchModelsBtn.disabled = false;
      }
    });

    // Backup Export / Import
    els.exportBackupBtn.addEventListener('click', async () => {
      try {
        const count = await Storage.exportBackup();
        showToast(`Backup export ပြီးပါပြီ (သင်ခန်းစာ ${count} ခု)။`, 'success');
      } catch (err) {
        showToast(`Export အမှား: ${err.message}`, 'error');
      }
    });
    els.importBackupBtn.addEventListener('click', () => els.importBackupInput.click());
    els.importBackupInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        const count = await Storage.importBackup(file);
        initSettings();
        await refreshLibraryCache();
        showToast(`Backup import ပြီးပါပြီ (သင်ခန်းစာ ${count} ခု)။`, 'success');
      } catch (err) {
        showToast(`Import အမှား: ${err.message}`, 'error');
      }
    });
  }

  // Boot
  async function boot() {
    initSettings();
    bindEvents();
    renderWaveform();
    await refreshLibraryCache();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
