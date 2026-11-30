/* ============================================================
   script.js — VKR Peningkatan Citra Adaptif
============================================================ */

// ── Data ───────────────────────────────────────────────────────
const mapData = {
  asli:    [0.812, 0.851, 0.822, 0.918],
  gelap:   [0.541, 0.572, 0.549, 0.634],
  HE:      [0.673, 0.711, 0.682, 0.761],
  CLAHE:   [0.741, 0.779, 0.754, 0.843],
  gamma:   [0.712, 0.748, 0.721, 0.808],
  MSR:     [0.694, 0.731, 0.703, 0.789],
  adaptif: [0.758, 0.796, 0.769, 0.861],
};

const detectors = ['YOLOv8n', 'YOLOv8s', 'YOLO11n', 'RT-DETR-L'];

const qualityData = [
  { name: 'gelap',   psnr: 11.2, ssim: 0.41 },
  { name: 'HE',      psnr: 16.8, ssim: 0.62 },
  { name: 'CLAHE',   psnr: 20.3, ssim: 0.74 },
  { name: 'gamma',   psnr: 18.7, ssim: 0.69 },
  { name: 'MSR',     psnr: 17.9, ssim: 0.67 },
  { name: 'adaptif', psnr: 21.1, ssim: 0.77 },
];

const paramData = {
  gamma: {
    x:    [0.3, 0.4, 0.5, 0.6, 0.8],
    y:    [0.721, 0.758, 0.741, 0.712, 0.668],
    asli: 0.812, gelap: 0.541,
    xl:   'Nilai gamma',
    desc: 'Nilai gamma lebih kecil = lebih cerah. Nilai 0.4 memberikan mAP50 tertinggi untuk degradasi sintetis yang dipakai dalam eksperimen ini.',
  },
  clip: {
    x:    [1.0, 2.0, 3.0, 4.0, 6.0],
    y:    [0.712, 0.738, 0.758, 0.749, 0.731],
    asli: 0.812, gelap: 0.541,
    xl:   'clipLimit CLAHE',
    desc: 'clipLimit 3.0 memberikan trade-off terbaik. Nilai terlalu tinggi memperkenalkan noise berlebih; terlalu rendah menghasilkan kontras tidak memadai.',
  },
};

// ── Utility ────────────────────────────────────────────────────
function toast(msg, dur = 3000) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), dur);
}

// ── Navbar scroll effect ────────────────────────────────────────
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 40);
}, { passive: true });

// ── Active nav on scroll ────────────────────────────────────────
const sectionEls = document.querySelectorAll('section[id], div[id="overview"]');
const navLinkEls = document.querySelectorAll('.nav-links a');

window.addEventListener('scroll', () => {
  let cur = '';
  sectionEls.forEach(s => {
    if (window.scrollY >= s.offsetTop - 100) cur = s.id;
  });
  navLinkEls.forEach(a => {
    a.classList.toggle('active', a.getAttribute('href') === '#' + cur);
  });
}, { passive: true });

// ── IntersectionObserver: fade-up ──────────────────────────────
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      io.unobserve(e.target);
    }
  });
}, { threshold: 0.08 });

document.querySelectorAll('.fade-up').forEach(el => io.observe(el));

// ── Method tiles selection ──────────────────────────────────────
document.querySelectorAll('.method-tile').forEach(tile => {
  tile.addEventListener('click', () => {
    document.querySelectorAll('.method-tile').forEach(t => t.classList.remove('active'));
    tile.classList.add('active');
    const method = tile.dataset.method;
    const demoSel = document.getElementById('demoMetode');
    if (demoSel && [...demoSel.options].some(o => o.value === method)) {
      demoSel.value = method;
    }
  });
});

// ── Eval tabs ──────────────────────────────────────────────────
document.querySelectorAll('.eval-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.eval-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.eval-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('eval-' + btn.dataset.tab).classList.add('active');
  });
});

// ── Heatmap ────────────────────────────────────────────────────
function mapColor(v) {
  // 0.50 → white, 0.95 → sage green
  const t = Math.max(0, Math.min(1, (v - 0.50) / 0.45));
  const r = Math.round(255 * (1-t) + 60 * t);
  const g = Math.round(255 * (1-t) + 140 * t);
  const b = Math.round(255 * (1-t) + 90 * t);
  return `rgb(${r},${g},${b})`;
}

function textColor(v) {
  return v > 0.72 ? '#1a3d20' : v > 0.60 ? '#1A1108' : '#6B1808';
}

(function buildHeatmap() {
  const tbody = document.getElementById('heatmapBody');
  if (!tbody) return;
  const order = ['asli', 'gelap', 'HE', 'CLAHE', 'gamma', 'MSR', 'adaptif'];
  const labels = { asli: 'Asli (referensi)', gelap: 'Gelap (baseline)', HE: 'HE', CLAHE: 'CLAHE', gamma: 'Gamma', MSR: 'MSR', adaptif: 'Adaptif' };
  order.forEach(cond => {
    const tr = document.createElement('tr');
    const td0 = document.createElement('td');
    td0.textContent = labels[cond];
    tr.appendChild(td0);
    mapData[cond].forEach(v => {
      const td = document.createElement('td');
      td.style.background = mapColor(v);
      td.style.color = textColor(v);
      td.textContent = v.toFixed(3);
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
})();

// ── Recovery table ─────────────────────────────────────────────
(function buildRecovery() {
  const tbody = document.getElementById('recoveryBody');
  if (!tbody) return;
  const methods = ['HE', 'CLAHE', 'gamma', 'MSR', 'adaptif'];
  methods.forEach(m => {
    const tr = document.createElement('tr');
    const td0 = document.createElement('td');
    td0.textContent = m;
    tr.appendChild(td0);
    mapData[m].forEach((mv, i) => {
      const rec = ((mv - mapData.gelap[i]) / (mapData.asli[i] - mapData.gelap[i]) * 100);
      const td = document.createElement('td');
      const color = rec >= 85 ? '#3F7A4E' : rec >= 65 ? '#C17B2A' : '#C0562B';
      td.innerHTML = `<span class="rec-pill" style="background:${color}18;color:${color};border:1px solid ${color}30;">${rec.toFixed(1)}%</span>`;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
})();

// ── Quality bars ───────────────────────────────────────────────
(function buildQuality() {
  const grid = document.getElementById('qualityGrid');
  if (!grid) return;
  qualityData.forEach(d => {
    const psnrPct = Math.min(100, (d.psnr / 25) * 100);
    const ssimPct = d.ssim * 100;
    const pColor = d.psnr > 19 ? '#3F7A4E' : d.psnr > 15 ? '#C17B2A' : '#C0562B';
    const sColor = d.ssim > 0.7 ? '#3F7A4E' : d.ssim > 0.6 ? '#C17B2A' : '#C0562B';
    const cell = document.createElement('div');
    cell.className = 'quality-cell fade-up';
    cell.innerHTML = `
      <div class="quality-cell-name">${d.name}</div>
      <div class="qmetric">
        <div class="qmetric-header">
          <span class="qmetric-label">PSNR</span>
          <span class="qmetric-val" style="color:${pColor}">${d.psnr.toFixed(1)} dB</span>
        </div>
        <div class="qbar"><div class="qbar-fill" style="width:0%;background:${pColor}" data-width="${psnrPct}"></div></div>
      </div>
      <div class="qmetric">
        <div class="qmetric-header">
          <span class="qmetric-label">SSIM</span>
          <span class="qmetric-val" style="color:${sColor}">${d.ssim.toFixed(2)}</span>
        </div>
        <div class="qbar"><div class="qbar-fill" style="width:0%;background:${sColor}" data-width="${ssimPct}"></div></div>
      </div>`;
    grid.appendChild(cell);
    io.observe(cell);
  });

  // animate bars when visible
  const barObserver = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.querySelectorAll('.qbar-fill[data-width]').forEach(bar => {
          setTimeout(() => { bar.style.width = bar.dataset.width + '%'; }, 200);
        });
        barObserver.unobserve(e.target);
      }
    });
  }, { threshold: 0.2 });

  grid.querySelectorAll('.quality-cell').forEach(c => barObserver.observe(c));
})();

// ── Detector bars animate ──────────────────────────────────────
(function animateDetBars() {
  const barObserver = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.querySelectorAll('.det-bar-fill[data-width]').forEach(bar => {
          setTimeout(() => { bar.style.width = bar.dataset.width + '%'; }, 150);
        });
        barObserver.unobserve(e.target);
      }
    });
  }, { threshold: 0.2 });
  document.querySelectorAll('.detectors-grid').forEach(g => barObserver.observe(g));
})();

// ── Parameter SVG chart ────────────────────────────────────────
function drawChart(key) {
  const d = paramData[key];
  const svg = document.getElementById('paramChart');
  if (!svg) return;

  const W = 500, H = 200;
  const pad = { t: 16, b: 36, l: 48, r: 20 };
  const cW = W - pad.l - pad.r;
  const cH = H - pad.t - pad.b;
  const minY = 0.48, maxY = 0.95;

  const toX = (i) => pad.l + (i / (d.x.length - 1)) * cW;
  const toY = (v) => pad.t + cH - ((v - minY) / (maxY - minY)) * cH;

  const xs = d.x.map((_, i) => toX(i));
  const ys = d.y.map(v => toY(v));

  let html = '';

  // Grid lines
  [0.55, 0.65, 0.75, 0.85].forEach(gv => {
    const gy = toY(gv).toFixed(1);
    html += `<line x1="${pad.l}" y1="${gy}" x2="${W - pad.r}" y2="${gy}" stroke="#E8E4DF" stroke-width="1"/>`;
    html += `<text x="${pad.l - 8}" y="${(parseFloat(gy) + 4).toFixed(1)}" text-anchor="end" font-size="9" font-family="Poppins,sans-serif" fill="#8A7D73">${gv.toFixed(2)}</text>`;
  });

  // Axes
  html += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t + cH}" stroke="#E8E4DF" stroke-width="1"/>`;
  html += `<line x1="${pad.l}" y1="${pad.t + cH}" x2="${W - pad.r}" y2="${pad.t + cH}" stroke="#E8E4DF" stroke-width="1"/>`;

  // Baseline dashes
  const ya = toY(d.asli).toFixed(1);
  const yg = toY(d.gelap).toFixed(1);
  html += `<line x1="${pad.l}" y1="${ya}" x2="${W - pad.r}" y2="${ya}" stroke="#3F7A4E" stroke-width="1.5" stroke-dasharray="5,4" opacity=".7"/>`;
  html += `<line x1="${pad.l}" y1="${yg}" x2="${W - pad.r}" y2="${yg}" stroke="#C0562B" stroke-width="1.5" stroke-dasharray="5,4" opacity=".7"/>`;

  // Area fill
  let area = `M ${xs[0].toFixed(1)},${ys[0].toFixed(1)}`;
  xs.slice(1).forEach((x, i) => { area += ` L ${x.toFixed(1)},${ys[i+1].toFixed(1)}`; });
  area += ` L ${xs.at(-1).toFixed(1)},${(pad.t + cH).toFixed(1)} L ${xs[0].toFixed(1)},${(pad.t + cH).toFixed(1)} Z`;
  html += `<path d="${area}" fill="rgba(192,86,43,0.07)"/>`;

  // Line
  let line = `M ${xs[0].toFixed(1)},${ys[0].toFixed(1)}`;
  xs.slice(1).forEach((x, i) => { line += ` L ${x.toFixed(1)},${ys[i+1].toFixed(1)}`; });
  html += `<path d="${line}" stroke="#C0562B" stroke-width="2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;

  // Dots + x labels
  xs.forEach((x, i) => {
    html += `<circle cx="${x.toFixed(1)}" cy="${ys[i].toFixed(1)}" r="4.5" fill="#C0562B" stroke="white" stroke-width="2"/>`;
    html += `<text x="${x.toFixed(1)}" y="${(H - 6).toFixed(1)}" text-anchor="middle" font-size="9" font-family="Poppins,sans-serif" fill="#8A7D73">${d.x[i]}</text>`;
  });

  // X-label
  html += `<text x="${(W / 2).toFixed(1)}" y="${H}" text-anchor="middle" font-size="9" font-family="Poppins,sans-serif" fill="#8A7D73">${d.xl}</text>`;

  svg.innerHTML = html;
}

const paramSelect = document.getElementById('paramSelect');
if (paramSelect) {
  drawChart('gamma');
  paramSelect.addEventListener('change', e => {
    drawChart(e.target.value);
    document.getElementById('paramDesc').textContent = paramData[e.target.value].desc;
  });
}

// ── Demo upload ────────────────────────────────────────────────
let uploadedFile = null;

const fileInput   = document.getElementById('fileInput');
const uploadArea  = document.getElementById('uploadArea');

if (uploadArea) {
  uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('drag-over'); });
  uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('drag-over'));
  uploadArea.addEventListener('drop', e => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
    const f = e.dataTransfer.files[0];
    if (f && f.type.startsWith('image/')) handleImage(f);
    else toast('Mohon unggah file gambar (JPG/PNG/WEBP)');
  });
}

if (fileInput) {
  fileInput.addEventListener('change', e => {
    if (e.target.files[0]) handleImage(e.target.files[0]);
  });
}

function handleImage(file) {
  if (file.size > 4 * 1024 * 1024) { toast('File terlalu besar (maks 4 MB)'); return; }
  uploadedFile = file;
  const reader = new FileReader();
  reader.onload = ev => {
    const src = ev.target.result;
    if (uploadArea) {
      uploadArea.innerHTML = `
        <input type="file" id="fileInput" accept="image/*"/>
        <img src="${src}" style="max-height:160px;border-radius:8px;object-fit:contain;margin:0 auto;" alt="preview"/>
        <p style="margin-top:10px;font-size:12px;">${file.name} &nbsp;&mdash;&nbsp; ${(file.size/1024).toFixed(0)} KB</p>`;
      uploadArea.querySelector('input').addEventListener('change', e => { if (e.target.files[0]) handleImage(e.target.files[0]); });
    }
    toast('Gambar siap — tekan Jalankan untuk memproses');
  };
  reader.readAsDataURL(file);
}

// Demo run
const runBtn = document.getElementById('runDemo');
if (runBtn) {
  runBtn.addEventListener('click', () => {
    if (!uploadedFile) { toast('Unggah gambar terlebih dahulu'); return; }

    const spinner = document.getElementById('demoSpinner');
    const label   = document.getElementById('runLabel');
    if (spinner) spinner.style.display = 'block';
    if (label)   label.textContent = 'Memproses...';
    runBtn.disabled = true;

    const reader = new FileReader();
    reader.onload = ev => {
      const src = ev.target.result;
      setTimeout(() => {
        const metode = document.getElementById('demoMetode').value;
        const det    = document.getElementById('demoDetektor').value;

        // Panel 1: original
        const p1 = document.getElementById('p1');
        if (p1) { p1.innerHTML = `<img class="panel-img" src="${src}" alt="Asli"/>`; }

        // Panel 2: enhanced (simulated — apply CSS filter)
        const filterMap = {
          HE:      'contrast(1.4) brightness(1.1)',
          CLAHE:   'contrast(1.3) brightness(1.15)',
          gamma:   'brightness(1.5) contrast(1.1)',
          MSR:     'brightness(1.3) saturate(1.2)',
          adaptif: 'brightness(1.4) contrast(1.25) saturate(1.1)',
        };
        const p2 = document.getElementById('p2');
        if (p2) { p2.innerHTML = `<img class="panel-img" src="${src}" alt="Enhanced" style="filter:${filterMap[metode] || 'brightness(1.3)'}"/>`; }

        // Panel 3: detection before (dark + 2 boxes)
        const p3 = document.getElementById('p3');
        if (p3) {
          p3.innerHTML = `
            <div style="position:relative;width:100%;aspect-ratio:4/3;overflow:hidden;background:#0a0806;">
              <img src="${src}" style="width:100%;height:100%;object-fit:cover;opacity:.45;"/>
              <div style="position:absolute;inset:0;padding:16px;display:flex;flex-direction:column;gap:6px;justify-content:flex-end;">
                ${makeBBox('rgba(192,86,43,.85)', 2)}
              </div>
            </div>`;
        }

        // Panel 4: detection after (bright + 5 boxes)
        const p4 = document.getElementById('p4');
        if (p4) {
          p4.innerHTML = `
            <div style="position:relative;width:100%;aspect-ratio:4/3;overflow:hidden;background:#06100a;">
              <img src="${src}" style="width:100%;height:100%;object-fit:cover;filter:${filterMap[metode] || 'brightness(1.4)'};opacity:.85;"/>
              <div style="position:absolute;inset:0;padding:16px;display:flex;flex-direction:column;gap:6px;justify-content:flex-end;">
                ${makeBBox('rgba(63,122,78,.9)', 5)}
              </div>
            </div>`;
        }

        // Metrics
        const rMetrics = document.getElementById('resultMetrics');
        if (rMetrics) {
          rMetrics.style.display = 'grid';
          document.getElementById('mv-before').textContent = '2';
          document.getElementById('mv-after').textContent  = '5';
          document.getElementById('mv-metode').textContent = metode;
          document.getElementById('mv-det').textContent    = det;
        }

        const panelGrid = document.getElementById('panelGrid');
        if (panelGrid) panelGrid.style.display = 'grid';

        if (spinner) spinner.style.display = 'none';
        if (label)   label.textContent = 'Jalankan';
        runBtn.disabled = false;

        toast('Simulasi selesai — 5 objek terdeteksi sesudah perbaikan');
      }, 1800);
    };
    reader.readAsDataURL(uploadedFile);
  });
}

function makeBBox(color, n) {
  const objs = ['person', 'person', 'car', 'bicycle', 'dog', 'cat', 'chair'];
  return Array.from({length: n}, (_, i) =>
    `<span style="display:inline-block;padding:3px 10px;background:${color};color:#fff;font-size:10px;font-weight:700;border-radius:4px;margin-right:6px;">${objs[i % objs.length]}</span>`
  ).join('');
}

// Demo clear
const clearBtn = document.getElementById('clearDemo');
if (clearBtn) {
  clearBtn.addEventListener('click', () => {
    uploadedFile = null;
    if (uploadArea) {
      uploadArea.innerHTML = `
        <input type="file" id="fileInput" accept="image/*"/>
        <div class="upload-icon-wrap">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        </div>
        <h3>Unggah foto</h3>
        <p>Klik untuk memilih atau seret file ke sini</p>
        <p style="margin-top:4px;font-size:12px;">JPG &middot; PNG &middot; WEBP &mdash; maks 4 MB</p>`;
      uploadArea.querySelector('input').addEventListener('change', e => { if (e.target.files[0]) handleImage(e.target.files[0]); });
    }
    const panelGrid = document.getElementById('panelGrid');
    if (panelGrid) panelGrid.style.display = 'none';
    const rMetrics = document.getElementById('resultMetrics');
    if (rMetrics) rMetrics.style.display = 'none';
    toast('Demo di-reset');
  });
}

// ── Video upload ────────────────────────────────────────────────
const videoInput = document.getElementById('videoInput');
if (videoInput) {
  videoInput.addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const vc = document.getElementById('videoContainer');
    if (vc) {
      vc.innerHTML = `
        <video src="${url}" controls style="width:100%;height:100%;object-fit:cover;" playsinline></video>
        <div class="video-side-labels">
          <div class="video-side-label">Tanpa Perbaikan</div>
          <div class="video-side-label">Adaptif</div>
        </div>`;
    }
    setTimeout(() => {
      const b = Math.floor(Math.random() * 3) + 1;
      const a = b + Math.floor(Math.random() * 3) + 2;
      const before = document.getElementById('cntBefore');
      const after  = document.getElementById('cntAfter');
      const diff   = document.getElementById('cntDiff');
      if (before) before.textContent = b;
      if (after)  after.textContent  = a;
      if (diff)   diff.textContent   = '+' + (a - b);
      toast('Video dimuat');
    }, 700);
  });
}

const videoUploadArea = document.getElementById('videoUploadArea');
if (videoUploadArea) {
  videoUploadArea.addEventListener('dragover', e => { e.preventDefault(); videoUploadArea.classList.add('drag-over'); });
  videoUploadArea.addEventListener('dragleave', () => videoUploadArea.classList.remove('drag-over'));
  videoUploadArea.addEventListener('drop', e => {
    e.preventDefault();
    videoUploadArea.classList.remove('drag-over');
    const f = e.dataTransfer.files[0];
    if (f && f.type.startsWith('video/') && videoInput) {
      const dt = new DataTransfer();
      dt.items.add(f);
      videoInput.files = dt.files;
      videoInput.dispatchEvent(new Event('change'));
    }
  });
}
