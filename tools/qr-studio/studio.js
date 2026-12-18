'use strict';

const input = document.querySelector('#content');
const level = document.querySelector('#level');
const preview = document.querySelector('#preview');
const status = document.querySelector('#status');
const png = document.querySelector('#png');
const svg = document.querySelector('#svg');
const quietZone = 4;
let currentCode;

qrcode.stringToBytes = content => Array.from(new TextEncoder().encode(content));

const capacity = document.querySelector('#capacity');
const placeholder = document.querySelector('#placeholder');
preview.setAttribute('aria-label', pick('二维码预览', 'QR code preview'));
let timer;
function renderCode() {
  clearTimeout(timer);
  currentCode = null;
  const text = input.value;
  const bytes = new TextEncoder().encode(text).length;
  // Maximum byte-mode capacity of a version 40 QR symbol.
  const limit = level.value === 'H' ? 1273 : 2331;
  capacity.textContent = bytes + ' / ' + limit + pick(' 字节', ' bytes');
  capacity.classList.toggle('over', bytes > limit);
  if (bytes > limit) {
    status.textContent = pick('内容过长，请减少 ', 'Reduce content by ') + (bytes-limit) + pick(' 字节。', ' bytes.');
  } else if (!text.trim()) {
    status.textContent = pick('请输入文字或网址。', 'Enter text or a URL.');
  } else {
    try {
      const code = qrcode(0, level.value);
      code.addData(text, 'Byte');
      code.make();
      currentCode = code;
      const size = code.getModuleCount();
      const scale = Math.max(1, Math.floor(960 / (size + quietZone * 2)));
      preview.width = preview.height = (size + quietZone * 2) * scale;
      const context = preview.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, preview.width, preview.height);
      context.fillStyle = '#182f44';
      for (let row = 0; row < size; row++) {
        for (let column = 0; column < size; column++) {
          if (code.isDark(row, column)) {
            context.fillRect((column + quietZone) * scale, (row + quietZone) * scale, scale, scale);
          }
        }
      }
      status.textContent = pick('已生成。', 'QR code ready.') + ' ' + size + ' × ' + size;
    } catch {
      status.textContent = pick('内容太长，请缩短文字或选用标准容错。', 'Shorten the text or choose standard correction.');
    }
  }
  placeholder.hidden = !!currentCode;
  placeholder.textContent = currentCode ? '' : status.textContent;
  png.disabled = svg.disabled = preview.hidden = !currentCode;
}

input.addEventListener('input', () => {
  clearTimeout(timer);
  if (input.value.length < 100) return renderCode();
  currentCode = null;
  png.disabled = svg.disabled = preview.hidden = true;
  placeholder.hidden = false;
  placeholder.textContent = status.textContent = pick('生成中…', 'Generating…');
  timer = setTimeout(renderCode, 160);
});
level.addEventListener('change', renderCode);
png.onclick = () => preview.toBlob(blob => {
  if (blob) downloadFile('garyy-qr.png', blob);
}, 'image/png');
svg.onclick = () => {
  if (!currentCode) return;
  downloadFile('garyy-qr.svg', new Blob([currentCode.createSvgTag(2, quietZone * 2)], {type: 'image/svg+xml'}));
};

renderCode();
document.querySelector('main').hidden = false;
