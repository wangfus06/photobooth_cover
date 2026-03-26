// ===== Elements =====
const screens = {
  home: document.getElementById('screen-home'),
  capture: document.getElementById('screen-capture'),
  downloading: document.getElementById('screen-downloading'),
  done: document.getElementById('screen-done'),
};

const btnStart = document.getElementById('btnStart');
const btnCapture = document.getElementById('btnCapture');
const btnDownload = document.getElementById('btnDownload');
const btnRetake = document.getElementById('btnRetake');
const btnPrevTpl = document.getElementById('btnPrevTpl');
const btnNextTpl = document.getElementById('btnNextTpl');
const btnHome = document.getElementById('btnHome');

const video = document.getElementById('video');
const countdownEl = document.getElementById('countdown');

const stripPreview = document.getElementById('stripPreview');
const stripOut = document.getElementById('stripOut');
const stripFinal = document.getElementById('stripFinal');
const printSound = document.getElementById('printSound');
const shutterSound = document.getElementById('shutterSound');

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// ===== Config =====
const TEMPLATES = [
  'assets/VMU.PNG',
  'assets/template2.PNG',
  'assets/template3.PNG',
];

let templateIndex = 0;

const STRIP_W = 300;
const STRIP_H = 900;

const PHOTO_W = 270;
const PHOTO_H = 202.5;

const SLOTS = [
  { x: 15, y: 199 },
  { x: 15, y: 408 },
  { x: 15, y: 617 },
];

const COUNTDOWN_SEC = 5;

// ===== State =====
let stream = null;
let templateImg = null;
let photos = [null, null, null];
let isBusy = false;

// ===== Utils =====
function showScreen(name) {
  for (const key of Object.keys(screens)) {
    screens[key].classList.toggle('hidden', key !== name);
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function playSound(audioEl){
  if (!audioEl) return;
  audioEl.currentTime = 0;
  audioEl.play().catch(() => {});
}

async function loadTemplate(){
  templateImg = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Load template lỗi'));
    img.src = TEMPLATES[templateIndex];
  });
}

// ===== Camera =====
async function startCamera() {
  stream = await navigator.mediaDevices.getUserMedia({
    video: true,
    audio: false
  });
  video.srcObject = stream;
  await video.play();
}

function stopCamera() {
  if (!stream) return;
  stream.getTracks().forEach(t => t.stop());
}

// ===== Countdown =====
async function runCountdown() {
  countdownEl.classList.remove('hidden');
  for (let i = COUNTDOWN_SEC; i > 0; i--) {
    countdownEl.textContent = i;
    await sleep(1000);
  }
  countdownEl.classList.add('hidden');
}

// ===== Capture =====
async function captureFrame() {
  const temp = document.createElement('canvas');
  temp.width = video.videoWidth;
  temp.height = video.videoHeight;
  const tctx = temp.getContext('2d');

  tctx.translate(temp.width, 0);
  tctx.scale(-1, 1);
  tctx.drawImage(video, 0, 0);

  return await createImageBitmap(temp);
}

// ===== Auto Capture =====
async function autoCaptureSequence() {
  if (isBusy) return;

  isBusy = true;
  btnCapture.disabled = true;

  try {
    for (let i = 0; i < 3; i++) {
      await runCountdown();

      const photo = await captureFrame();
      photos[i] = photo;

      drawStripPreview();
      playSound(shutterSound);

      await sleep(500);
    }
  } catch (e) {
    alert("Lỗi chụp ảnh");
  }

  isBusy = false;
  btnCapture.disabled = false;
  updateUI();
}

// ===== Draw =====
function drawImageCover(img, x, y, w, h) {
  const ratio = img.width / img.height;
  const targetRatio = w / h;

  let drawW, drawH, dx, dy;

  if (ratio > targetRatio) {
    drawH = h;
    drawW = h * ratio;
    dx = x - (drawW - w) / 2;
    dy = y;
  } else {
    drawW = w;
    drawH = w / ratio;
    dx = x;
    dy = y - (drawH - h) / 2;
  }

  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawStripPreview() {
  canvas.width = STRIP_W;
  canvas.height = STRIP_H;

  ctx.clearRect(0, 0, STRIP_W, STRIP_H);

  for (let i = 0; i < 3; i++) {
    if (photos[i]) {
      const { x, y } = SLOTS[i];
      drawImageCover(photos[i], x, y, PHOTO_W, PHOTO_H);
    }
  }

  if (templateImg) {
    ctx.drawImage(templateImg, 0, 0, STRIP_W, STRIP_H);
  }

  const url = canvas.toDataURL('image/png');
  stripPreview.src = url;
  return url;
}

// ===== UI =====
function updateUI() {
  const done = photos.every(Boolean);

  btnDownload.disabled = !done;

  // 👉 hiện retake khi đã chụp xong
  btnRetake.classList.toggle('hidden', !done);
}

// ===== EVENTS =====

// START
btnStart.addEventListener('click', async () => {
  showScreen('capture');

  try {
    await loadTemplate();
    await startCamera();

    drawStripPreview();
    updateUI();
  } catch (err) {
    alert("Không mở được camera");
  }
});

// CAPTURE
btnCapture.addEventListener('click', () => {
  autoCaptureSequence();
});

// RETAKE 🔥
btnRetake.addEventListener('click', () => {
  photos = [null, null, null];

  drawStripPreview();
  updateUI();
});

// TEMPLATE
btnPrevTpl.addEventListener('click', async () => {
  templateIndex = (templateIndex - 1 + TEMPLATES.length) % TEMPLATES.length;
  await loadTemplate();
  drawStripPreview();
});

btnNextTpl.addEventListener('click', async () => {
  templateIndex = (templateIndex + 1) % TEMPLATES.length;
  await loadTemplate();
  drawStripPreview();
});

// DOWNLOAD
btnDownload.addEventListener('click', async () => {
  const url = drawStripPreview();

  showScreen('downloading');

  stripOut.src = url;
  stripFinal.src = url;

  playSound(printSound);
  await sleep(3000);

  const a = document.createElement('a');
  a.href = url;
  a.download = "photobooth.png";
  a.click();

  showScreen('done');
});

// HOME
btnHome.addEventListener('click', () => {
  photos = [null, null, null];
  stopCamera();
  showScreen('home');
});