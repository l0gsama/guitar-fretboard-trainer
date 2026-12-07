/* Node 自检：乐理、拼写、和弦指型 */
const assert = require('assert');
const path = require('path');

global.window = {};
require(path.join(__dirname, '..', 'js', 'theory.js'));
require(path.join(__dirname, '..', 'js', 'data.js'));

const T = global.window.Theory;
const D = global.window.AppData;

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ✓ ' + name);
  } catch (error) {
    console.error('  ✗ ' + name + '\n    ' + error.message);
    process.exitCode = 1;
  }
}

console.log('\n[1] 音阶结构');
const expectedIntervals = {
  ionian: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  melodicMinor: [0, 2, 3, 5, 7, 9, 11],
  harmonicMajor: [0, 2, 4, 5, 7, 8, 11],
  phrygianDominant: [0, 1, 4, 5, 7, 8, 10],
  lydianDominant: [0, 2, 4, 6, 7, 9, 10],
  altered: [0, 1, 3, 4, 6, 8, 10],
  wholeTone: [0, 2, 4, 6, 8, 10],
  diminishedHalfWhole: [0, 1, 3, 4, 6, 7, 9, 10],
  bebopDominant: [0, 2, 4, 5, 7, 9, 10, 11],
  minorPentatonic: [0, 3, 5, 7, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
  minorBlues: [0, 3, 5, 6, 7, 10],
  majorBlues: [0, 2, 3, 4, 7, 9]
};
for (const [id, intervals] of Object.entries(expectedIntervals)) {
  test(id + ' 半音结构', () => {
    assert.deepStrictEqual(D.SCALES[id].degrees.map(T.degreeSemis), intervals);
  });
}

console.log('\n[2] 音名与唱名拼写');
test('C 大调音名', () => {
  const notes = T.buildScale(0, 'C', D.SCALES.ionian).map((n) => n.name);
  assert.deepStrictEqual(notes, ['C', 'D', 'E', 'F', 'G', 'A', 'B']);
});
test('A 小调布鲁斯音名', () => {
  const notes = T.buildScale(9, 'A', D.SCALES.minorBlues).map((n) => n.name);
  assert.deepStrictEqual(notes, ['A', 'C', 'D', 'E♭', 'E', 'G']);
});
test('F♯ 大调音名（含 E♯）', () => {
  const notes = T.buildScale(6, 'F♯', D.SCALES.ionian).map((n) => n.name);
  assert.deepStrictEqual(notes, ['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯']);
});
test('D♭ 大调音名', () => {
  const notes = T.buildScale(1, 'D♭', D.SCALES.ionian).map((n) => n.name);
  assert.deepStrictEqual(notes, ['D♭', 'E♭', 'F', 'G♭', 'A♭', 'B♭', 'C']);
});
test('E 变化音阶的 ♯9 使用实用等音 G，♯5 保留理论拼写 B♯', () => {
  const notes = T.buildScale(4, 'E', D.SCALES.altered).map((n) => n.name);
  assert.deepStrictEqual(notes, ['E', 'F', 'G', 'G♯', 'B♭', 'B♯', 'D']);
});
test('唱名固定调', () => {
  assert.strictEqual(T.solfegeOfName('C♯'), '♯do');
  assert.strictEqual(T.solfegeOfName('B♭'), '♭si');
});
test('自动拼写：C♯/D♭ 大调选 D♭', () => {
  assert.strictEqual(T.chooseRootSpelling(1, D.SCALES.ionian).name, 'D♭');
});
test('自动拼写：C♯/D♭ 小调选 C♯', () => {
  assert.strictEqual(T.chooseRootSpelling(1, D.SCALES.aeolian).name, 'C♯');
});
test('自动拼写：F♯/G♭ 小调选 F♯', () => {
  assert.strictEqual(T.chooseRootSpelling(6, D.SCALES.minorBlues).name, 'F♯');
});

console.log('\n[3] 和弦音');
test('A7 组成音', () => {
  const chord = T.buildChord(9, 'A', '1', 'dominant7', D.CHORDS);
  assert.deepStrictEqual(chord.tones.map((tone) => tone.name), ['A', 'C♯', 'E', 'G']);
});
test('Cdim7 的重降七音使用 A', () => {
  const chord = T.buildChord(0, 'C', '1', 'diminished7', D.CHORDS);
  assert.deepStrictEqual(chord.tones.map((tone) => tone.name), ['C', 'E♭', 'G♭', 'A']);
});
test('E7♯9 的重升九音使用 G', () => {
  const chord = T.buildChord(4, 'E', '1', 'sevenSharp9', D.CHORDS);
  assert.deepStrictEqual(chord.tones.map((tone) => tone.name), ['E', 'G♯', 'B', 'D', 'G']);
});

console.log('\n[4] 和弦指型转调');
const ROOT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
for (const qualityId of Object.keys(D.CHORDS)) {
  test(qualityId + ' 在每个根音上至少有一个合法指型', () => {
    for (let rootPc = 0; rootPc < 12; rootPc += 1) {
      const chord = T.buildChord(rootPc, ROOT_NAMES[rootPc], '1', qualityId, D.CHORDS);
      const voicings = T.generateVoicings(chord, D.CHORD_SHAPES[qualityId], 15);
      assert.ok(voicings.length > 0, ROOT_NAMES[rootPc] + qualityId + ' 没有指型');
      for (const voicing of voicings) {
        const pcs = voicing.frets
          .map((fret, stringIndex) => (fret < 0 ? null : T.mod12(T.TUNING[stringIndex].pc + fret)))
          .filter((pc) => pc !== null);
        assert.ok(pcs.includes(T.mod12(rootPc)), '指型缺少根音：' + voicing.frets.join(','));
        for (const pc of pcs) {
          assert.ok(chord.pcsSet.includes(pc), '指型含和弦外音：' + voicing.frets.join(','));
        }
      }
    }
  });
}

console.log('\n[5] 曲风 / 进行 / 指型完整性');
for (const style of Object.values(D.STYLES)) {
  test(style.name + ' 的音阶与进行存在', () => {
    assert.ok(style.scales.length >= 4);
    for (const scaleId of style.scales) assert.ok(D.SCALES[scaleId], '缺少音阶 ' + scaleId);
    assert.ok(style.progressions.length >= 2);
    for (const progression of style.progressions) {
      for (const item of progression.chords) {
        assert.ok(D.CHORDS[item.quality], '缺少和弦性质 ' + item.quality);
        assert.ok(D.CHORD_SHAPES[item.quality], '缺少和弦指型 ' + item.quality);
      }
    }
  });
}

test('所有曲风 + 所有进行的和弦都能构建', () => {
  for (const style of Object.values(D.STYLES)) {
    for (const progression of style.progressions) {
      for (let rootPc = 0; rootPc < 12; rootPc += 1) {
        const spelling = T.chooseRootSpelling(rootPc, D.SCALES[style.defaultScale]);
        for (const item of progression.chords) {
          const chord = T.buildChord(rootPc, spelling.name, item.degree, item.quality, D.CHORDS);
          assert.ok(chord.symbol.length > 0);
          assert.strictEqual(chord.tones.length, D.CHORDS[item.quality].degrees.length);
        }
      }
    }
  }
});

console.log('\n[6] 指板完整覆盖');
test('15 品内每个音都能定位', () => {
  let cells = 0;
  for (let stringIndex = 0; stringIndex < 6; stringIndex += 1) {
    for (let fret = 0; fret <= 15; fret += 1) {
      const note = T.noteAt(stringIndex, fret);
      assert.ok(note.pc >= 0 && note.pc < 12);
      cells += 1;
    }
  }
  assert.strictEqual(cells, 96);
});

console.log('\n结果：' + passed + ' 项通过' + (process.exitCode ? '，有失败项' : '，全部通过'));
