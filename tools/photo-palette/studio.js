'use strict';

const picker = document.querySelector('#photo');
const source = document.querySelector('#source');
const status = document.querySelector('#status');
const swatches = document.querySelector('#swatches');
const save = document.querySelector('#export');
const sample = '/assets/lake.webp';
const maxBytes = 18 * 1024 * 1024;
const count = document.querySelector('#count');
const feedback = document.querySelector('#feedback');
count.setAttribute('aria-label', pick('配色数量', 'Color count'));
count.disabled = true;
let colors = [];
let latestRequest = 0;

async function loadPalette(url, name, useObjectURL = false) {
  const request = ++latestRequest;
  status.textContent = pick('正在取色…', 'Extracting colors…');
  feedback.hidden = true;
  save.disabled = count.disabled = true;
  colors = [];
  swatches.replaceChildren();
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    if (request !== latestRequest) return;
    const canvas = source;
    const scale = Math.min(1, 640 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    source.setAttribute('aria-label', name);
    renderPalette();
    count.disabled = false;
    save.disabled = false;
    status.textContent = name;
  } catch {
    if (request === latestRequest) status.textContent = pick('无法读取这张图片，请换一张。', 'Could not read this image. Try another file.');
  } finally {
    if (useObjectURL) URL.revokeObjectURL(url);
  }
}

function renderPalette() {
    feedback.hidden = true;
    swatches.replaceChildren();
    // Color Thief reads the natural dimensions before drawing its canvas source.
    const canvas = Object.assign(source, {naturalWidth: source.width, naturalHeight: source.height});
    const context = canvas.getContext('2d');
    const sampled = new ColorThief().getPalette(canvas, Number(count.value), 4);
    const palette = sampled?.length ? sampled : [Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3))];
    colors = [...new Set(palette.map(rgb => '#' + rgb.map(value => value.toString(16).padStart(2, '0')).join('').toUpperCase()))];
    for (const color of colors) {
      const button = document.createElement('button');
      const chip = document.createElement('span');
      chip.style.backgroundColor = color;
      button.append(chip, color);
      button.setAttribute('aria-label', pick('复制 ', 'Copy ') + color);
      button.onclick = async () => {
        swatches.querySelector('.selected')?.classList.remove('selected');
        button.classList.add('selected');
        feedback.hidden = false;
        try {
          await navigator.clipboard.writeText(color);
          feedback.textContent = pick('已复制 ', 'Copied ') + color;
        } catch {
          feedback.textContent = pick('可以手动复制：', 'Copy manually: ') + color;
        }
      };
      swatches.append(button);
    }
}
count.onchange = renderPalette;

picker.onchange = () => {
  const file = picker.files[0];
  if (!file) return;
  picker.value = '';
  if (file.size > maxBytes) {
    status.textContent = pick('请选择小于 18 MB 的照片。', 'Choose a photo smaller than 18 MB.');
    return;
  }
  loadPalette(URL.createObjectURL(file), file.name, true);
};
const useSample = () => loadPalette(sample, pick('山水示例', 'Landscape sample'));
document.querySelector('#example').onclick = useSample;
save.onclick = () => {
  const stylesheet = ':root {\n' + colors.map((color, index) => '  --palette-' + (index + 1) + ': ' + color + ';').join('\n') + '\n}\n';
  downloadFile('garyy-palette.css', new Blob([stylesheet], {type: 'text/css'}));
};
useSample();
document.querySelector('main').hidden = false;
