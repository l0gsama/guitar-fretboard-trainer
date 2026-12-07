/* ============================================================
   指板地图 · 内容数据
   曲风 / 音阶 / 和弦 / 可移动指型
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------- 音阶库 ---------- */
  const SCALES = {
    ionian: {
      id: 'ionian', name: '大调音阶', en: 'Ionian / Major',
      degrees: ['1', '2', '3', '4', '5', '6', '7'],
      character: ['3', '7'],
      desc: '最稳定的大调色彩，是旋律、和声与所有调式对照的基准。'
    },
    dorian: {
      id: 'dorian', name: '多利亚', en: 'Dorian',
      degrees: ['1', '2', 'b3', '4', '5', '6', 'b7'],
      character: ['b3', '6'],
      desc: '小调底色，但 ♮6 让它更明亮。Funk、Jazz 与摇滚慢板的常用声音。'
    },
    phrygian: {
      id: 'phrygian', name: '弗里吉亚', en: 'Phrygian',
      degrees: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'],
      character: ['b2', 'b6'],
      desc: '♭2 紧贴根音，带来西班牙、中东与金属 riff 的压迫感。'
    },
    lydian: {
      id: 'lydian', name: '利底亚', en: 'Lydian',
      preferredStyle: 'prog',
      degrees: ['1', '2', '3', '#4', '5', '6', '7'],
      character: ['#4', '7'],
      desc: '大调 + ♯4，悬浮、梦幻、电影感。把 ♯4 留在根音持续音或 I–II 大二度推进上，可写出明亮、前卫的金属核 riff。'
    },
    mixolydian: {
      id: 'mixolydian', name: '混合利底亚', en: 'Mixolydian',
      degrees: ['1', '2', '3', '4', '5', '6', 'b7'],
      character: ['3', 'b7'],
      desc: '大调 + ♭7，属七和弦的对应音阶。Blues、Rock、Funk 都能直接用。'
    },
    aeolian: {
      id: 'aeolian', name: '自然小调', en: 'Aeolian / Natural Minor',
      degrees: ['1', '2', 'b3', '4', '5', 'b6', 'b7'],
      character: ['b3', 'b6'],
      desc: '摇滚与金属最熟悉的小调底色，情绪从内省到沉重都适用。'
    },
    locrian: {
      id: 'locrian', name: '洛克里亚', en: 'Locrian',
      degrees: ['1', 'b2', 'b3', '4', 'b5', 'b6', 'b7'],
      character: ['b2', 'b5'],
      desc: '♭5 让它极不稳定，通常对应 m7♭5 和弦，也用于前卫金属的紧张段落。'
    },
    harmonicMinor: {
      id: 'harmonicMinor', name: '和声小调', en: 'Harmonic Minor',
      degrees: ['1', '2', 'b3', '4', '5', 'b6', '7'],
      character: ['b3', 'b6', '7'],
      desc: '♮7 与 ♭6 形成增二度，新古典金属与古典和声的经典紧张感。'
    },
    melodicMinor: {
      id: 'melodicMinor', name: '旋律小调', en: 'Melodic Minor (ascending)',
      degrees: ['1', '2', 'b3', '4', '5', '6', '7'],
      character: ['b3', '6', '7'],
      desc: '上行旋律小调：小调底色里出现 ♮6、♮7，是爵士小调与旋律小调即兴的母音阶。'
    },
    harmonicMajor: {
      id: 'harmonicMajor', name: '和声大调', en: 'Harmonic Major',
      degrees: ['1', '2', '3', '4', '5', 'b6', '7'],
      character: ['3', 'b6'],
      desc: '大调 + ♭6，介于大调与小调之间，常用于前卫金属的异色和声。'
    },
    phrygianDominant: {
      id: 'phrygianDominant', name: '弗里吉亚属', en: 'Phrygian Dominant',
      degrees: ['1', 'b2', '3', '4', '5', 'b6', 'b7'],
      character: ['b2', '3'],
      desc: '♭2 + 3 的西班牙/中东色彩，对应属七和弦，是金属与前卫音乐的异域选择。'
    },
    lydianDominant: {
      id: 'lydianDominant', name: '利底亚属', en: 'Lydian Dominant',
      degrees: ['1', '2', '3', '#4', '5', '6', 'b7'],
      character: ['#4', 'b7'],
      desc: '属七升十一：♯4 与 ♭7 同时出现，明亮又带张力，是爵士/前卫金属的常用属和弦音阶。'
    },
    altered: {
      id: 'altered', name: '变化音阶', en: 'Altered / Super Locrian',
      degrees: ['1', 'b9', '#9', '3', 'b5', '#5', 'b7'],
      character: ['b9', '#9', 'b5', '#5'],
      desc: '把属七和弦的 9、5 音全部变化：♭9、♯9、♭5、♯5。爵士属和弦的终极色彩。'
    },
    wholeTone: {
      id: 'wholeTone', name: '全音音阶', en: 'Whole Tone',
      degrees: ['1', '2', '3', '#4', '#5', 'b7'],
      character: ['2', '3', '#4', '#5'],
      desc: '全音对称，漂浮、模糊、电影感。常用于属七和弦的悬念段落。'
    },
    diminishedHalfWhole: {
      id: 'diminishedHalfWhole', name: '半-全减音阶', en: 'Half-Whole Diminished',
      degrees: ['1', 'b9', '#9', '3', '#11', '5', '13', 'b7'],
      character: ['b9', '#9', '#11', '13'],
      desc: '半音-全音对称的八音音阶，属七和弦上制造密集变化音，爵士与前卫金属都常用。'
    },
    bebopDominant: {
      id: 'bebopDominant', name: 'Bebop 属音阶', en: 'Bebop Dominant',
      degrees: ['1', '2', '3', '4', '5', '6', 'b7', '7'],
      character: ['b7', '7'],
      desc: '属七和弦 + 自然 7 音，让连续八分音符的爵士线条拥有更平滑的经过音。'
    },
    minorPentatonic: {
      id: 'minorPentatonic', name: '小调五声', en: 'Minor Pentatonic',
      degrees: ['1', 'b3', '4', '5', 'b7'],
      character: ['b3', '4', 'b7'],
      desc: '摇滚、布鲁斯 solo 的第一张地图。没有半音冲突，几乎可以在任何小调/属和弦上使用。'
    },
    majorPentatonic: {
      id: 'majorPentatonic', name: '大调五声', en: 'Major Pentatonic',
      degrees: ['1', '2', '3', '5', '6'],
      character: ['2', '3', '6'],
      desc: '明亮、开放，乡村、摇滚、Funk 与流行旋律都常用。'
    },
    minorBlues: {
      id: 'minorBlues', name: '小调布鲁斯', en: 'Minor Blues',
      degrees: ['1', 'b3', '4', 'b5', '5', 'b7'],
      character: ['b3', 'b5', 'b7'],
      desc: '小调五声 + ♭5 蓝调音。♭5 是从 4 滑向 5 的经过音，也是布鲁斯最典型的表情。'
    },
    majorBlues: {
      id: 'majorBlues', name: '大调布鲁斯', en: 'Major Blues',
      degrees: ['1', '2', 'b3', '3', '5', '6'],
      character: ['b3', '6'],
      desc: '大调五声 + ♭3：甜中带脏。♭3 与 3 的同时存在制造布鲁斯味。'
    }
  };

  /* ---------- 和弦性质库 ---------- */
  const CHORDS = {
    major: {
      id: 'major', name: '大三和弦', suffix: '', degrees: ['1', '3', '5'],
      desc: '根音 + 大三度 + 纯五度，最稳定的和弦。'
    },
    minor: {
      id: 'minor', name: '小三和弦', suffix: 'm', degrees: ['1', 'b3', '5'],
      desc: '根音 + 小三度 + 纯五度，柔和、内省。'
    },
    power5: {
      id: 'power5', name: '强力和弦', suffix: '5', degrees: ['1', '5'],
      desc: '只有根音与五度，没有三音，因此既不 Major 也不 Minor，是摇滚/金属 riff 的骨架。'
    },
    sus2: {
      id: 'sus2', name: '挂二和弦', suffix: 'sus2', degrees: ['1', '2', '5'],
      desc: '用 2 音替代 3 音，开放、悬而未决。'
    },
    sus4: {
      id: 'sus4', name: '挂四和弦', suffix: 'sus4', degrees: ['1', '4', '5'],
      desc: '用 4 音替代 3 音，紧张感强，常解决回大三和弦。'
    },
    dominant7Sus4: {
      id: 'dominant7Sus4', name: '属七挂四', suffix: '7sus4', degrees: ['1', '4', '5', 'b7'],
      desc: '属七和弦的 3 音换成 4 音，既有挂留的悬浮感，又保留 ♭7 的解决动力，是数学摇滚与爵士摇滚的常用色彩。'
    },
    add9: {
      id: 'add9', name: '加九和弦', suffix: 'add9', degrees: ['1', '3', '5', '9'],
      desc: '在完整三和弦上加入 9 音，明亮而不失稳定。'
    },
    six: {
      id: 'six', name: '大六和弦', suffix: '6', degrees: ['1', '3', '5', '6'],
      desc: '大三和弦 + 6 音，爵士/复古流行常用，色彩比 maj7 更轻。'
    },
    minorSix: {
      id: 'minorSix', name: '小六和弦', suffix: 'm6', degrees: ['1', 'b3', '5', '6'],
      desc: '小三和弦 + 6 音，常用于爵士小调与电影配乐。'
    },
    dominant7: {
      id: 'dominant7', name: '属七和弦', suffix: '7', degrees: ['1', '3', '5', 'b7'],
      desc: '大三和弦 + ♭7，布鲁斯与爵士的发动机，具有强烈的解决倾向。'
    },
    minor7: {
      id: 'minor7', name: '小七和弦', suffix: 'm7', degrees: ['1', 'b3', '5', 'b7'],
      desc: '小三和弦 + ♭7，爵士 ii 级、Funk 与 Neo-Soul 的基础和弦。'
    },
    major7: {
      id: 'major7', name: '大七和弦', suffix: 'maj7', degrees: ['1', '3', '5', '7'],
      desc: '大三和弦 + 7 音，柔和、开阔，爵士 I 级与 Neo-Soul 的常用声音。'
    },
    halfDiminished: {
      id: 'halfDiminished', name: '半减七和弦', suffix: 'm7♭5', degrees: ['1', 'b3', 'b5', 'b7'],
      desc: '小七和弦降低五度，爵士 ii 级（小调）与金属和声的常用紧张和弦。'
    },
    diminished7: {
      id: 'diminished7', name: '减七和弦', suffix: 'dim7', degrees: ['1', 'b3', 'b5', 'bb7'],
      desc: '由小三度堆叠而成，对称、紧张，常用于经过和弦与古典/金属段落。'
    },
    diminished: {
      id: 'diminished', name: '减三和弦', suffix: 'dim', degrees: ['1', 'b3', 'b5'],
      desc: '小三度 + 减五度，极不稳定，常解决到更稳定的和弦。'
    },
    dominant9: {
      id: 'dominant9', name: '属九和弦', suffix: '9', degrees: ['1', '3', '5', 'b7', '9'],
      desc: '属七和弦 + 9 音，Funk、Blues、Jazz 的肥厚声音。'
    },
    minor9: {
      id: 'minor9', name: '小九和弦', suffix: 'm9', degrees: ['1', 'b3', '5', 'b7', '9'],
      desc: '小七和弦 + 9 音，Dorian vamp 与 Neo-Soul 的核心。'
    },
    major9: {
      id: 'major9', name: '大九和弦', suffix: 'maj9', degrees: ['1', '3', '5', '7', '9'],
      desc: '大七和弦 + 9 音，明亮、通透，现代爵士与 Neo-Soul 结尾常用。'
    },
    thirteen: {
      id: 'thirteen', name: '十三和弦', suffix: '13', degrees: ['1', '3', '5', 'b7', '9', '13'],
      desc: '属七和弦的完整延伸；吉他上常省去 5 音或 9 音，只保留 3、♭7、13 的骨架。'
    },
    sevenSharp9: {
      id: 'sevenSharp9', name: '属七升九', suffix: '7♯9', degrees: ['1', '3', '5', 'b7', '#9'],
      desc: '属七和弦 + ♯9，Hendrix 和弦。Funk/Rock 的脏 funk 声音。'
    },
    major7Sharp11: {
      id: 'major7Sharp11', name: '大七升十一', suffix: 'maj7♯11', degrees: ['1', '3', '5', '7', '9', '#11'],
      desc: '大七和弦 + 9 音 + ♯11，Lydian 的悬浮色彩，现代爵士与电影配乐的常用和声。'
    }
  };

  /* ---------- 曲风库 ---------- */
  const STYLES = {
    blues: {
      id: 'blues', name: '布鲁斯', en: 'BLUES', accent: '#6c9cff',
      signature: '小调布鲁斯 · 12 小节 · 属七',
      tagline: '一呼一应的蓝调语言',
      description: '小调布鲁斯音阶 + 属七和弦，是吉他布鲁斯最核心的词汇。先抓住 ♭3、♭5、♭7 三个色彩音。',
      tip: '练习时先只弹根音和 ♭3，再加入 ♭5 作为经过音；属七和弦上优先落 3 音与 ♭7。',
      defaultScale: 'minorBlues',
      scales: ['minorBlues', 'majorBlues', 'minorPentatonic', 'majorPentatonic', 'mixolydian', 'dorian'],
      progressions: [
        {
          id: 'twelveBar', name: '12 小节布鲁斯', desc: '最经典的布鲁斯曲式：I7 / IV7 / V7 的对话。',
          chords: [
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '4', quality: 'dominant7', roman: 'IV7' },
            { degree: '4', quality: 'dominant7', roman: 'IV7' },
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '5', quality: 'dominant7', roman: 'V7' },
            { degree: '4', quality: 'dominant7', roman: 'IV7' },
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '5', quality: 'dominant7', roman: 'V7' }
          ]
        },
        {
          id: 'eightBar', name: '8 小节布鲁斯', desc: '更紧凑的 I–IV–V 结构，适合快速练习。',
          chords: [
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '4', quality: 'dominant7', roman: 'IV7' },
            { degree: '4', quality: 'dominant7', roman: 'IV7' },
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '5', quality: 'dominant7', roman: 'V7' },
            { degree: '4', quality: 'dominant7', roman: 'IV7' }
          ]
        },
        {
          id: 'minorBlues', name: '小调布鲁斯', desc: 'i7–iv7–V7♯9，更阴暗、更现代的小调布鲁斯。',
          chords: [
            { degree: '1', quality: 'minor7', roman: 'i7' },
            { degree: '1', quality: 'minor7', roman: 'i7' },
            { degree: '1', quality: 'minor7', roman: 'i7' },
            { degree: '1', quality: 'minor7', roman: 'i7' },
            { degree: '4', quality: 'minor7', roman: 'iv7' },
            { degree: '4', quality: 'minor7', roman: 'iv7' },
            { degree: '1', quality: 'minor7', roman: 'i7' },
            { degree: '5', quality: 'sevenSharp9', roman: 'V7♯9' }
          ]
        },
        {
          id: 'turnaround', name: 'Turnaround', desc: 'I7–VI7–ii7–V7，布鲁斯结尾的经典回转。',
          chords: [
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '6', quality: 'dominant7', roman: 'VI7' },
            { degree: '2', quality: 'minor7', roman: 'ii7' },
            { degree: '5', quality: 'dominant7', roman: 'V7' }
          ]
        }
      ]
    },

    rock: {
      id: 'rock', name: '摇滚', en: 'ROCK', accent: '#ff6b64',
      signature: '小调五声 · 强力和弦 · 模进',
      tagline: '五声音阶与强力和弦的直给能量',
      description: '从五声小调到自然小调、和声小调，摇滚的音阶选择取决于你想表达的情绪。',
      tip: '记住 6 弦与 5 弦上的根音把位；同一把位先横向扩展五声音阶，再纵向连接。',
      defaultScale: 'minorPentatonic',
      scales: ['minorPentatonic', 'majorPentatonic', 'ionian', 'mixolydian', 'aeolian', 'harmonicMinor'],
      progressions: [
        {
          id: 'bVII', name: 'I–♭VII–IV–I', desc: '经典摇滚循环：A–G–D–A，适合开放和弦与五声 solo。',
          chords: [
            { degree: '1', quality: 'major', roman: 'I' },
            { degree: 'b7', quality: 'major', roman: '♭VII' },
            { degree: '4', quality: 'major', roman: 'IV' },
            { degree: '1', quality: 'major', roman: 'I' }
          ]
        },
        {
          id: 'axis', name: 'I–V–vi–IV', desc: '流行摇滚的“Axis”进行，旋律空间很大。',
          chords: [
            { degree: '1', quality: 'major', roman: 'I' },
            { degree: '5', quality: 'major', roman: 'V' },
            { degree: '6', quality: 'minor', roman: 'vi' },
            { degree: '4', quality: 'major', roman: 'IV' }
          ]
        },
        {
          id: 'power', name: '强力和弦 Riff', desc: '只用根音与五度，适合低音弦 riff 与闷音。',
          chords: [
            { degree: '1', quality: 'power5', roman: 'I5' },
            { degree: 'b7', quality: 'power5', roman: '♭VII5' },
            { degree: '4', quality: 'power5', roman: 'IV5' },
            { degree: '1', quality: 'power5', roman: 'I5' }
          ]
        },
        {
          id: 'oneFourFive', name: 'I–IV–V', desc: '最基础的蓝调/摇滚和声骨架。',
          chords: [
            { degree: '1', quality: 'major', roman: 'I' },
            { degree: '4', quality: 'major', roman: 'IV' },
            { degree: '5', quality: 'major', roman: 'V' }
          ]
        }
      ]
    },

    jazz: {
      id: 'jazz', name: '爵士', en: 'JAZZ', accent: '#e0ad4f',
      signature: 'ii–V–I · 七和弦 · 调式',
      tagline: '和弦与音阶是同一件事',
      description: '爵士把和弦与音阶视为一体：看到 m7 想 Dorian，看到属七想 Mixolydian 或 Altered。',
      tip: '用 ii–V–I 练习引导音：ii7 的 ♭3、V7 的 3 音、Imaj7 的 7 音，尽量用最小移动连接。',
      defaultScale: 'ionian',
      scales: ['ionian', 'dorian', 'mixolydian', 'lydian', 'aeolian', 'locrian', 'melodicMinor', 'harmonicMinor', 'lydianDominant', 'altered', 'wholeTone', 'bebopDominant', 'majorPentatonic', 'minorBlues'],
      progressions: [
        {
          id: 'twoFiveOne', name: 'ii–V–I', desc: '爵士和声的核心语法：小七 → 属七 → 大七。',
          chords: [
            { degree: '2', quality: 'minor7', roman: 'ii7' },
            { degree: '5', quality: 'dominant7', roman: 'V7' },
            { degree: '1', quality: 'major7', roman: 'Imaj7' }
          ]
        },
        {
          id: 'oneSixTwoFive', name: 'I–vi–ii–V', desc: 'Rhythm Changes 的 A 段骨架，循环感极强。',
          chords: [
            { degree: '1', quality: 'major7', roman: 'Imaj7' },
            { degree: '6', quality: 'minor7', roman: 'vi7' },
            { degree: '2', quality: 'minor7', roman: 'ii7' },
            { degree: '5', quality: 'dominant7', roman: 'V7' }
          ]
        },
        {
          id: 'jazzBlues', name: 'Jazz Blues', desc: '属七和弦组成的 4 小节布鲁斯核心。',
          chords: [
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '4', quality: 'dominant7', roman: 'IV7' },
            { degree: '1', quality: 'dominant7', roman: 'I7' },
            { degree: '5', quality: 'dominant7', roman: 'V7' }
          ]
        },
        {
          id: 'dorianVamp', name: 'Dorian Vamp', desc: 'i9–IV13，Modal Jazz 的开放和声。',
          chords: [
            { degree: '1', quality: 'minor9', roman: 'i9' },
            { degree: '4', quality: 'thirteen', roman: 'IV13' }
          ]
        }
      ]
    },

    mathrock: {
      id: 'mathrock', name: '数学摇滚', en: 'MATH ROCK', accent: '#22d3ee',
      signature: '开放和弦 · 延伸音 · 奇数拍',
      tagline: '干净音色里的错位与延伸',
      description: '数学摇滚常用干净音色、开放弦与延伸和弦：maj7、add9、9、sus 与 7sus4 让和声保持透明，再用 5/4、7/8 与切分制造错位。标准调弦下也能用这些把位练习。',
      tip: '先用 clean 音色慢速琶音，让开放弦持续发声；把 4/4 的句子改成 5/4 或 3+4 的 7/8，再练和弦切换。',
      defaultScale: 'ionian',
      scales: ['ionian', 'lydian', 'mixolydian', 'dorian', 'aeolian', 'majorPentatonic', 'minorPentatonic', 'harmonicMajor'],
      progressions: [
        {
          id: 'neverMeant', name: 'Midwest Emo 循环', desc: 'I–IV–V–vi–V，美式数学摇滚 / 中西部 emo 的经典循环。',
          chords: [
            { degree: '1', quality: 'major', roman: 'I' },
            { degree: '4', quality: 'major', roman: 'IV' },
            { degree: '5', quality: 'major', roman: 'V' },
            { degree: '6', quality: 'minor', roman: 'vi' },
            { degree: '5', quality: 'major', roman: 'V' }
          ]
        },
        {
          id: 'royalRoad', name: '王道进行', desc: 'IVmaj7–V7–iii7–vi7，日系数摇、emo 与城市流行的高频进行。',
          chords: [
            { degree: '4', quality: 'major7', roman: 'IVmaj7' },
            { degree: '5', quality: 'dominant7', roman: 'V7' },
            { degree: '3', quality: 'minor7', roman: 'iii7' },
            { degree: '6', quality: 'minor7', roman: 'vi7' }
          ]
        },
        {
          id: 'openAdd9', name: '开放加九', desc: 'Imaj7–IVadd9–vi9–V7sus4，用加九与挂留保持透明、悬空的和声色。',
          chords: [
            { degree: '1', quality: 'major7', roman: 'Imaj7' },
            { degree: '4', quality: 'add9', roman: 'IVadd9' },
            { degree: '6', quality: 'minor9', roman: 'vi9' },
            { degree: '5', quality: 'dominant7Sus4', roman: 'V7sus4' }
          ]
        },
        {
          id: 'oddMeter', name: '5/4 错位循环', desc: 'Imaj7–♭VIImaj7–IVadd9–V7sus4，适合 5/4 或 7/8 的循环。',
          chords: [
            { degree: '1', quality: 'major7', roman: 'Imaj7' },
            { degree: 'b7', quality: 'major7', roman: '♭VIImaj7' },
            { degree: '4', quality: 'add9', roman: 'IVadd9' },
            { degree: '5', quality: 'dominant7Sus4', roman: 'V7sus4' }
          ]
        },
        {
          id: 'lydianTapping', name: 'Lydian 点弦', desc: 'Imaj7♯11–ii7–IVmaj7–V7sus4，♯11 的悬浮色彩与开放把位。',
          chords: [
            { degree: '1', quality: 'major7Sharp11', roman: 'Imaj7♯11' },
            { degree: '2', quality: 'minor7', roman: 'ii7' },
            { degree: '4', quality: 'major7', roman: 'IVmaj7' },
            { degree: '5', quality: 'dominant7Sus4', roman: 'V7sus4' }
          ]
        }
      ]
    },

    prog: {
      id: 'prog', name: '前卫金属', en: 'PROG METAL', accent: '#a98bff',
      signature: '低音 riff · 调式色彩 · 奇数拍',
      tagline: '从压迫小调到明亮利底亚的张力',
      description: '前卫金属通过小调、和声小调、弗里吉亚属、利底亚与减音阶制造对比，常搭配低音弦 riff 与不对称节奏。',
      tip: '小调练习可加入 ♭2、♭6；切到利底亚时，把 ♯4 当作目标音，在根音持续或 I–II 推进上反复落点，再用闷音和休止塑造 riff。',
      defaultScale: 'aeolian',
      scales: ['aeolian', 'phrygian', 'harmonicMinor', 'phrygianDominant', 'lydian', 'dorian', 'locrian', 'diminishedHalfWhole', 'harmonicMajor', 'minorPentatonic'],
      progressions: [
        {
          id: 'epic', name: 'i–♭VI–♭III–♭VII', desc: '史诗感小调循环：Am–F–C–G。',
          chords: [
            { degree: '1', quality: 'minor', roman: 'i' },
            { degree: 'b6', quality: 'major', roman: '♭VI' },
            { degree: 'b3', quality: 'major', roman: '♭III' },
            { degree: 'b7', quality: 'major', roman: '♭VII' }
          ]
        },
        {
          id: 'harmonic', name: 'i–♭VII–♭VI–V', desc: '和声小调下行：Am–G–F–E，古典金属的张力。',
          chords: [
            { degree: '1', quality: 'minor', roman: 'i' },
            { degree: 'b7', quality: 'major', roman: '♭VII' },
            { degree: 'b6', quality: 'major', roman: '♭VI' },
            { degree: '5', quality: 'major', roman: 'V' }
          ]
        },
        {
          id: 'minorCadence', name: 'i–iv–♭VI–V', desc: '小调终止式，适合大段 solo 与管弦编曲。',
          chords: [
            { degree: '1', quality: 'minor', roman: 'i' },
            { degree: '4', quality: 'minor', roman: 'iv' },
            { degree: 'b6', quality: 'major', roman: '♭VI' },
            { degree: '5', quality: 'major', roman: 'V' }
          ]
        },
        {
          id: 'phrygianRiff', name: 'Phrygian Riff', desc: 'i5–♭II5–♭VI5–♭VII5，低音弦上的半音压迫。',
          chords: [
            { degree: '1', quality: 'power5', roman: 'i5' },
            { degree: 'b2', quality: 'power5', roman: '♭II5' },
            { degree: 'b6', quality: 'power5', roman: '♭VI5' },
            { degree: 'b7', quality: 'power5', roman: '♭VII5' }
          ]
        },
        {
          id: 'lydianMetalcore', name: 'Lydian Bright Riff', desc: 'I5–II5–Imaj7♯11–V5：用 I–II 的明亮推进凸显 ♯4；在根音持续与闷音休止之间切换。',
          chords: [
            { degree: '1', quality: 'power5', roman: 'I5' },
            { degree: '2', quality: 'power5', roman: 'II5' },
            { degree: '1', quality: 'major7Sharp11', roman: 'Imaj7♯11' },
            { degree: '5', quality: 'power5', roman: 'V5' }
          ]
        }
      ]
    },

    funk: {
      id: 'funk', name: '放克', en: 'FUNK', accent: '#f472b6',
      signature: '16 分切分 · 9 和弦 · Dorian',
      tagline: '16 分音符里的 Dorian 律动',
      description: 'Funk 吉他靠短促的切分、单音 riff 与 9 和弦色彩。Dorian 的 ♮6 与属九和弦是核心声音。',
      tip: '右手保持 16 分音符扫弦/闷音，左手只按需要发声的音；先练一个把位的 1–♭3–4–6 动机。',
      defaultScale: 'dorian',
      scales: ['dorian', 'mixolydian', 'minorPentatonic', 'minorBlues', 'majorPentatonic', 'aeolian', 'ionian'],
      progressions: [
        {
          id: 'i9IV9', name: 'i9–IV9', desc: 'Am9–D9，Funk 最经典的 Dorian 两和弦 vamp。',
          chords: [
            { degree: '1', quality: 'minor9', roman: 'i9' },
            { degree: '4', quality: 'dominant9', roman: 'IV9' }
          ]
        },
        {
          id: 'sevenSharp9', name: 'I7♯9 Vamp', desc: 'A7♯9–D9，Hendrix 式的脏 Funk 循环。',
          chords: [
            { degree: '1', quality: 'sevenSharp9', roman: 'I7♯9' },
            { degree: '4', quality: 'dominant9', roman: 'IV9' }
          ]
        },
        {
          id: 'i7IV7', name: 'i7–IV7', desc: 'Am7–D7，最适合练习 16 分音符切分。',
          chords: [
            { degree: '1', quality: 'minor7', roman: 'i7' },
            { degree: '4', quality: 'dominant7', roman: 'IV7' }
          ]
        },
        {
          id: 'funkBlues', name: 'Funk Blues', desc: 'I9–IV9–I9–V7♯9，把布鲁斯和 Funk 接在一起。',
          chords: [
            { degree: '1', quality: 'dominant9', roman: 'I9' },
            { degree: '4', quality: 'dominant9', roman: 'IV9' },
            { degree: '1', quality: 'dominant9', roman: 'I9' },
            { degree: '5', quality: 'sevenSharp9', roman: 'V7♯9' }
          ]
        },
        {
          id: 'thirteen', name: 'I13–IV13', desc: '用十三和弦的 3、♭7、13 音做短促切分。',
          chords: [
            { degree: '1', quality: 'thirteen', roman: 'I13' },
            { degree: '4', quality: 'thirteen', roman: 'IV13' }
          ]
        }
      ]
    }
  };

  /* ---------- 可移动和弦指型 ----------
     rootString: 0 = 6弦根音, 1 = 5弦根音, 2 = 4弦根音
     frets: 六根弦相对根音品的偏移，-1 = 不弹
     转调时把每个非 -1 偏移加上根音所在品格。
     ------------------------------------------------ */
  const CHORD_SHAPES = {
    major: [
      { id: 'e-shape', rootString: 0, frets: [0, 2, 2, 1, 0, 0] },
      { id: 'a-shape', rootString: 1, frets: [-1, 0, 2, 2, 2, 0] },
      { id: 'd-shape', rootString: 2, frets: [-1, -1, 0, 2, 3, 2] }
    ],
    minor: [
      { id: 'em-shape', rootString: 0, frets: [0, 2, 2, 0, 0, 0] },
      { id: 'am-shape', rootString: 1, frets: [-1, 0, 2, 2, 1, 0] },
      { id: 'dm-shape', rootString: 2, frets: [-1, -1, 0, 2, 3, 1] }
    ],
    power5: [
      { id: 'root6', rootString: 0, frets: [0, 2, 2, -1, -1, -1] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 2, 2, -1, -1] },
      { id: 'root4', rootString: 2, frets: [-1, -1, 0, 2, 2, -1] }
    ],
    sus2: [
      { id: 'root6', rootString: 0, frets: [0, 2, 4, 4, 0, 0] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 2, 2, 0, 0] }
    ],
    sus4: [
      { id: 'root6', rootString: 0, frets: [0, 2, 2, 2, 0, 0] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 2, 2, 3, 0] },
      { id: 'root4', rootString: 2, frets: [-1, -1, 0, 2, 3, 3] }
    ],
    dominant7Sus4: [
      { id: 'root6', rootString: 0, frets: [0, 0, 0, 4, 0, 0] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 0, 0, 5, -1] }
    ],
    add9: [
      { id: 'root6', rootString: 0, frets: [0, 2, 2, 1, 0, 2] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 2, 4, 2, 0] }
    ],
    six: [
      { id: 'root6', rootString: 0, frets: [0, 2, 2, 1, 2, 0] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 2, 2, 2, 2] },
      { id: 'root4', rootString: 2, frets: [-1, -1, 0, 2, 0, 2] }
    ],
    minorSix: [
      { id: 'root6', rootString: 0, frets: [0, 2, 2, 0, 2, 0] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 2, 2, 1, 2] },
      { id: 'root4', rootString: 2, frets: [-1, -1, 0, 2, 0, 1] }
    ],
    dominant7: [
      { id: 'e7-shape', rootString: 0, frets: [0, 2, 0, 1, 0, 0] },
      { id: 'a7-shape', rootString: 1, frets: [-1, 0, 2, 0, 2, 0] },
      { id: 'd7-shape', rootString: 2, frets: [-1, -1, 0, 2, 1, 2] }
    ],
    minor7: [
      { id: 'em7-shape', rootString: 0, frets: [0, 2, 0, 0, 0, 0] },
      { id: 'am7-shape', rootString: 1, frets: [-1, 0, 2, 0, 1, 0] },
      { id: 'dm7-shape', rootString: 2, frets: [-1, -1, 0, 2, 1, 1] }
    ],
    major7: [
      { id: 'emaj7-shape', rootString: 0, frets: [0, 2, 1, 1, 0, 0] },
      { id: 'amaj7-shape', rootString: 1, frets: [-1, 0, 2, 1, 2, 0] },
      { id: 'dmaj7-shape', rootString: 2, frets: [-1, -1, 0, 2, 2, 2] }
    ],
    halfDiminished: [
      { id: 'root6', rootString: 0, frets: [0, 1, 2, 0, 3, 0] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 1, 0, 1, 0] },
      { id: 'root4', rootString: 2, frets: [-1, -1, 0, 1, 1, 1] }
    ],
    diminished7: [
      { id: 'root6', rootString: 0, frets: [0, 1, 2, 0, 2, 0] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 1, 2, 1, 2] }
    ],
    diminished: [
      { id: 'root5', rootString: 1, frets: [-1, 0, 1, 2, 1, -1] }
    ],
    dominant9: [
      { id: 'root6', rootString: 0, frets: [0, 2, 0, 1, 0, 2] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 2, 4, 2, 3] }
    ],
    minor9: [
      { id: 'root6', rootString: 0, frets: [0, 2, 0, 0, 0, 2] }
    ],
    major9: [
      { id: 'root6', rootString: 0, frets: [0, 2, 1, 1, 0, 2] }
    ],
    thirteen: [
      { id: 'root6', rootString: 0, frets: [0, 2, 0, 1, 2, 2] },
      { id: 'root5', rootString: 1, frets: [-1, 0, 2, 0, 2, 2] }
    ],
    sevenSharp9: [
      { id: 'root6', rootString: 0, frets: [0, 2, 0, 1, 0, 3] }
    ],
    major7Sharp11: [
      { id: 'root6', rootString: 0, frets: [0, 1, 1, 1, 0, 2] }
    ]
  };

  global.AppData = { SCALES, CHORDS, STYLES, CHORD_SHAPES };
})(typeof window !== 'undefined' ? window : globalThis);
