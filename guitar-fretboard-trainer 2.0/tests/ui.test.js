'use strict';

/*
 * 无依赖 UI 冒烟测试：用无头 Edge + Chrome DevTools Protocol
 * 验证渲染、曲风/调式/把位切换、标签模式、和弦选择、帮助弹窗与截图。
 *
 * 运行：
 *   node tests/ui.test.js
 *
 * 注意：Windows 上无头 Edge 需要能创建子进程/命名管道；如果被沙箱拦截，
 * 需要在允许浏览器启动的权限下运行。
 */

const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = path.resolve(__dirname, '..');
const PAGE_FILE = process.env.STANDALONE ? 'standalone.html' : 'index.html';
const PAGE_URL = 'file:///' + path.join(ROOT, PAGE_FILE).replace(/\\/g, '/');
const PORT = 9333;
const PROFILE = path.join(os.tmpdir(), 'fretboard-atlas-ui-test-' + process.pid);

let passed = 0;
let failed = 0;
const pageErrors = [];

function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log('  \u2713 ' + name);
  } else {
    failed += 1;
    console.log('  \u2717 ' + name + (detail ? '  -> ' + detail : ''));
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForJson(url, timeout) {
  const started = Date.now();
  while (Date.now() - started < (timeout || 15000)) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.json();
    } catch (error) {
      /* browser is still starting */
    }
    await sleep(200);
  }
  throw new Error('等待浏览器调试端口超时：' + url);
}

async function waitFor(checkFn, timeout, interval) {
  const started = Date.now();
  while (Date.now() - started < (timeout || 8000)) {
    if (await checkFn()) return true;
    await sleep(interval || 100);
  }
  return false;
}

function connectCdp(wsUrl) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(wsUrl);
    const pending = new Map();
    let nextId = 1;

    socket.addEventListener('open', () => {
      resolve({
        send(method, params) {
          return new Promise((resolveSend, rejectSend) => {
            const id = nextId;
            nextId += 1;
            pending.set(id, { resolve: resolveSend, reject: rejectSend });
            socket.send(JSON.stringify({ id, method, params: params || {} }));
          });
        },
        onEvent(listener) {
          socket.addEventListener('message', (event) => {
            let message;
            try { message = JSON.parse(event.data); } catch (error) { return; }
            if (!message.id && message.method) listener(message);
          });
        },
        close() { socket.close(); }
      });
    });

    socket.addEventListener('message', (event) => {
      let message;
      try { message = JSON.parse(event.data); } catch (error) { return; }
      if (!message.id) return;
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(message.error.message));
      else entry.resolve(message.result);
    });

    socket.addEventListener('error', () => reject(new Error('CDP WebSocket 连接失败')));
  });
}

async function main() {
  if (!fs.existsSync(EDGE)) throw new Error('找不到 Edge：' + EDGE);
  fs.rmSync(PROFILE, { recursive: true, force: true });

  const edge = spawn(EDGE, [
    '--headless=new',
    '--disable-gpu',
    '--autoplay-policy=no-user-gesture-required',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + PROFILE,
    'about:blank'
  ], { stdio: 'ignore' });

  let cdp;
  try {
    const targets = await waitForJson('http://127.0.0.1:' + PORT + '/json/list');
    const pageTarget = targets.find((target) => target.type === 'page');
    if (!pageTarget) throw new Error('没有找到可调试的页面目标');

    cdp = await connectCdp(pageTarget.webSocketDebuggerUrl);

    cdp.onEvent((message) => {
      if (message.method === 'Runtime.exceptionThrown') {
        const details = message.params.exceptionDetails || {};
        pageErrors.push(details.exception && details.exception.description
          ? details.exception.description
          : details.text || '未知页面异常');
      }
      if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        pageErrors.push(message.params.args.map((arg) => arg.value || arg.description || '').join(' '));
      }
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
        pageErrors.push(message.params.entry.text);
      }
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false
    });
    await cdp.send('Page.navigate', { url: PAGE_URL });

    async function evaluate(expression) {
      const result = await cdp.send('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true
      });
      if (result.exceptionDetails) {
        const text = result.exceptionDetails.exception
          ? result.exceptionDetails.exception.description
          : result.exceptionDetails.text;
        throw new Error('页面脚本异常：' + text);
      }
      return result.result.value;
    }

    async function click(selector) {
      const expression = '(() => { var el = document.querySelector(' + JSON.stringify(selector) + ');' +
        ' if (!el) return false; el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); return true; })()';
      const found = await evaluate(expression);
      if (!found) throw new Error('点击失败，找不到：' + selector);
      await sleep(90);
    }

    async function selectValue(selector, value) {
      const expression = '(() => { var el = document.querySelector(' + JSON.stringify(selector) + ');' +
        ' if (!el) return false; el.value = ' + JSON.stringify(value) + ';' +
        ' el.dispatchEvent(new Event("change", { bubbles: true })); return true; })()';
      const found = await evaluate(expression);
      if (!found) throw new Error('找不到下拉框：' + selector);
      await sleep(90);
    }

    const ready = await waitFor(async () => evaluate(
      'document.readyState === "complete" && !!document.querySelector(".style-card")'
    ), 10000);
    if (!ready) throw new Error('页面没有完成渲染');
    await sleep(250);

    console.log('\n[1] 首屏渲染');
    const initial = await evaluate(`(() => ({
      title: document.querySelector('#scaleTitle').textContent.replace(/\\s+/g, ' ').trim(),
      styleCards: document.querySelectorAll('.style-card').length,
      rootButtons: document.querySelectorAll('.root-btn').length,
      chordCards: document.querySelectorAll('.chord-card').length,
      dots: document.querySelectorAll('.note-dot').length,
      frets: Array.from(document.querySelectorAll('.fret-number')).map(function (el) { return el.textContent; }),
      activeLabel: document.querySelector('[data-label-mode].active').getAttribute('data-label-mode'),
      activeStyle: document.querySelector('.style-card.active').getAttribute('data-style'),
      scaleValue: document.querySelector('#scaleSelect').value
    }))()`);
    check('标题为 A 小调布鲁斯音阶', initial.title.indexOf('A') === 0 && initial.title.indexOf('小调布鲁斯音阶') > -1, initial.title);
    check('6 张曲风卡片', initial.styleCards === 6, String(initial.styleCards));
    check('12 个主音按钮', initial.rootButtons === 12, String(initial.rootButtons));
    check('12 小节进行有 12 个和弦', initial.chordCards === 12, String(initial.chordCards));
    check('指板渲染出音点', initial.dots > 40, String(initial.dots));
    check('15 品刻度完整', initial.frets.length === 15 && initial.frets[14] === '15', initial.frets.join(','));
    check('默认音名标签', initial.activeLabel === 'name', initial.activeLabel);
    check('默认布鲁斯曲风', initial.activeStyle === 'blues', initial.activeStyle);
    check('默认小调布鲁斯音阶', initial.scaleValue === 'minorBlues', initial.scaleValue);

    console.log('\n[2] 曲风 / 主音 / 音阶切换');
    await click('[data-style="jazz"]');
    let jazz = await evaluate(`(() => ({
      title: document.querySelector('#scaleTitle').textContent.replace(/\\s+/g, ' ').trim(),
      style: document.querySelector('.style-card.active').getAttribute('data-style'),
      scale: document.querySelector('#scaleSelect').value,
      chordCards: document.querySelectorAll('.chord-card').length
    }))()`);
    check('切换到爵士', jazz.style === 'jazz', jazz.style);
    check('爵士默认大调音阶', jazz.scale === 'ionian' && jazz.title.indexOf('大调音阶') > -1, jazz.title);
    check('爵士 ii-V-I 有和弦卡片', jazz.chordCards >= 3, String(jazz.chordCards));

    await click('[data-root="3"]');
    const rootState = await evaluate(`(() => ({
      title: document.querySelector('#scaleTitle').textContent.replace(/\\s+/g, ' ').trim(),
      activeRoot: document.querySelector('.root-btn.active .root-primary').textContent
    }))()`);
    check('主音切到 E♭', rootState.activeRoot === 'E♭' && rootState.title.indexOf('E♭') === 0, rootState.activeRoot + ' | ' + rootState.title);

    await selectValue('#scaleSelect', 'dorian');
    const dorian = await evaluate(`(() => ({
      title: document.querySelector('#scaleTitle').textContent.replace(/\\s+/g, ' ').trim(),
      formula: document.querySelector('#scaleFormula').textContent.replace(/\\s+/g, ' ').trim()
    }))()`);
    check('切换为多利亚音阶', dorian.title.indexOf('多利亚') > -1, dorian.title);
    check('音阶构成包含 ♭3 与 ♭7', /♭3/.test(dorian.formula) && /♭7/.test(dorian.formula), dorian.formula);

    console.log('\n[2b] 数学摇滚曲风');
    await click('[data-style="mathrock"]');
    const mathrock = await evaluate(`(() => ({
      style: document.querySelector('.style-card.active').getAttribute('data-style'),
      kicker: document.querySelector('#scaleKicker').textContent.replace(/\\s+/g, ' ').trim(),
      title: document.querySelector('#scaleTitle').textContent.replace(/\\s+/g, ' ').trim(),
      scale: document.querySelector('#scaleSelect').value,
      tabs: Array.from(document.querySelectorAll('#progressionTabs [data-progression]')).map(function (el) {
        return el.textContent.replace(/\\s+/g, ' ').trim();
      }),
      cards: document.querySelectorAll('.chord-card').length,
      symbols: Array.from(document.querySelectorAll('.chord-card .chord-symbol')).map(function (el) { return el.textContent; })
    }))()`);
    check('数学摇滚替换融合爵士', mathrock.style === 'mathrock', mathrock.style);
    check('融合爵士入口已移除', await evaluate('!document.querySelector(\'[data-style="fusion"]\') && document.body.textContent.indexOf("融合爵士") === -1'));
    check('数学摇滚默认大调音阶', mathrock.scale === 'ionian', mathrock.scale);
    check('数学摇滚标题不重复“音阶”', mathrock.title.indexOf('音阶音阶') === -1, mathrock.title);
    check('数学摇滚有 5 条进行', mathrock.tabs.length === 5, String(mathrock.tabs.length));
    check('Midwest Emo 循环有 5 个和弦', mathrock.cards === 5, mathrock.symbols.join(' '));

    await click('[data-progression="2"]');
    const openAdd9 = await evaluate(`(() => ({
      meta: document.querySelector('#progressionMeta').textContent.replace(/\\s+/g, ' ').trim(),
      symbols: Array.from(document.querySelectorAll('.chord-card .chord-symbol')).map(function (el) { return el.textContent; })
    }))()`);
    check('开放加九进行包含 7sus4', openAdd9.symbols.some(function (symbol) { return symbol.indexOf('7sus4') > -1; }), openAdd9.symbols.join(' '));
    check('开放加九进行说明同步', openAdd9.meta.indexOf('开放加九') > -1, openAdd9.meta);

    await click('[data-chord="3"]');
    const susDetail = await evaluate(`(() => ({
      symbol: document.querySelector('.detail-symbol').textContent,
      formula: document.querySelector('.detail-formula') ? document.querySelector('.detail-formula').textContent.replace(/\\s+/g, ' ').trim() : '',
      voicings: document.querySelectorAll('.voicing-card').length
    }))()`);
    check('7sus4 和弦详情可打开', susDetail.symbol.indexOf('7sus4') > -1, susDetail.symbol);
    check('7sus4 有指型图', susDetail.voicings >= 1, String(susDetail.voicings));

    const mathrockMetrics = await cdp.send('Page.getLayoutMetrics');
    const contentSize = mathrockMetrics.cssContentSize || mathrockMetrics.contentSize;
    const mathrockShot = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: 1440, height: Math.ceil(contentSize.height), scale: 1 }
    });
    fs.writeFileSync(path.join(ROOT, 'shots', 'ui-mathrock.png'), Buffer.from(mathrockShot.data, 'base64'));
    check('生成数学摇滚整页截图 shots/ui-mathrock.png', fs.existsSync(path.join(ROOT, 'shots', 'ui-mathrock.png')));

    await click('[data-style="blues"]');
    console.log('\n[3] 音名 / 唱名 / 音级标签');
    await click('[data-label-mode="solfege"]');
    const solfege = await evaluate(`(() => ({
      active: document.querySelector('[data-label-mode].active').getAttribute('data-label-mode'),
      labels: Array.from(document.querySelectorAll('.note-dot .dot-note')).slice(0, 40).map(function (el) { return el.textContent; })
    }))()`);
    const validSolfege = solfege.labels.every((label) => /^(♯|♭)?(do|re|mi|fa|sol|la|si)$/.test(label));
    check('唱名按钮激活', solfege.active === 'solfege', solfege.active);
    check('指板音点显示唱名', solfege.labels.length > 0 && validSolfege, solfege.labels.slice(0, 8).join(' '));

    await click('[data-label-mode="degree"]');
    const degree = await evaluate(`(() => ({
      active: document.querySelector('[data-label-mode].active').getAttribute('data-label-mode'),
      labels: Array.from(document.querySelectorAll('.note-dot .dot-note')).slice(0, 40).map(function (el) { return el.textContent; })
    }))()`);
    check('音级按钮激活', degree.active === 'degree', degree.active);
    check('指板音点显示音级', degree.labels.indexOf('1') > -1 && degree.labels.some((label) => /♭/.test(label)), degree.labels.slice(0, 8).join(' '));

    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }))`);
    await sleep(90);
    const afterN = await evaluate(`document.querySelector('[data-label-mode].active').getAttribute('data-label-mode')`);
    check('按 N 循环回音名', afterN === 'name', afterN);

    console.log('\n[4] 和弦进行 / 把位');
    await click('[data-style="blues"]');
    await click('[data-root="9"]');
    await click('[data-chord="4"]');
    const chord = await evaluate(`(() => ({
      symbol: document.querySelector('.detail-symbol').textContent,
      tones: document.querySelector('.tone-chip-row').textContent.replace(/\\s+/g, ' ').trim(),
      activeCards: document.querySelectorAll('.chord-card.active').length
    }))()`);
    check('选中第 5 小节 D7', chord.symbol === 'D7', chord.symbol);
    check('D7 组成音包含 D F♯ A C', ['D', 'F♯', 'A', 'C'].every((name) => chord.tones.indexOf(name) > -1), chord.tones);
    check('只有一个和弦卡片处于选中态', chord.activeCards === 1, String(chord.activeCards));

    await click('[data-progression="1"]');
    const eightBar = await evaluate(`(() => ({
      cards: document.querySelectorAll('.chord-card').length,
      meta: document.querySelector('#progressionMeta').textContent.replace(/\\s+/g, ' ').trim()
    }))()`);
    check('切换到 8 小节布鲁斯', eightBar.cards === 8, String(eightBar.cards));
    check('进行说明同步更新', eightBar.meta.indexOf('8 小节') > -1, eightBar.meta);

    await click('[data-style="blues"]');
    await selectValue('#fretRange', '12');
    const range = await evaluate(`(() => ({
      frets: document.querySelectorAll('.fret-number').length,
      last: Array.from(document.querySelectorAll('.fret-number')).pop().textContent,
      footer: document.querySelector('#footerRange').textContent
    }))()`);
    check('品格范围切换为 12 品', range.frets === 12 && range.last === '12', range.frets + ' / ' + range.last);
    check('页脚范围同步更新', range.footer.indexOf('12') > -1, range.footer);

    const clicked = await evaluate(`(() => {
      var dot = document.querySelector('.note-dot[data-string="0"][data-fret="5"]');
      if (!dot) return false;
      dot.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      return true;
    })()`);
    await sleep(100);
    const inspector = await evaluate(`document.querySelector('#noteInspector').textContent.replace(/\\s+/g, ' ').trim()`);
    check('点击指板音点更新检查器', clicked && inspector.indexOf('6 弦') > -1 && inspector.indexOf('5 品') > -1, inspector);

    console.log('\n[5] 进行把位视图');
    await click('[data-style="blues"]');
    await click('[data-root="9"]');
    await selectValue('#fretRange', '15');
    await click('[data-fret-view="progression"]');
    await sleep(180);
    const progression = await evaluate(`(() => ({
      activeView: document.querySelector('[data-fret-view].active').getAttribute('data-fret-view'),
      title: document.querySelector('#scaleTitle').textContent.replace(/\\s+/g, ' ').trim(),
      barVisible: !document.querySelector('#positionBar').hidden,
      positionButtons: document.querySelectorAll('[data-position]').length,
      activePosition: document.querySelector('[data-position].active').getAttribute('data-position'),
      boxes: document.querySelectorAll('.position-box').length,
      notes: document.querySelectorAll('.position-note').length,
      chips: Array.from(document.querySelectorAll('.progression-chip b')).map(function (el) { return el.textContent; }),
      summary: document.querySelector('#positionSummary').textContent.replace(/\\s+/g, ' ').trim()
    }))()`);
    check('切到进行把位视图', progression.activeView === 'progression', progression.activeView);
    check('标题标明进行把位', progression.title.indexOf('进行把位') > -1, progression.title);
    check('把位选择器出现且默认 5 品', progression.barVisible && progression.positionButtons === 6 && progression.activePosition === '5', JSON.stringify(progression));
    check('指板叠出进行和弦把位', progression.boxes >= 3 && progression.notes >= 9, progression.boxes + ' / ' + progression.notes);
    check('图例包含 A7 / D7 / E7', ['A7', 'D7', 'E7'].every(function (symbol) { return progression.chips.indexOf(symbol) > -1; }), progression.chips.join(','));
    check('把位摘要显示和弦数', progression.summary.indexOf('5 品把位') > -1 && progression.summary.indexOf('3 个和弦') > -1, progression.summary);

    await evaluate(`(() => {
      var wrap = document.querySelector('#fretboardWrap');
      var box = wrap.getBoundingClientRect();
      window.scrollTo(0, window.scrollY + box.top - 120);
      return true;
    })()`);
    await sleep(250);
    const progressionFiveShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ROOT, 'shots', 'ui-progression-5.png'), Buffer.from(progressionFiveShot.data, 'base64'));
    check('生成默认 5 品把位截图 shots/ui-progression-5.png', fs.existsSync(path.join(ROOT, 'shots', 'ui-progression-5.png')));

    await click('[data-position="0"]');
    const openPosition = await evaluate(`(() => ({
      active: document.querySelector('[data-position].active').getAttribute('data-position'),
      summary: document.querySelector('#positionSummary').textContent.replace(/\\s+/g, ' ').trim(),
      boxes: document.querySelectorAll('.position-box').length
    }))()`);
    check('切换到开放把位', openPosition.active === '0' && openPosition.summary.indexOf('开放把位') > -1 && openPosition.boxes >= 3, JSON.stringify(openPosition));

    const clickedLegend = await evaluate(`(() => {
      var chip = Array.from(document.querySelectorAll('.progression-chip')).find(function (item) {
        var label = item.querySelector('b');
        return label && label.textContent === 'D7';
      });
      if (!chip) return false;
      chip.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      return true;
    })()`);
    if (!clickedLegend) throw new Error('找不到 D7 把位图例');
    await sleep(120);
    const legendSelect = await evaluate(`(() => ({
      symbol: document.querySelector('.detail-symbol').textContent,
      activeChip: document.querySelector('.progression-chip.active b').textContent
    }))()`);
    check('点击把位图例切换当前和弦', legendSelect.symbol === 'D7' && legendSelect.activeChip === 'D7', JSON.stringify(legendSelect));

    await evaluate(`(() => {
      var wrap = document.querySelector('#fretboardWrap');
      var box = wrap.getBoundingClientRect();
      window.scrollTo(0, window.scrollY + box.top - 120);
      return true;
    })()`);
    await sleep(250);
    const progressionShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ROOT, 'shots', 'ui-progression.png'), Buffer.from(progressionShot.data, 'base64'));
    check('生成进行把位截图 shots/ui-progression.png', fs.existsSync(path.join(ROOT, 'shots', 'ui-progression.png')));

    await click('[data-fret-view="scale"]');
    const backToScale = await evaluate(`(() => ({
      activeView: document.querySelector('[data-fret-view].active').getAttribute('data-fret-view'),
      boxes: document.querySelectorAll('.position-box').length,
      barVisible: !document.querySelector('#positionBar').hidden,
      title: document.querySelector('#scaleTitle').textContent.replace(/\\s+/g, ' ').trim()
    }))()`);
    check('切回音阶视图并清除把位层', backToScale.activeView === 'scale' && backToScale.boxes === 0 && backToScale.barVisible === false && backToScale.title.indexOf('音阶') > -1, JSON.stringify(backToScale));

    console.log('\n[6] 帮助 / 试听');
    await click('#helpBtn');
    const helpOpen = await evaluate(`document.querySelector('#helpDialog').open === true`);
    check('帮助弹窗打开', helpOpen, String(helpOpen));
    await click('#closeHelp');
    const helpClosed = await evaluate(`document.querySelector('#helpDialog').open === false`);
    check('帮助弹窗关闭', helpClosed, String(helpClosed));

    await click('#playScale');
    await sleep(220);
    const scalePlaying = await evaluate(`({
      active: document.querySelector('#playScale').classList.contains('is-playing'),
      label: document.querySelector('#playScale .play-label').textContent,
      toast: document.querySelector('#toast').textContent,
      highlighted: document.querySelectorAll('.note-dot.is-playing').length
    })`);
    check('音阶试听进入播放态', scalePlaying.active && scalePlaying.label === '停止', JSON.stringify(scalePlaying));
    check('音阶试听高亮指板音点', scalePlaying.highlighted > 0, String(scalePlaying.highlighted));
    check('音阶试听说明包含上行+下行', scalePlaying.toast.indexOf('上行+下行') > -1, scalePlaying.toast);

    await click('#playScale');
    await sleep(100);
    const scaleStopped = await evaluate(`({
      active: document.querySelector('#playScale').classList.contains('is-playing'),
      label: document.querySelector('#playScale .play-label').textContent,
      highlighted: document.querySelectorAll('.note-dot.is-playing').length
    })`);
    check('再次点击可停止音阶试听', !scaleStopped.active && scaleStopped.label === '试听音阶' && scaleStopped.highlighted === 0, JSON.stringify(scaleStopped));

    await click('#playChord');
    await sleep(220);
    const chordPlaying = await evaluate(`({
      active: document.querySelector('#playChord').classList.contains('is-playing'),
      label: document.querySelector('#playChord .play-label').textContent
    })`);
    check('和弦试听进入播放态', chordPlaying.active && chordPlaying.label === '停止', JSON.stringify(chordPlaying));

    await sleep(350);
    const toast = await evaluate(`document.querySelector('#toast').textContent`);
    check('试听按钮未报“不支持”', toast.indexOf('不支持') === -1, toast);

    const volumeBefore = await evaluate(`document.querySelector('#volumeRange').value`);
    await evaluate(`(() => {
      var range = document.querySelector('#volumeRange');
      range.value = '55';
      range.dispatchEvent(new Event('input', { bubbles: true }));
      range.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    await sleep(100);
    const volumeAfter = await evaluate(`({ value: document.querySelector('#volumeRange').value, text: document.querySelector('#volumeValue').textContent })`);
    check('音量控制存在且可调', volumeBefore === '80' && volumeAfter.value === '55' && volumeAfter.text === '55', JSON.stringify({ volumeBefore, volumeAfter }));

    console.log('\n[6] 控制台');
    check('页面无脚本异常 / error 日志', pageErrors.length === 0, pageErrors.join(' | '));

    console.log('\n[7] 截图');
    await click('[data-style="blues"]');
    await click('[data-root="9"]');
    await selectValue('#fretRange', '15');
    await evaluate(`(() => {
      var range = document.querySelector('#volumeRange');
      range.value = '80';
      range.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#toast').classList.remove('show');
      return true;
    })()`);
    await evaluate('window.scrollTo(0, 0)');
    await sleep(250);
    const metrics = await cdp.send('Page.getLayoutMetrics');
    const content = metrics.cssContentSize;
    const screenshot = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: {
        x: 0,
        y: 0,
        width: 1440,
        height: Math.ceil(content.height),
        scale: 1
      }
    });
    fs.mkdirSync(path.join(ROOT, 'shots'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'shots', 'ui-full.png'), Buffer.from(screenshot.data, 'base64'));
    check('生成整页截图 shots/ui-full.png', fs.existsSync(path.join(ROOT, 'shots', 'ui-full.png')));

    console.log('\n[8] 移动端布局');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true
    });
    await cdp.send('Page.reload', { ignoreCache: true });
    await waitFor(async () => evaluate(
      'document.readyState === "complete" && !!document.querySelector(".style-card")'
    ), 10000);
    await sleep(300);
    const mobile = await evaluate(`(() => ({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      styleCards: document.querySelectorAll('.style-card').length,
      fretboardScroll: document.querySelector('#fretboardWrap').scrollWidth >= document.querySelector('#fretboardWrap').clientWidth,
      scrollHint: getComputedStyle(document.querySelector('.fretboard-scroll-hint')).display !== 'none'
    }))()`);
    check('移动端页面无横向溢出', mobile.scrollWidth <= mobile.innerWidth + 2, mobile.scrollWidth + ' / ' + mobile.innerWidth);
    check('移动端曲风卡片完整', mobile.styleCards === 6, String(mobile.styleCards));
    check('指板保留横向滚动', mobile.fretboardScroll === true, String(mobile.fretboardScroll));
    check('移动端显示滑动提示', mobile.scrollHint === true, String(mobile.scrollHint));
    const mobileShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ROOT, 'shots', 'ui-mobile.png'), Buffer.from(mobileShot.data, 'base64'));
    check('生成移动端截图 shots/ui-mobile.png', fs.existsSync(path.join(ROOT, 'shots', 'ui-mobile.png')));

    await evaluate(`(() => {
      var wrap = document.querySelector('#fretboardWrap');
      var box = wrap.getBoundingClientRect();
      window.scrollTo(0, window.scrollY + box.top - 120);
      return true;
    })()`);
    await sleep(250);
    const mobileBoardShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ROOT, 'shots', 'ui-mobile-fretboard.png'), Buffer.from(mobileBoardShot.data, 'base64'));
    check('生成移动端指板截图 shots/ui-mobile-fretboard.png', fs.existsSync(path.join(ROOT, 'shots', 'ui-mobile-fretboard.png')));

    await click('[data-fret-view="progression"]');
    await sleep(180);
    const mobileProgression = await evaluate(`(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      barVisible: !document.querySelector('#positionBar').hidden,
      positionButtons: document.querySelectorAll('[data-position]').length,
      boxes: document.querySelectorAll('.position-box').length,
      summary: document.querySelector('#positionSummary').textContent.replace(/\\s+/g, ' ').trim()
    }))()`);
    check('移动端进行把位不横向溢出', mobileProgression.scrollWidth <= mobileProgression.innerWidth + 2, mobileProgression.scrollWidth + ' / ' + mobileProgression.innerWidth);
    check('移动端把位选择器与和弦层可见', mobileProgression.barVisible && mobileProgression.positionButtons === 6 && mobileProgression.boxes >= 3, JSON.stringify(mobileProgression));
    check('移动端把位摘要正常', mobileProgression.summary.indexOf('5 品把位') > -1 && mobileProgression.summary.indexOf('3 个和弦') > -1, mobileProgression.summary);
    const mobileProgressionShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(ROOT, 'shots', 'ui-mobile-progression.png'), Buffer.from(mobileProgressionShot.data, 'base64'));
    check('生成移动端进行把位截图 shots/ui-mobile-progression.png', fs.existsSync(path.join(ROOT, 'shots', 'ui-mobile-progression.png')));

    console.log('\n结果：' + passed + ' 项通过，' + failed + ' 项失败');
    if (failed) process.exitCode = 1;
  } finally {
    if (cdp) {
      try { await cdp.send('Browser.close'); } catch (error) { /* ignore */ }
      cdp.close();
    }
    await sleep(300);
    try { edge.kill(); } catch (error) { /* ignore */ }
    await sleep(500);
    try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (error) { /* Edge may still hold the temp profile */ }
  }
}

main().catch((error) => {
  console.error('\nUI 测试运行失败：' + error.stack);
  process.exitCode = 1;
});
