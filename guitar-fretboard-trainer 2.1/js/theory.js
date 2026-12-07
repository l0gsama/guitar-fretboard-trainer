/* ============================================================
   指板地图 · 乐理引擎
   纯函数，不依赖 DOM。浏览器与 Node 测试共用。
   ============================================================ */
(function (global) {
  'use strict';

  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LETTER_PCS = [0, 2, 4, 5, 7, 9, 11];
  const SOLFEGE = { C: 'do', D: 're', E: 'mi', F: 'fa', G: 'sol', A: 'la', B: 'si' };

  const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];

  // 音级 → { 字母偏移, 半音数 }
  const DEGREE_MAP = {
    '1': { letter: 0, semis: 0 },
    'b2': { letter: 1, semis: 1 },
    '2': { letter: 1, semis: 2 },
    '#2': { letter: 1, semis: 3 },
    'b3': { letter: 2, semis: 3 },
    '3': { letter: 2, semis: 4 },
    '4': { letter: 3, semis: 5 },
    '#4': { letter: 3, semis: 6 },
    'b5': { letter: 4, semis: 6 },
    '5': { letter: 4, semis: 7 },
    '#5': { letter: 4, semis: 8 },
    'b6': { letter: 5, semis: 8 },
    '6': { letter: 5, semis: 9 },
    'b7': { letter: 6, semis: 10 },
    '7': { letter: 6, semis: 11 },
    'bb7': { letter: 6, semis: 9 },
    'b9': { letter: 1, semis: 1 },
    '9': { letter: 1, semis: 2 },
    '#9': { letter: 1, semis: 3 },
    '11': { letter: 3, semis: 5 },
    '#11': { letter: 3, semis: 6 },
    'b13': { letter: 5, semis: 8 },
    '13': { letter: 5, semis: 9 }
  };

  // 标准调弦：低音 E → 高音 E
  const TUNING = [
    { number: 6, name: 'E', pc: 4, midi: 40 },
    { number: 5, name: 'A', pc: 9, midi: 45 },
    { number: 4, name: 'D', pc: 2, midi: 50 },
    { number: 3, name: 'G', pc: 7, midi: 55 },
    { number: 2, name: 'B', pc: 11, midi: 59 },
    { number: 1, name: 'E', pc: 4, midi: 64 }
  ];

  const mod12 = (n) => ((n % 12) + 12) % 12;

  function normalizeAccidental(ch) {
    if (ch === '#') return '♯';
    if (ch === 'b') return '♭';
    return ch;
  }

  function parseNoteName(name) {
    const clean = String(name).replace(/#/g, '♯').replace(/b/g, '♭');
    const match = /^([A-G])([♯♭]*)$/.exec(clean);
    if (!match) throw new Error('无法解析音名: ' + name);
    let accidental = 0;
    for (const ch of match[2]) {
      if (ch === '♯') accidental += 1;
      else if (ch === '♭') accidental -= 1;
    }
    return { letter: match[1], accidental };
  }

  function pcOfName(name) {
    const parsed = parseNoteName(name);
    return mod12(LETTER_PCS[LETTERS.indexOf(parsed.letter)] + parsed.accidental);
  }

  function accidentalString(offset) {
    if (offset === 0) return '';
    if (offset > 0) return '♯'.repeat(offset);
    return '♭'.repeat(Math.abs(offset));
  }

  function signedPcDiff(target, natural) {
    return ((target - natural + 6) % 12 + 12) % 12 - 6;
  }

  function noteNameForPc(pc, preference) {
    return (preference === 'flat' ? FLAT_NAMES : SHARP_NAMES)[mod12(pc)];
  }

  /**
   * 按音级拼写音名，例如按 1 / b3 / #9 拼出 C / E♭ / D♯。
   * simplify=true 时，如果理论拼写需要重升/重降，则改用更实用的等音异名。
   */
  function spellDegree(rootName, degreeLabel, options) {
    const opts = options || {};
    const degree = DEGREE_MAP[degreeLabel];
    if (!degree) throw new Error('未知音级: ' + degreeLabel);
    const root = parseNoteName(rootName);
    const rootLetterIndex = LETTERS.indexOf(root.letter);
    const targetPc = mod12(pcOfName(rootName) + degree.semis);
    const letterIndex = (rootLetterIndex + degree.letter) % 7;
    const naturalPc = LETTER_PCS[letterIndex];
    const diff = signedPcDiff(targetPc, naturalPc);
    const prefer = opts.preference || (rootName.indexOf('♭') >= 0 ? 'flat' : 'sharp');
    if (opts.simplify !== false && Math.abs(diff) > 1) {
      return noteNameForPc(targetPc, prefer);
    }
    return LETTERS[letterIndex] + accidentalString(diff);
  }

  function solfegeOfName(name) {
    const parsed = parseNoteName(name);
    return accidentalString(parsed.accidental) + SOLFEGE[parsed.letter];
  }

  function prettyDegree(degreeLabel) {
    return String(degreeLabel).replace(/b/g, '♭').replace(/#/g, '♯');
  }

  function accidentalCost(name) {
    const parsed = parseNoteName(name);
    return Math.abs(parsed.accidental);
  }

  function degreeSemis(degreeLabel) {
    const degree = DEGREE_MAP[degreeLabel];
    if (!degree) throw new Error('未知音级: ' + degreeLabel);
    return degree.semis;
  }

  function degreeName(degreeLabel) {
    return prettyDegree(degreeLabel);
  }

  function rootCandidates(pc) {
    const sharp = SHARP_NAMES[mod12(pc)];
    const flat = FLAT_NAMES[mod12(pc)];
    return sharp === flat ? [sharp] : [flat, sharp];
  }

  /**
   * 自动选择主音拼写：让当前音阶的升降号总数最少，重升/重降额外惩罚。
   * 黑键会返回等音，例如大调 C♯/D♭ 会优先 D♭，小调则优先 C♯。
   */
  function chooseRootSpelling(pc, scale) {
    const candidates = rootCandidates(pc);
    let best = null;
    for (const candidate of candidates) {
      let cost = 0;
      let doublePenalty = 0;
      for (const degree of scale.degrees) {
        const name = spellDegree(candidate, degree, { simplify: false });
        const parsed = parseNoteName(name);
        const abs = Math.abs(parsed.accidental);
        cost += abs;
        if (abs > 1) doublePenalty += 1;
      }
      const total = cost + doublePenalty * 5;
      if (best === null || total < best.cost) {
        best = { name: candidate, cost: total, rawCost: cost };
      }
    }
    const alternatives = candidates.filter((name) => name !== best.name);
    return {
      name: best.name,
      cost: best.cost,
      alternatives,
      preference: best.name.indexOf('♭') >= 0 ? 'flat' : 'sharp'
    };
  }

  function buildScale(rootPc, rootName, scale) {
    return scale.degrees.map((degree, index) => {
      const semis = degreeSemis(degree);
      const pc = mod12(rootPc + semis);
      const name = spellDegree(rootName, degree);
      return {
        degree,
        degreeLabel: prettyDegree(degree),
        semis,
        pc,
        name,
        solfege: solfegeOfName(name),
        index
      };
    });
  }

  function buildChordTones(rootPc, rootName, quality) {
    return quality.degrees.map((degree, index) => {
      const semis = degreeSemis(degree);
      const pc = mod12(rootPc + semis);
      const name = spellDegree(rootName, degree);
      return {
        degree,
        degreeLabel: prettyDegree(degree),
        semis,
        pc,
        name,
        solfege: solfegeOfName(name),
        index
      };
    });
  }

  /**
   * 根据主音、级数和和弦性质构造和弦。
   * degreeLabel 是和 root 的相对音级，例如 bIII、IV、V。
   */
  function buildChord(tonicPc, tonicName, degreeLabel, qualityId, chordQualities) {
    const quality = chordQualities[qualityId];
    if (!quality) throw new Error('未知和弦性质: ' + qualityId);
    const rootPc = mod12(tonicPc + degreeSemis(degreeLabel));
    const rootName = spellDegree(tonicName, degreeLabel);
    const tones = buildChordTones(rootPc, rootName, quality);
    const pcs = tones.map((tone) => tone.pc);
    return {
      degreeLabel,
      degreeLabelPretty: prettyDegree(degreeLabel),
      rootPc,
      rootName,
      qualityId,
      quality,
      suffix: quality.suffix,
      symbol: rootName + quality.suffix,
      tones,
      pcs,
      pcsSet: Array.from(new Set(pcs))
    };
  }

  function noteAt(stringIndex, fret) {
    const string = TUNING[stringIndex];
    const pc = mod12(string.pc + fret);
    return {
      stringIndex,
      stringNumber: string.number,
      stringName: string.name,
      fret,
      pc,
      midi: string.midi + fret,
      name: noteNameForPc(pc, 'sharp')
    };
  }

  function midiToFrequency(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function uniqueBy(list, keyFn) {
    const seen = new Set();
    const out = [];
    for (const item of list) {
      const key = keyFn(item);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }

  function rootFretsOnString(stringIndex, rootPc, maxFret) {
    const openPc = TUNING[stringIndex].pc;
    const frets = [];
    for (let fret = 0; fret <= maxFret; fret += 1) {
      if (mod12(openPc + fret) === mod12(rootPc)) frets.push(fret);
    }
    return frets;
  }

  /**
   * 把一个和弦性质的可移动指型，转调到所有把位。
   * 只保留：包含根音、所有音都属于该和弦、且不超过 maxFret 的指型。
   */
  function generateVoicings(chord, shapes, maxFret) {
    const limit = typeof maxFret === 'number' ? maxFret : 15;
    const allowed = new Set(chord.pcsSet);
    const generated = [];

    for (const shape of shapes || []) {
      const rootFrets = rootFretsOnString(shape.rootString, chord.rootPc, limit);
      for (const rootFret of rootFrets) {
        const frets = shape.frets.map((offset) => (offset < 0 ? -1 : offset + rootFret));
        if (frets.some((fret) => fret > limit)) continue;
        const notes = frets.map((fret, stringIndex) => {
          if (fret < 0) return null;
          return mod12(TUNING[stringIndex].pc + fret);
        });
        if (notes.some((pc) => pc !== null && !allowed.has(pc))) continue;
        if (!notes.includes(mod12(chord.rootPc))) continue;
        const fretted = frets.filter((fret) => fret > 0);
        const minFret = fretted.length ? Math.min(...fretted) : 0;
        const maxFretUsed = fretted.length ? Math.max(...fretted) : 0;
        generated.push({
          shapeId: shape.id,
          rootString: shape.rootString,
          rootFret,
          frets,
          notes,
          minFret,
          maxFret: maxFretUsed,
          span: maxFretUsed - minFret
        });
      }
    }

    return uniqueBy(generated, (voicing) => voicing.frets.join(','))
      .sort((a, b) => {
        if (a.minFret !== b.minFret) return a.minFret - b.minFret;
        if (a.maxFret !== b.maxFret) return a.maxFret - b.maxFret;
        return a.rootString - b.rootString;
      });
  }

  global.Theory = {
    LETTERS,
    LETTER_PCS,
    SHARP_NAMES,
    FLAT_NAMES,
    DEGREE_MAP,
    TUNING,
    SOLFEGE,
    mod12,
    parseNoteName,
    pcOfName,
    noteNameForPc,
    accidentalString,
    accidentalCost,
    spellDegree,
    solfegeOfName,
    prettyDegree,
    degreeSemis,
    degreeName,
    rootCandidates,
    chooseRootSpelling,
    buildScale,
    buildChordTones,
    buildChord,
    noteAt,
    midiToFrequency,
    uniqueBy,
    rootFretsOnString,
    generateVoicings
  };
})(typeof window !== 'undefined' ? window : globalThis);
