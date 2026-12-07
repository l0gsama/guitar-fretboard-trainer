'use strict';

/*
 * 把 index.html + css/styles.css + js/*.js 合并成单文件 standalone.html。
 * 运行：node tools/build-standalone.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

let html = read('index.html');
const css = read('css/styles.css');

const linkTag = '<link rel="stylesheet" href="css/styles.css">';
if (html.indexOf(linkTag) === -1) throw new Error('index.html 中找不到 CSS link');
html = html.replace(linkTag, '<style>\n' + css + '\n</style>');

['theory', 'data', 'app'].forEach((name) => {
  const tag = '<script src="js/' + name + '.js"></script>';
  if (html.indexOf(tag) === -1) throw new Error('index.html 中找不到 ' + tag);
  html = html.replace(tag, '<script>\n' + read('js/' + name + '.js') + '\n</script>');
});

if (html.indexOf('href="css/') !== -1 || html.indexOf('src="js/') !== -1) {
  throw new Error('standalone.html 仍包含外部资源引用');
}

fs.writeFileSync(path.join(ROOT, 'standalone.html'), html, 'utf8');
console.log('standalone.html 已生成：' + Buffer.byteLength(html, 'utf8') + ' bytes');
