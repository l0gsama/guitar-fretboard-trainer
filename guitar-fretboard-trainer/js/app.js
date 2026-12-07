(function () {
  'use strict';

  var T = window.Theory;
  var D = window.AppData;

  var LABEL_MODES = ['name', 'solfege', 'degree'];
  var LABEL_TEXT = { name: '音名', solfege: '唱名', degree: '音级' };
  var STYLE_ORDER = ['blues', 'rock', 'jazz', 'mathrock', 'prog', 'funk'];
  var CHORD_COLORS = ['#79a8ff', '#ffad66', '#54d6b4', '#c792ff', '#ff7fa8', '#ffd166'];
  var POSITION_STEPS = [0, 3, 5, 7, 9, 12];

  var state = {
    styleId: 'blues',
    rootPc: 9,
    scaleId: 'minorBlues',
    labelMode: 'name',
    fretRange: 15,
    progressionIndex: 0,
    chordIndex: 0,
    fretView: 'scale',
    progressionPosition: 5,
    inspected: null,
    volume: 80
  };

  var model = null;
  var refs = {};
  var audioCtx = null;
  var audioMaster = null;
  var audioNodes = [];
  var audioToken = 0;
  var playbackMode = null;
  var playbackTimers = [];
  var toastTimer = null;

  var ROLE_BY_DEGREE = {
    '1': '根音',
    '2': '二音',
    'b2': '♭二音',
    '3': '三音',
    'b3': '小三度',
    '4': '四音',
    '5': '五音',
    'b5': '减五度',
    '6': '六音',
    'b6': '♭六音',
    '7': '七音',
    'b7': '小七度',
    '9': '九音',
    'b9': '♭九音',
    '#9': '♯九音',
    '11': '十一音',
    '#11': '♯十一音',
    '13': '十三音'
  };

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  function init() {
    refs = {
      styleGrid: document.getElementById('styleGrid'),
      rootGrid: document.getElementById('rootGrid'),
      scaleSelect: document.getElementById('scaleSelect'),
      scaleHint: document.getElementById('scaleHint'),
      fretRange: document.getElementById('fretRange'),
      labelMode: document.getElementById('labelMode'),
      scaleKicker: document.getElementById('scaleKicker'),
      scaleTitle: document.getElementById('scaleTitle'),
      scaleMeta: document.getElementById('scaleMeta'),
      playScale: document.getElementById('playScale'),
      fretViewTabs: document.getElementById('fretViewTabs'),
      positionBar: document.getElementById('positionBar'),
      positionButtons: document.getElementById('positionButtons'),
      positionSummary: document.getElementById('positionSummary'),
      scaleLegend: document.getElementById('scaleLegend'),
      progressionLegend: document.getElementById('progressionLegend'),
      fretboardWrap: document.getElementById('fretboardWrap'),
      noteInspector: document.getElementById('noteInspector'),
      scaleFormula: document.getElementById('scaleFormula'),
      scaleCharacter: document.getElementById('scaleCharacter'),
      scaleDesc: document.getElementById('scaleDesc'),
      scaleTip: document.getElementById('scaleTip'),
      rootAnchors: document.getElementById('rootAnchors'),
      spellingNote: document.getElementById('spellingNote'),
      progressionTabs: document.getElementById('progressionTabs'),
      progressionMeta: document.getElementById('progressionMeta'),
      chordGrid: document.getElementById('chordGrid'),
      chordDetail: document.getElementById('chordDetail'),
      playChord: document.getElementById('playChord'),
      helpBtn: document.getElementById('helpBtn'),
      helpDialog: document.getElementById('helpDialog'),
      closeHelp: document.getElementById('closeHelp'),
      footerRange: document.getElementById('footerRange'),
      volumeRange: document.getElementById('volumeRange'),
      volumeValue: document.getElementById('volumeValue'),
      toast: document.getElementById('toast')
    };

    state.volume = readSavedVolume();
    refs.volumeRange.value = String(state.volume);
    refs.volumeValue.textContent = String(state.volume);
    updateVolumeUI();

    bindEvents();
    renderAll();
  }

  function bindEvents() {
    refs.styleGrid.addEventListener('click', function (event) {
      var card = event.target.closest('[data-style]');
      if (card) selectStyle(card.getAttribute('data-style'));
    });

    refs.rootGrid.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-root]');
      if (btn) selectRoot(parseInt(btn.getAttribute('data-root'), 10));
    });

    refs.scaleSelect.addEventListener('change', function () {
      stopPlayback();
      state.scaleId = refs.scaleSelect.value;
      state.inspected = null;
      renderAll();
    });

    refs.fretRange.addEventListener('change', function () {
      stopPlayback();
      state.fretRange = parseInt(refs.fretRange.value, 10) || 15;
      state.inspected = null;
      renderAll();
    });

    refs.labelMode.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-label-mode]');
      if (btn) setLabelMode(btn.getAttribute('data-label-mode'));
    });

    refs.fretViewTabs.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-fret-view]');
      if (btn) setFretView(btn.getAttribute('data-fret-view'));
    });

    refs.positionButtons.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-position]');
      if (!btn) return;
      setProgressionPosition(parseInt(btn.getAttribute('data-position'), 10));
    });

    refs.progressionLegend.addEventListener('click', function (event) {
      var chip = event.target.closest('[data-legend-chord]');
      if (!chip) return;
      selectChord(parseInt(chip.getAttribute('data-legend-chord'), 10));
    });

    refs.progressionTabs.addEventListener('click', function (event) {
      var tab = event.target.closest('[data-progression]');
      if (!tab) return;
      stopPlayback();
      state.progressionIndex = parseInt(tab.getAttribute('data-progression'), 10) || 0;
      state.chordIndex = 0;
      state.inspected = null;
      renderAll();
    });

    refs.chordGrid.addEventListener('click', function (event) {
      var card = event.target.closest('[data-chord]');
      if (!card) return;
      selectChord(parseInt(card.getAttribute('data-chord'), 10));
    });

    refs.fretboardWrap.addEventListener('click', function (event) {
      var target = event.target.closest('[data-string][data-fret]');
      if (!target) return;
      inspectPosition(
        parseInt(target.getAttribute('data-string'), 10),
        parseInt(target.getAttribute('data-fret'), 10)
      );
    });

    refs.fretboardWrap.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      var target = event.target.closest('[data-string][data-fret]');
      if (!target) return;
      event.preventDefault();
      inspectPosition(
        parseInt(target.getAttribute('data-string'), 10),
        parseInt(target.getAttribute('data-fret'), 10)
      );
    });

    refs.playScale.addEventListener('click', playScale);
    refs.playChord.addEventListener('click', playSelectedChord);

    refs.volumeRange.addEventListener('input', function () {
      state.volume = parseInt(refs.volumeRange.value, 10) || 0;
      updateVolumeUI();
      setMasterVolume();
    });

    refs.volumeRange.addEventListener('change', function () {
      saveVolume(state.volume);
      playVolumeTest();
    });

    refs.helpBtn.addEventListener('click', function () {
      if (typeof refs.helpDialog.showModal === 'function') {
        refs.helpDialog.showModal();
      } else {
        refs.helpDialog.setAttribute('open', '');
      }
    });

    refs.closeHelp.addEventListener('click', closeHelp);

    refs.helpDialog.addEventListener('click', function (event) {
      if (event.target === refs.helpDialog) closeHelp();
    });

    document.addEventListener('keydown', function (event) {
      var tag = event.target && event.target.tagName;
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (typing || refs.helpDialog.open) return;

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        var index = LABEL_MODES.indexOf(state.labelMode);
        setLabelMode(LABEL_MODES[(index + 1) % LABEL_MODES.length]);
      } else if (/^[1-6]$/.test(event.key)) {
        event.preventDefault();
        selectStyle(STYLE_ORDER[parseInt(event.key, 10) - 1]);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* State changes                                                       */
  /* ------------------------------------------------------------------ */

  function selectStyle(styleId) {
    var style = D.STYLES[styleId];
    if (!style) return;
    stopPlayback();
    state.styleId = styleId;
    state.scaleId = style.defaultScale;
    state.progressionIndex = 0;
    state.chordIndex = 0;
    state.inspected = null;
    renderAll();
  }

  function selectRoot(rootPc) {
    if (!Number.isFinite(rootPc) || rootPc < 0 || rootPc > 11) return;
    stopPlayback();
    state.rootPc = rootPc;
    state.inspected = null;
    renderAll();
  }

  function selectChord(chordIndex) {
    if (!model || chordIndex === state.chordIndex) return;
    if (chordIndex < 0 || chordIndex >= model.chords.length) return;
    stopPlayback();
    state.chordIndex = chordIndex;
    state.inspected = null;
    model = computeModel();
    renderChordGrid();
    renderChordDetail();
    renderFretboard();
    renderProgressionLegend();
    renderInspector();
  }

  function setLabelMode(mode) {
    if (LABEL_MODES.indexOf(mode) === -1) return;
    state.labelMode = mode;
    Array.prototype.forEach.call(refs.labelMode.querySelectorAll('[data-label-mode]'), function (btn) {
      var active = btn.getAttribute('data-label-mode') === mode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (model) {
      renderFretboard();
      renderInspector();
    }
  }

  function setFretView(view) {
    if (view !== 'scale' && view !== 'progression') return;
    if (state.fretView === view) return;
    stopPlayback();
    state.fretView = view;
    state.inspected = null;
    renderAll();
    if (view === 'progression') requestAnimationFrame(centerFretboardOnPosition);
  }

  function setProgressionPosition(position) {
    if (!Number.isFinite(position)) return;
    if (position < 0) position = 0;
    if (position > state.fretRange) position = state.fretRange;
    if (state.progressionPosition === position) return;
    stopPlayback();
    state.progressionPosition = position;
    state.inspected = null;
    renderAll();
    requestAnimationFrame(centerFretboardOnPosition);
  }

  function centerFretboardOnPosition() {
    if (state.fretView !== 'progression') return;
    var wrap = refs.fretboardWrap;
    var svg = wrap.querySelector('.fretboard-svg');
    if (!svg || wrap.scrollWidth <= wrap.clientWidth + 2) return;
    var renderedWidth = svg.getBoundingClientRect().width;
    var scale = renderedWidth / FB.width;
    var nutX = FB.openLeft + FB.openWidth;
    var boardWidth = FB.width - 32 - nutX;
    var fretWidth = boardWidth / state.fretRange;
    var position = state.progressionPosition;
    var boardX = position === 0 ? FB.openLeft + FB.openWidth / 2 : nutX + (position - 0.5) * fretWidth;
    var target = boardX * scale - wrap.clientWidth / 2;
    wrap.scrollLeft = Math.max(0, Math.min(wrap.scrollWidth - wrap.clientWidth, target));
  }

  function positionLabel(position) {
    if (position === 0) return '开放把位';
    return position + ' 品把位';
  }

  /* ------------------------------------------------------------------ */
  /* Model                                                               */
  /* ------------------------------------------------------------------ */

  function computeModel() {
    var style = D.STYLES[state.styleId] || D.STYLES.blues;
    var scaleDef = D.SCALES[state.scaleId] || D.SCALES[style.defaultScale];

    var spelling = T.chooseRootSpelling(state.rootPc, scaleDef);
    var rootName = spelling.name;
    var scale = T.buildScale(state.rootPc, rootName, scaleDef);
    var scaleByPc = new Map();
    scale.forEach(function (note) {
      if (!scaleByPc.has(note.pc)) scaleByPc.set(note.pc, note);
    });

    var progression = style.progressions[state.progressionIndex] || style.progressions[0];
    var chords = progression.chords.map(function (entry) {
      return T.buildChord(state.rootPc, rootName, entry.degree, entry.quality, D.CHORDS);
    });

    var chordIndex = Math.min(Math.max(state.chordIndex, 0), chords.length - 1);
    state.chordIndex = chordIndex;

    var chord = chords[chordIndex];
    var chordByPc = new Map();
    chord.tones.forEach(function (tone) {
      if (!chordByPc.has(tone.pc)) chordByPc.set(tone.pc, tone);
    });

    return {
      style: style,
      scaleDef: scaleDef,
      spelling: spelling,
      rootName: rootName,
      rootPc: state.rootPc,
      scale: scale,
      scaleByPc: scaleByPc,
      progression: progression,
      chords: chords,
      chord: chord,
      chordByPc: chordByPc
    };
  }

  /* ------------------------------------------------------------------ */
  /* Full render                                                         */
  /* ------------------------------------------------------------------ */

  function scaleDisplayName() {
    var name = model.scaleDef.name;
    return /音阶$/.test(name) ? name : name + '音阶';
  }

  function renderAll() {
    model = computeModel();
    applyAccent(model.style);
    document.title = model.rootName + ' ' + scaleDisplayName() +
      (state.fretView === 'progression' ? ' · 进行把位' : '') + ' · 指板地图';

    refs.scaleSelect.innerHTML = model.style.scales.map(function (id) {
      var scale = D.SCALES[id];
      if (!scale) return '';
      var selected = id === model.scaleDef.id ? ' selected' : '';
      return '<option value="' + esc(id) + '"' + selected + '>' + esc(scale.name) + ' · ' + esc(scale.en) + '</option>';
    }).join('');

    refs.fretRange.value = String(state.fretRange);
    if (refs.footerRange) refs.footerRange.textContent = '0–' + state.fretRange + ' 品';

    renderHeader();
    renderStyleGrid();
    renderRootGrid();
    renderScaleHint();
    renderScalePanel();
    renderProgressionTabs();
    renderChordGrid();
    renderChordDetail();
    renderFretViewControls();
    renderFretboard();
    renderProgressionLegend();
    renderInspector();
    renderLabelButtons();
  }

  function applyAccent(style) {
    var root = document.documentElement;
    root.style.setProperty('--accent', style.accent);
    root.style.setProperty('--accent-soft', hexToRgba(style.accent, 0.16));
    root.style.setProperty('--accent-faint', hexToRgba(style.accent, 0.07));
  }

  function renderHeader() {
    if (state.fretView === 'progression') {
      var symbols = uniqueProgressionSymbols();
      refs.scaleKicker.textContent = 'PROGRESSION · ' + symbols.join(' / ');
      refs.scaleTitle.innerHTML =
        esc(model.rootName) + ' <span class="title-accent">' + esc(model.scaleDef.name) +
        '</span> · 进行把位';
      refs.scaleMeta.textContent =
        model.progression.name + ' · ' + positionLabel(state.progressionPosition) +
        ' · ' + symbols.length + ' 个和弦';
      return;
    }
    refs.scaleKicker.textContent = model.style.en + ' · ' + model.scaleDef.en.toUpperCase();
    refs.scaleTitle.innerHTML =
      esc(model.rootName) + ' <span class="title-accent">' + esc(model.scaleDef.name) + '</span>' +
      (/音阶$/.test(model.scaleDef.name) ? '' : '音阶');
    refs.scaleMeta.textContent =
      model.scale.length + ' 个音 · ' +
      model.scale.map(function (note) { return note.degreeLabel; }).join(' ') +
      ' · 指板 0–' + state.fretRange + ' 品';
  }

  function renderStyleGrid() {
    refs.styleGrid.innerHTML = STYLE_ORDER.map(function (id, index) {
      var style = D.STYLES[id];
      if (!style) return '';
      var active = id === state.styleId;
      return '' +
        '<button type="button" class="style-card' + (active ? ' active' : '') + '"' +
        ' data-style="' + esc(id) + '" style="--card-accent:' + esc(style.accent) + '"' +
        ' aria-pressed="' + (active ? 'true' : 'false') + '">' +
          '<span class="style-top">' +
            '<span class="style-index">' + String(index + 1).padStart(2, '0') + '</span>' +
            '<span class="style-en">' + esc(style.en) + '</span>' +
          '</span>' +
          '<span class="style-name">' + esc(style.name) + '</span>' +
          '<span class="style-tagline">' + esc(style.tagline) + '</span>' +
          '<span class="style-signature">' + esc(style.signature) + '</span>' +
          '<span class="style-key">快捷键 ' + (index + 1) + '</span>' +
        '</button>';
    }).join('');
  }

  function renderRootGrid() {
    refs.rootGrid.innerHTML = Array.from({ length: 12 }, function (_, pc) {
      var spelling = T.chooseRootSpelling(pc, model.scaleDef);
      var alt = spelling.alternatives[0] || '';
      var active = pc === state.rootPc;
      return '' +
        '<button type="button" class="root-btn' + (active ? ' active' : '') + '"' +
        ' data-root="' + pc + '" aria-pressed="' + (active ? 'true' : 'false') + '"' +
        ' aria-label="主音 ' + esc(spelling.name) + (alt ? ' 或 ' + esc(alt) : '') + '">' +
          '<span class="root-primary">' + esc(spelling.name) + '</span>' +
          '<span class="root-alt">' + (alt ? '/' + esc(alt) : '&nbsp;') + '</span>' +
        '</button>';
    }).join('');
  }

  function renderScaleHint() {
    var characters = model.scaleDef.character
      .map(function (degree) { return T.prettyDegree(degree); })
      .join(' ');
    refs.scaleHint.innerHTML =
      '<span class="hint-count">' + model.scale.length + ' 音</span>' +
      '<span class="hint-sep"></span>' +
      '<span>色彩音 <b>' + esc(characters) + '</b></span>';
  }

  function renderLabelButtons() {
    Array.prototype.forEach.call(refs.labelMode.querySelectorAll('[data-label-mode]'), function (btn) {
      var active = btn.getAttribute('data-label-mode') === state.labelMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  /* ------------------------------------------------------------------ */
  /* Scale side panel                                                    */
  /* ------------------------------------------------------------------ */

  function renderScalePanel() {
    refs.scaleFormula.innerHTML = model.scale.map(function (note) {
      var root = note.pc === model.rootPc;
      return '' +
        '<div class="formula-item' + (root ? ' root' : '') + '">' +
          '<span class="formula-note">' + esc(note.name) + '</span>' +
          '<span class="formula-degree">' + esc(note.degreeLabel) + '</span>' +
        '</div>';
    }).join('');

    refs.scaleCharacter.innerHTML = model.scaleDef.character.map(function (degree) {
      var note = model.scale.find(function (item) { return item.degree === degree; });
      if (!note) return '';
      return '<span class="chip character-chip"><b>' + esc(note.degreeLabel) + '</b>' + esc(note.name) + '</span>';
    }).join('');

    refs.scaleDesc.textContent = model.scaleDef.desc;
    refs.scaleTip.textContent = model.style.tip;

    refs.rootAnchors.innerHTML = [0, 1, 2].map(function (stringIndex) {
      var frets = T.rootFretsOnString(stringIndex, model.rootPc, state.fretRange);
      var text = frets.length
        ? frets.map(function (fret) { return fret === 0 ? '空弦' : fret + ' 品'; }).join(' / ')
        : '—';
      return '<span class="anchor-row"><b>' + T.TUNING[stringIndex].number + ' 弦</b><em>' + esc(text) + '</em></span>';
    }).join('');

    if (model.spelling.alternatives.length) {
      refs.spellingNote.textContent =
        '等音选择：' + model.spelling.name + '（也可写作 ' + model.spelling.alternatives.join(' / ') +
        '，当前写法让音阶升降号更少）。';
    } else {
      refs.spellingNote.textContent = '主音为自然音，无需等音选择。';
    }
  }

  /* ------------------------------------------------------------------ */
  /* Fretboard                                                           */
  /* ------------------------------------------------------------------ */

  var FB = {
    width: 1240,
    height: 330,
    openLeft: 96,
    openWidth: 58,
    boardTop: 32,
    boardBottom: 272,
    stringTop: 58,
    stringGap: 36,
    fretNumberY: 300
  };

  function renderFretboard() {
    var maxFret = state.fretRange;
    var nutX = FB.openLeft + FB.openWidth;
    var boardRight = FB.width - 32;
    var boardWidth = boardRight - nutX;
    var fretWidth = boardWidth / maxFret;
    var openCenter = FB.openLeft + FB.openWidth / 2;
    var stringY = function (row) { return FB.stringTop + row * FB.stringGap; };
    var midY = (FB.stringTop + stringY(5)) / 2;

    var parts = [];
    var boardLabel = state.fretView === 'progression'
      ? model.rootName + ' ' + model.progression.name + ' 和弦把位图'
      : model.rootName + ' ' + scaleDisplayName() + '指板图';
    parts.push('<svg class="fretboard-svg" viewBox="0 0 ' + FB.width + ' ' + FB.height + '" role="img" aria-label="' +
      esc(boardLabel) + '">');

    parts.push('<defs>' +
      '<linearGradient id="boardGradient" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="rgba(255,255,255,0.045)"></stop>' +
        '<stop offset="100%" stop-color="rgba(255,255,255,0.012)"></stop>' +
      '</linearGradient>' +
      '</defs>');

    parts.push('<rect class="board-bg" x="' + nutX + '" y="' + FB.boardTop + '" width="' + boardWidth + '" height="' + (FB.boardBottom - FB.boardTop) + '" rx="8"></rect>');
    parts.push('<rect class="open-bg" x="' + FB.openLeft + '" y="' + FB.boardTop + '" width="' + FB.openWidth + '" height="' + (FB.boardBottom - FB.boardTop) + '" rx="8"></rect>');

    [3, 5, 7, 9, 15, 17, 19, 21].forEach(function (fret) {
      if (fret > maxFret) return;
      var x = nutX + (fret - 0.5) * fretWidth;
      parts.push('<circle class="inlay" cx="' + x + '" cy="' + midY + '" r="3.2"></circle>');
    });
    if (maxFret >= 12) {
      var x12 = nutX + 11.5 * fretWidth;
      parts.push('<circle class="inlay" cx="' + x12 + '" cy="' + (midY - 13) + '" r="3.2"></circle>');
      parts.push('<circle class="inlay" cx="' + x12 + '" cy="' + (midY + 13) + '" r="3.2"></circle>');
    }

    for (var fret = 1; fret <= maxFret; fret += 1) {
      var fx = nutX + fret * fretWidth;
      parts.push('<line class="fret-wire" x1="' + fx + '" y1="' + FB.boardTop + '" x2="' + fx + '" y2="' + FB.boardBottom + '"></line>');
    }

    for (var row = 0; row < 6; row += 1) {
      var sy = stringY(row);
      var width = [4.2, 3.7, 3.1, 2.5, 1.9, 1.4][row];
      parts.push('<line class="string-line" x1="' + FB.openLeft + '" y1="' + sy + '" x2="' + boardRight + '" y2="' + sy + '" stroke-width="' + width + '"></line>');
    }

    parts.push('<line class="nut" x1="' + nutX + '" y1="' + (FB.boardTop - 1) + '" x2="' + nutX + '" y2="' + (FB.boardBottom + 1) + '"></line>');

    for (var r = 0; r < 6; r += 1) {
      var sIndex = 5 - r;
      var tuning = T.TUNING[sIndex];
      var labelY = stringY(r) + 4;
      parts.push('<text class="tuning-number" x="58" y="' + labelY + '" text-anchor="middle">' + tuning.number + '</text>');
      parts.push('<text class="tuning-name" x="84" y="' + labelY + '" text-anchor="end">' + esc(tuning.name) + '</text>');
    }

    parts.push('<text class="open-label" x="' + openCenter + '" y="22" text-anchor="middle">0</text>');

    for (var f = 1; f <= maxFret; f += 1) {
      var nx = nutX + (f - 0.5) * fretWidth;
      var hot = f === 12 ? ' hot' : '';
      parts.push('<text class="fret-number' + hot + '" x="' + nx + '" y="' + FB.fretNumberY + '" text-anchor="middle">' + f + '</text>');
    }

    // Invisible hit targets sit behind the visible dots so every fret can be inspected.
    for (var hr = 0; hr < 6; hr += 1) {
      var hsIndex = 5 - hr;
      var hy = stringY(hr);
      for (var hf = 0; hf <= maxFret; hf += 1) {
        var hx = hf === 0 ? openCenter : nutX + (hf - 0.5) * fretWidth;
        parts.push('<circle class="fret-hit" cx="' + hx + '" cy="' + hy + '" r="16.8" data-string="' + hsIndex + '" data-fret="' + hf + '"></circle>');
      }
    }

    if (state.fretView === 'progression') {
      renderProgressionLayer(parts, nutX, openCenter, fretWidth, stringY, maxFret);
    } else {
      for (var vr = 0; vr < 6; vr += 1) {
        var vsIndex = 5 - vr;
        var vy = stringY(vr);
        var vOpenPc = T.TUNING[vsIndex].pc;
        for (var vf = 0; vf <= maxFret; vf += 1) {
          var vx = vf === 0 ? openCenter : nutX + (vf - 0.5) * fretWidth;
          var pc = T.mod12(vOpenPc + vf);
          var scaleNote = model.scaleByPc.get(pc);
          var chordTone = model.chordByPc.get(pc);

          if (!scaleNote && !chordTone) continue;

          var isRoot = pc === model.rootPc && !!scaleNote;
          var isChord = !!chordTone;
          var isChordRoot = isChord && chordTone.degree === '1';
          var outside = !scaleNote;
          var main;
          var sub;

          if (state.labelMode === 'degree') {
            main = scaleNote ? scaleNote.degreeLabel : chordTone.degreeLabel;
            sub = scaleNote ? scaleNote.name : '和弦';
          } else {
            main = scaleNote
              ? (state.labelMode === 'solfege' ? scaleNote.solfege : scaleNote.name)
              : (state.labelMode === 'solfege' ? chordTone.solfege : chordTone.name);
            sub = scaleNote ? scaleNote.degreeLabel : chordTone.degreeLabel;
          }

          var classes = ['note-dot'];
          if (isRoot) classes.push('is-root');
          if (isChord) classes.push('is-chord');
          if (isChordRoot) classes.push('is-chord-root');
          if (outside) classes.push('is-outside');
          if (state.inspected && state.inspected.stringIndex === vsIndex && state.inspected.fret === vf) {
            classes.push('is-inspected');
          }

          var title = T.TUNING[vsIndex].number + ' 弦 ' + (vf === 0 ? '空弦' : vf + ' 品') + ' · ' +
            (scaleNote ? scaleNote.name + ' · 音级 ' + scaleNote.degreeLabel : chordTone.name + ' · 和弦音');

          parts.push('<g class="' + classes.join(' ') + '" data-string="' + vsIndex + '" data-fret="' + vf + '" data-pc="' + pc + '" tabindex="0" role="button" aria-label="' + esc(title) + '">');
          parts.push('<title>' + esc(title) + '</title>');
          if (state.inspected && state.inspected.stringIndex === vsIndex && state.inspected.fret === vf) {
            parts.push('<circle class="inspect-ring" cx="' + vx + '" cy="' + vy + '" r="19.6"></circle>');
          }
          if (isChord && !outside) {
            parts.push('<circle class="chord-ring' + (isChordRoot ? ' strong' : '') + '" cx="' + vx + '" cy="' + vy + '" r="' + (isChordRoot ? 19.2 : 17.4) + '"></circle>');
          }
          parts.push('<circle class="dot-body" cx="' + vx + '" cy="' + vy + '" r="15.2"></circle>');
          parts.push('<text class="dot-note" x="' + vx + '" y="' + (vy - 2) + '" text-anchor="middle">' + esc(main) + '</text>');
          parts.push('<text class="dot-degree" x="' + vx + '" y="' + (vy + 9.6) + '" text-anchor="middle">' + esc(sub) + '</text>');
          parts.push('</g>');
        }
      }
    }

    parts.push('</svg>');
    refs.fretboardWrap.innerHTML = parts.join('');
  }

  /* ------------------------------------------------------------------ */
  /* Inspector                                                           */
  /* ------------------------------------------------------------------ */

  function renderInspector() {
    if (!state.inspected) {
      refs.noteInspector.innerHTML =
        '<span class="inspector-icon" aria-hidden="true">◎</span>' +
        '<span class="inspector-text">点击指板上的任意音，查看它的音名、唱名、音级与和弦关系。</span>';
      return;
    }

    var stringIndex = state.inspected.stringIndex;
    var fret = state.inspected.fret;
    var tuning = T.TUNING[stringIndex];
    var pc = T.mod12(tuning.pc + fret);
    var midi = tuning.midi + fret;
    var scaleNote = model.scaleByPc.get(pc);
    var chordTone = state.fretView === 'progression' ? null : model.chordByPc.get(pc);
    var ownerChords = [];
    if (state.fretView === 'progression') {
      model.chords.forEach(function (progressionChord) {
        if (!progressionChord.pcsSet.has(pc)) return;
        if (!chordTone) {
          chordTone = progressionChord.tones.find(function (tone) { return tone.pc === pc; });
        }
        if (ownerChords.indexOf(progressionChord.symbol) === -1) ownerChords.push(progressionChord.symbol);
      });
    }
    var name = scaleNote ? scaleNote.name : chordTone ? chordTone.name : T.noteNameForPc(pc, 'sharp');
    var solfege = scaleNote ? scaleNote.solfege : chordTone ? chordTone.solfege : T.solfegeOfName(name);
    var degree = scaleNote ? scaleNote.degreeLabel : chordTone ? chordTone.degreeLabel : '—';
    var relation;

    if (state.fretView === 'progression') {
      if (ownerChords.length) {
        relation = '属于进行中的 ' + ownerChords.join(' / ') + (scaleNote ? '，也是当前音阶音' : '，不在当前音阶内');
      } else if (scaleNote) {
        relation = '当前音阶音，不在本进行的和弦内';
      } else {
        relation = '当前音阶与进行之外的音';
      }
    } else if (chordTone) {
      relation = '属于当前和弦 ' + model.chord.symbol + '（' + (ROLE_BY_DEGREE[chordTone.degree] || '和弦音') + '）';
      if (!scaleNote) relation += '，不在当前音阶内';
    } else if (scaleNote) {
      relation = '当前音阶音，不属于 ' + model.chord.symbol;
    } else {
      relation = '当前音阶与和弦之外的音';
    }

    refs.noteInspector.innerHTML =
      '<span class="inspector-note">' + esc(name) + '</span>' +
      '<span class="inspector-pos">' + tuning.number + ' 弦 · ' + (fret === 0 ? '空弦' : fret + ' 品') + '</span>' +
      '<span class="inspector-sep"></span>' +
      '<span class="inspector-fact">音名 <b>' + esc(name) + '</b></span>' +
      '<span class="inspector-fact">唱名 <b>' + esc(solfege) + '</b></span>' +
      '<span class="inspector-fact">音级 <b>' + esc(degree) + '</b></span>' +
      '<span class="inspector-fact">频率 <b>' + midiToFrequency(midi).toFixed(1) + ' Hz</b></span>' +
      '<span class="inspector-relation">' + esc(relation) + '</span>';
  }

  function inspectPosition(stringIndex, fret) {
    if (!Number.isFinite(stringIndex) || !Number.isFinite(fret)) return;
    state.inspected = { stringIndex: stringIndex, fret: fret };
    renderFretboard();
    renderInspector();
  }

  /* ------------------------------------------------------------------ */
  /* Harmony                                                             */
  /* ------------------------------------------------------------------ */

  function renderProgressionTabs() {
    refs.progressionTabs.innerHTML = model.style.progressions.map(function (progression, index) {
      var active = index === state.progressionIndex;
      return '' +
        '<button type="button" class="prog-tab' + (active ? ' active' : '') + '"' +
        ' data-progression="' + index + '" role="tab" aria-selected="' + (active ? 'true' : 'false') + '">' +
          '<span class="prog-name">' + esc(progression.name) + '</span>' +
          '<small>' + progression.chords.length + ' CHORDS</small>' +
        '</button>';
    }).join('');

    refs.progressionMeta.innerHTML =
      '<span class="prog-current">' + esc(model.progression.name) + '</span>' +
      '<span class="prog-desc">' + esc(model.progression.desc) + '</span>';
  }

  function renderChordGrid() {
    refs.chordGrid.innerHTML = model.chords.map(function (chord, index) {
      var active = index === state.chordIndex;
      var entry = model.progression.chords[index];
      return '' +
        '<button type="button" class="chord-card' + (active ? ' active' : '') + '"' +
        ' data-chord="' + index + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
          '<span class="chord-bar">' + String(index + 1).padStart(2, '0') + '</span>' +
          '<span class="chord-roman">' + esc(entry.roman) + '</span>' +
          '<span class="chord-symbol">' + esc(chord.symbol) + '</span>' +
          '<span class="chord-quality">' + esc(chord.quality.name) + '</span>' +
        '</button>';
    }).join('');
  }

  function renderChordDetail() {
    var chord = model.chord;
    var tones = chord.tones.map(function (tone) {
      return '' +
        '<span class="tone-chip' + (tone.degree === '1' ? ' root' : '') + '">' +
          '<span class="tone-name">' + esc(tone.name) + '</span>' +
          '<span class="tone-degree">' + esc(tone.degreeLabel) + '</span>' +
          '<span class="tone-role">' + esc(ROLE_BY_DEGREE[tone.degree] || '和弦音') + '</span>' +
        '</span>';
    }).join('');

    var voicings = getVoicings(chord);
    var voicingHtml = voicings.length
      ? voicings.map(function (voicing) {
          return '' +
            '<div class="voicing-card">' +
              renderMiniDiagram(voicing, chord) +
              '<span class="voicing-label">' +
                esc(T.TUNING[voicing.rootString].number + ' 弦根音 · ' +
                  (voicing.rootFret === 0 ? '空弦把位' : voicing.rootFret + ' 品')) +
              '</span>' +
            '</div>';
        }).join('')
      : '<p class="empty-state">当前品格范围内没有找到合适把位，试试扩大品格范围。</p>';

    refs.chordDetail.innerHTML = '' +
      '<div class="detail-head">' +
        '<div>' +
          '<p class="kicker">CHORD DETAIL</p>' +
          '<div class="detail-symbol">' + esc(chord.symbol) + '</div>' +
          '<p class="detail-context">' + esc(chord.quality.name) + ' · ' + esc(chord.degreeLabelPretty) + ' 级 · ' + esc(model.progression.name) + '</p>' +
        '</div>' +
        '<span class="detail-badge">' + esc(chord.quality.suffix) + '</span>' +
      '</div>' +
      '<div class="tone-chip-row">' + tones + '</div>' +
      '<div class="detail-formula"><span>和弦公式</span><b>' +
        esc(chord.quality.degrees.map(function (d) { return T.prettyDegree(d); }).join(' · ')) +
      '</b></div>' +
      '<p class="detail-desc">' + esc(chord.quality.desc) + '</p>' +
      '<div class="voicing-head"><h4>常见把位</h4><span>可移动指型</span></div>' +
      '<div class="voicing-grid">' + voicingHtml + '</div>' +
      '<p class="voicing-note">数字为实际品格 · × 表示不弹 · ○ 表示空弦</p>';
  }

  function getVoicings(chord) {
    var shapes = D.CHORD_SHAPES[chord.qualityId] || [];
    var voicings = T.generateVoicings(chord, shapes, state.fretRange);
    return voicings.slice(0, 3);
  }

  function choosePositionVoicing(voicings, position) {
    if (!voicings.length) return null;
    var best = voicings[0];
    var bestScore = Infinity;
    voicings.forEach(function (voicing) {
      var center = ((voicing.minFret || 0) + (voicing.maxFret || 0)) / 2;
      var span = (voicing.maxFret || 0) - (voicing.minFret || 0);
      var score = Math.abs(voicing.rootFret - position) +
        Math.abs(center - position) * 0.35 +
        span * 0.05;
      if (score < bestScore) {
        bestScore = score;
        best = voicing;
      }
    });
    return best;
  }

  function getProgressionVoicings() {
    var seen = Object.create(null);
    var items = [];
    model.chords.forEach(function (chord, chordIndex) {
      if (seen[chord.symbol]) return;
      seen[chord.symbol] = true;
      var shapes = D.CHORD_SHAPES[chord.qualityId] || [];
      var all = T.generateVoicings(chord, shapes, state.fretRange);
      var voicing = choosePositionVoicing(all, state.progressionPosition);
      if (!voicing) return;
      items.push({
        chord: chord,
        chordIndex: chordIndex,
        voicing: voicing,
        color: CHORD_COLORS[items.length % CHORD_COLORS.length]
      });
    });
    return items;
  }

  function uniqueProgressionSymbols() {
    var seen = Object.create(null);
    var symbols = [];
    model.chords.forEach(function (chord) {
      if (seen[chord.symbol]) return;
      seen[chord.symbol] = true;
      symbols.push(chord.symbol);
    });
    return symbols;
  }

  function renderFretViewControls() {
    var isProgression = state.fretView === 'progression';
    Array.prototype.forEach.call(refs.fretViewTabs.querySelectorAll('[data-fret-view]'), function (btn) {
      var active = btn.getAttribute('data-fret-view') === state.fretView;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    var panel = refs.fretboardWrap.closest('.fretboard-panel');
    if (panel) panel.classList.toggle('is-progression', isProgression);

    refs.positionBar.hidden = !isProgression;
    refs.progressionLegend.hidden = !isProgression;
    if (!isProgression) return;

    var steps = POSITION_STEPS.filter(function (step) { return step <= state.fretRange; });
    if (steps.indexOf(state.progressionPosition) === -1) {
      state.progressionPosition = steps[steps.length - 1];
    }
    refs.positionButtons.innerHTML = steps.map(function (step) {
      var active = step === state.progressionPosition;
      return '<button type="button" class="position-btn' + (active ? ' active' : '') + '"' +
        ' data-position="' + step + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        (step === 0 ? '开放' : step + ' 品') +
      '</button>';
    }).join('');

    var count = getProgressionVoicings().length;
    refs.positionSummary.textContent = positionLabel(state.progressionPosition) + ' · ' + count + ' 个和弦';
  }

  function renderProgressionLegend() {
    if (state.fretView !== 'progression') {
      refs.progressionLegend.innerHTML = '';
      return;
    }
    var items = getProgressionVoicings();
    if (!items.length) {
      refs.progressionLegend.innerHTML = '<span class="progression-legend-note">当前把位没有可用指型，试试切换把位或扩大品格范围。</span>';
      return;
    }
    refs.progressionLegend.innerHTML = items.map(function (item) {
      var voicing = item.voicing;
      var root = T.TUNING[voicing.rootString];
      var active = item.chordIndex === state.chordIndex;
      return '<button type="button" class="progression-chip' + (active ? ' active' : '') + '"' +
        ' data-legend-chord="' + item.chordIndex + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
          '<i class="progression-chip-dot" style="background:' + item.color + '"></i>' +
          '<b>' + esc(item.chord.symbol) + '</b>' +
          '<small>' + root.number + '弦 · ' + (voicing.rootFret === 0 ? '空弦' : voicing.rootFret + '品') + '</small>' +
        '</button>';
    }).join('') +
      '<span class="progression-legend-note">颜色对应进行中的和弦 · 点击色标切换</span>';
  }

  function renderProgressionLayer(parts, nutX, openCenter, fretWidth, stringY, maxFret) {
    var items = getProgressionVoicings();
    var selectedIndex = state.chordIndex;

    for (var row = 0; row < 6; row += 1) {
      var stringIndex = 5 - row;
      var openPc = T.TUNING[stringIndex].pc;
      for (var fret = 0; fret <= maxFret; fret += 1) {
        if (!model.scaleByPc.has(T.mod12(openPc + fret))) continue;
        var x = fret === 0 ? openCenter : nutX + (fret - 0.5) * fretWidth;
        parts.push('<circle class="backdrop-dot" cx="' + x + '" cy="' + stringY(row) + '" r="3.3"></circle>');
      }
    }

    var ordered = items.slice().sort(function (a, b) {
      return (a.chordIndex === selectedIndex ? 1 : 0) - (b.chordIndex === selectedIndex ? 1 : 0);
    });

    ordered.forEach(function (item) {
      var isSelected = item.chordIndex === selectedIndex;
      var voicing = item.voicing;
      var usedStrings = [];
      var fretted = [];
      for (var i = 0; i < 6; i += 1) {
        if (voicing.frets[i] >= 0) usedStrings.push(i);
        if (voicing.frets[i] > 0) fretted.push(voicing.frets[i]);
      }
      if (!usedStrings.length) return;

      var rows = usedStrings.map(function (stringIndex) { return 5 - stringIndex; });
      var topRow = Math.min.apply(null, rows);
      var bottomRow = Math.max.apply(null, rows);
      var minFret = fretted.length ? Math.min.apply(null, fretted) : 0;
      var maxFretUsed = fretted.length ? Math.max.apply(null, fretted) : 0;
      var hasOpen = voicing.frets.indexOf(0) !== -1;
      var x1 = hasOpen ? openCenter - 18 : (minFret ? nutX + (minFret - 0.5) * fretWidth - 11 : openCenter - 18);
      var x2 = maxFretUsed ? nutX + (maxFretUsed - 0.5) * fretWidth + 11 : nutX + 7;
      var y1 = stringY(topRow) - 20;
      var y2 = stringY(bottomRow) + 20;

      parts.push('<rect class="position-box' + (isSelected ? ' is-selected' : '') + '"' +
        ' x="' + x1 + '" y="' + y1 + '" width="' + Math.max(24, x2 - x1) + '" height="' + (y2 - y1) + '"' +
        ' rx="9" style="--position-color:' + item.color + '"></rect>');
      if (isSelected) {
        parts.push('<text class="position-label" x="' + (x1 + 5) + '" y="' + Math.max(y1 - 8, 24) + '"' +
          ' style="--position-color:' + item.color + '">' + esc(item.chord.symbol) + '</text>');
      }
    });

    ordered.forEach(function (item) {
      var isSelected = item.chordIndex === selectedIndex;
      var voicing = item.voicing;
      voicing.frets.forEach(function (fret, stringIndex) {
        if (fret < 0) return;
        var row = 5 - stringIndex;
        var y = stringY(row);
        var x = fret === 0 ? openCenter : nutX + (fret - 0.5) * fretWidth;
        var pc = fret === 0 ? T.TUNING[stringIndex].pc : voicing.notes[stringIndex];
        var tone = item.chord.tones.find(function (itemTone) { return itemTone.pc === pc; });
        var isRoot = tone && tone.degree === '1';
        var groupClass = 'position-note' + (isSelected ? ' is-selected' : '');
        parts.push('<g class="' + groupClass + '" data-pc="' + pc + '" style="--position-color:' + item.color + '">');
        if (fret === 0) {
          parts.push('<circle class="position-open" cx="' + x + '" cy="' + y + '" r="' + (isSelected ? 8.4 : 5.4) + '"></circle>');
        } else {
          parts.push('<circle class="position-ring" cx="' + x + '" cy="' + y + '" r="' + (isSelected ? 18.4 : 9.2) + '"></circle>');
          parts.push('<circle class="' + (isRoot ? 'position-root' : 'position-core') + '" cx="' + x + '" cy="' + y + '" r="' + (isSelected ? (isRoot ? 9.8 : 9.2) : 5.4) + '"></circle>');
          if (isSelected && tone) {
            parts.push('<text class="position-note-label" x="' + x + '" y="' + (y + 3.4) + '">' + esc(tone.name) + '</text>');
          }
        }
        parts.push('</g>');
      });
    });
  }

  function renderMiniDiagram(voicing, chord) {
    var W = 150;
    var H = 178;
    var top = 36;
    var gap = 26;
    var left = 24;
    var stringGap = 20;
    var width = 5 * gap;

    var fretted = voicing.frets.filter(function (fret) { return fret > 0; });
    var maxUsed = fretted.length ? Math.max.apply(null, fretted) : 0;
    var start = voicing.minFret > 1 ? voicing.minFret : 1;
    if (maxUsed > start + 4) start = Math.max(1, maxUsed - 4);

    var xAt = function (i) { return left + i * stringGap; };
    var yAt = function (fret) { return top + (fret - start + 0.5) * gap; };
    var bottom = top + width;

    var parts = [];
    parts.push('<svg class="mini-diagram" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' +
      esc(chord.symbol + ' 和弦指型') + '">');

    for (var s = 0; s < 6; s += 1) {
      parts.push('<line class="mini-string" x1="' + xAt(s) + '" y1="' + top + '" x2="' + xAt(s) + '" y2="' + bottom + '"></line>');
    }
    for (var f = 0; f <= 5; f += 1) {
      var y = top + f * gap;
      var isNut = f === 0 && start === 1;
      parts.push('<line class="' + (isNut ? 'mini-nut' : 'mini-fret') + '" x1="' + left + '" y1="' + y + '" x2="' + (left + width) + '" y2="' + y + '"></line>');
    }

    if (start > 1) {
      parts.push('<text class="mini-start" x="' + (left - 8) + '" y="' + (top + 4) + '" text-anchor="end">' + start + '</text>');
    }

    voicing.frets.forEach(function (fret, stringIndex) {
      var x = xAt(stringIndex);
      if (fret < 0) {
        parts.push('<text class="mini-mute" x="' + x + '" y="' + (top - 11) + '" text-anchor="middle">×</text>');
        return;
      }
      if (fret === 0) {
        parts.push('<circle class="mini-open" cx="' + x + '" cy="' + (top - 12) + '" r="4.4"></circle>');
        return;
      }
      var pc = voicing.notes[stringIndex];
      var tone = chord.tones.find(function (item) { return item.pc === pc; });
      var label = tone ? tone.name : '';
      var isRoot = tone && tone.degree === '1';
      var cy = yAt(fret);
      parts.push('<circle class="mini-dot' + (isRoot ? ' root' : '') + '" cx="' + x + '" cy="' + cy + '" r="8.1"></circle>');
      parts.push('<text class="mini-note" x="' + x + '" y="' + (cy + 2.7) + '" text-anchor="middle">' + esc(label) + '</text>');
    });

    parts.push('</svg>');
    return parts.join('');
  }

  /* ------------------------------------------------------------------ */
  /* Audio                                                               */
  /* ------------------------------------------------------------------ */

  var VOLUME_KEY = 'fretboardAtlas.volume';

  function readSavedVolume() {
    try {
      var saved = parseInt(window.localStorage.getItem(VOLUME_KEY), 10);
      if (isFinite(saved) && saved >= 0 && saved <= 100) return saved;
    } catch (error) { /* file:// 或隐私模式可能禁用 localStorage */ }
    return 80;
  }

  function saveVolume(value) {
    try { window.localStorage.setItem(VOLUME_KEY, String(value)); } catch (error) { /* ignore */ }
  }

  function volumeCurve(value) {
    var normalized = Math.max(0, Math.min(100, value)) / 100;
    return Math.pow(normalized, 1.35);
  }

  function updateVolumeUI() {
    if (refs.volumeRange) refs.volumeRange.value = String(state.volume);
    if (refs.volumeValue) refs.volumeValue.textContent = String(state.volume);
  }

  function setMasterVolume() {
    if (!audioCtx || !audioMaster) return;
    audioMaster.gain.setTargetAtTime(volumeCurve(state.volume), audioCtx.currentTime, 0.02);
  }

  function getAudioContext() {
    var AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      showToast('当前浏览器不支持 Web Audio 试听');
      return null;
    }
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
      audioMaster = audioCtx.createGain();
      audioMaster.gain.value = volumeCurve(state.volume);
      var compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 24;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.25;
      audioMaster.connect(compressor);
      compressor.connect(audioCtx.destination);
    }
    return audioCtx;
  }

  function waitForAudio() {
    var ctx = getAudioContext();
    if (!ctx) return Promise.resolve(null);
    if (ctx.state === 'running') return Promise.resolve(ctx);
    if (ctx.state === 'closed') {
      audioCtx = null;
      audioMaster = null;
      ctx = getAudioContext();
      if (!ctx) return Promise.resolve(null);
    }
    return ctx.resume().then(function () {
      return ctx.state === 'running' ? ctx : null;
    }).catch(function () {
      return null;
    });
  }

  function updatePlaybackButtons(mode) {
    function sync(button, active, idleLabel) {
      if (!button) return;
      button.classList.toggle('is-playing', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
      var icon = button.querySelector('.play-icon');
      var label = button.querySelector('.play-label');
      if (icon) icon.textContent = active ? '■' : '▶';
      if (label) label.textContent = active ? '停止' : idleLabel;
    }
    sync(refs.playScale, mode === 'scale', '试听音阶');
    sync(refs.playChord, mode === 'chord', '试听和弦');
  }

  function clearPlaybackTimers() {
    playbackTimers.forEach(function (timer) { clearTimeout(timer); });
    playbackTimers = [];
  }

  function clearPlaybackHighlight() {
    if (!refs.fretboardWrap) return;
    var playing = refs.fretboardWrap.querySelectorAll('.note-dot.is-playing, .position-note.is-playing');
    Array.prototype.forEach.call(playing, function (dot) {
      dot.classList.remove('is-playing');
    });
  }

  function highlightPcs(pcs) {
    clearPlaybackHighlight();
    if (!refs.fretboardWrap || !pcs || !pcs.length) return;
    var wanted = Object.create(null);
    pcs.forEach(function (pc) { wanted[String(pc)] = true; });
    var dots = refs.fretboardWrap.querySelectorAll('.note-dot[data-pc], .position-note[data-pc]');
    Array.prototype.forEach.call(dots, function (dot) {
      if (wanted[dot.getAttribute('data-pc')]) dot.classList.add('is-playing');
    });
  }

  function stopPlayback() {
    audioToken += 1;
    clearPlaybackTimers();
    clearPlaybackHighlight();
    stopAudio();
    playbackMode = null;
    updatePlaybackButtons(null);
  }

  function stopAudio() {
    audioNodes.forEach(function (node) {
      try { node.stop(); } catch (error) { /* already stopped */ }
    });
    audioNodes = [];
  }

  function playTone(ctx, midi, when, duration, volume, type) {
    if (!audioMaster) return;
    var fundamental = ctx.createOscillator();
    var overtone = ctx.createOscillator();
    var overtoneGain = ctx.createGain();
    var filter = ctx.createBiquadFilter();
    var toneGain = ctx.createGain();
    var start = Math.max(when, ctx.currentTime);
    var end = start + duration;
    var frequency = midiToFrequency(midi);

    fundamental.type = type || 'triangle';
    fundamental.frequency.setValueAtTime(frequency, start);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(frequency * 2, start);
    overtoneGain.gain.value = 0.18;

    filter.type = 'lowpass';
    filter.Q.value = 0.7;
    filter.frequency.setValueAtTime(Math.min(8000, Math.max(1400, frequency * 9)), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(720, frequency * 3.2), end);

    fundamental.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(toneGain);
    toneGain.connect(audioMaster);

    // 拨弦式包络：极短起音，指数衰减；两个振荡器共用，音头清晰、尾音自然。
    toneGain.gain.setValueAtTime(0.0001, start);
    toneGain.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0002), start + 0.008);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, end);

    fundamental.start(start);
    overtone.start(start);
    fundamental.stop(end + 0.08);
    overtone.stop(end + 0.08);
    audioNodes.push(fundamental, overtone);
  }

  function playScale() {
    if (playbackMode === 'scale') {
      stopPlayback();
      return;
    }
    if (state.volume <= 0) {
      showToast('当前音量为 0，请先调高右上角“音量”');
      return;
    }
    if (!model) return;

    stopPlayback();
    var token = audioToken;
    var scale = model.scale;
    var scaleName = model.scaleDef.name;
    var rootPc = model.rootPc;
    var rootName = model.rootName;

    waitForAudio().then(function (ctx) {
      if (!ctx || token !== audioToken) return;

      var semis = scale.map(function (note) { return note.semis; }).sort(function (a, b) { return a - b; });
      var unique = [];
      semis.forEach(function (semi) {
        if (unique.indexOf(semi) === -1) unique.push(semi);
      });

      // 上行到高八度根音，再下行回主音；比只播单程更容易听出音阶色彩。
      var sequence = unique.slice();
      sequence.push(12);
      for (var i = unique.length - 1; i >= 1; i -= 1) sequence.push(unique[i]);
      sequence.push(0);

      // 所有调都放在 A2–G♯3 的同一八度区域内，避免有的调从低音区开始、有的从高音区开始。
      var rootMidi = 45 + T.mod12(rootPc - 9);
      var interval = 0.26;
      var duration = 0.38;
      var start = ctx.currentTime + 0.06;

      playbackMode = 'scale';
      updatePlaybackButtons('scale');

      sequence.forEach(function (semi, index) {
        var when = start + index * interval;
        var accent = (semi === 0 || semi === 12) ? 1.18 : 1;
        playTone(ctx, rootMidi + semi, when, duration, 0.24 * accent, 'triangle');
        var delay = Math.max(0, (when - ctx.currentTime) * 1000);
        playbackTimers.push(setTimeout(function () {
          highlightPcs([T.mod12(rootPc + semi)]);
        }, delay));
      });

      playbackTimers.push(setTimeout(stopPlayback, ((sequence.length - 1) * interval + duration + 0.18) * 1000));
      showToast('正在播放 ' + rootName + ' ' + scaleName + ' · 上行+下行 · 音量 ' + state.volume + '%');
    });
  }

  function playSelectedChord() {
    if (playbackMode === 'chord') {
      stopPlayback();
      return;
    }
    if (state.volume <= 0) {
      showToast('当前音量为 0，请先调高右上角“音量”');
      return;
    }
    if (!model) return;

    stopPlayback();
    var token = audioToken;
    var chord = model.chord;
    var voicings = getVoicings(chord);
    var midis;
    var chordPcs = (chord.pcs || chord.tones.map(function (tone) { return tone.pc; })).slice();

    if (voicings.length) {
      midis = [];
      voicings[0].frets.forEach(function (fret, stringIndex) {
        if (fret >= 0) midis.push(T.TUNING[stringIndex].midi + fret);
      });
    } else {
      midis = chord.tones.map(function (tone) { return 48 + tone.semis; });
    }
    midis.sort(function (a, b) { return a - b; });

    waitForAudio().then(function (ctx) {
      if (!ctx || token !== audioToken) return;

      playbackMode = 'chord';
      updatePlaybackButtons('chord');
      var start = ctx.currentTime + 0.05;
      midis.forEach(function (midi, index) {
        playTone(ctx, midi, start + index * 0.055, 1.5, 0.18, 'sine');
      });
      highlightPcs(chordPcs);
      var total = (midis.length - 1) * 0.055 + 1.5 + 0.25;
      playbackTimers.push(setTimeout(stopPlayback, total * 1000));
      showToast('正在播放 ' + chord.symbol + ' · 扫弦 · 音量 ' + state.volume + '%');
    });
  }

  function playVolumeTest() {
    if (state.volume <= 0) return;
    stopPlayback();
    var token = audioToken;
    waitForAudio().then(function (ctx) {
      if (!ctx || token !== audioToken) return;
      playTone(ctx, 69, ctx.currentTime + 0.02, 0.2, 0.22, 'triangle');
    });
  }

  function midiToFrequency(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  /* ------------------------------------------------------------------ */
  /* Utilities                                                           */
  /* ------------------------------------------------------------------ */

  function hexToRgba(hex, alpha) {
    var clean = String(hex).replace('#', '');
    if (clean.length === 3) {
      clean = clean.charAt(0) + clean.charAt(0) +
        clean.charAt(1) + clean.charAt(1) +
        clean.charAt(2) + clean.charAt(2);
    }
    var value = parseInt(clean, 16);
    var r = (value >> 16) & 255;
    var g = (value >> 8) & 255;
    var b = value & 255;
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  function showToast(message) {
    if (!refs.toast) return;
    refs.toast.textContent = message;
    refs.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      refs.toast.classList.remove('show');
    }, 1800);
  }

  function closeHelp() {
    if (typeof refs.helpDialog.close === 'function') {
      refs.helpDialog.close();
    } else {
      refs.helpDialog.removeAttribute('open');
    }
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
})();
