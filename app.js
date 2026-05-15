/* ═══════════════════════════════════════════════════
   PensiunID – app.js
   Kalkulasi pensiun BPJS TK berbasis regulasi
   PP No. 45/2015 (JHT) & PP No. 46/2015 (JP)
   ═══════════════════════════════════════════════════ */

'use strict';

// ── KONSTANTA REGULASI ──────────────────────────────
const CFG = {
  USIA_PENSIUN_NORMAL:   57,
  USIA_DIPERCEPAT_MIN:   46,
  MK_DIPERCEPAT_MIN:     10,
  MK_CACAT_MIN:           1,
  FAKTOR_JP:           0.01,    // 1%
  JP_MIN:            300000,    // Rp 300.000/bulan
  BATAS_GAJI_JP:    9559600,    // Rp 9.559.600
  FAKTOR_ANUITAS:        15,    // 15 tahun
  JHT_PEMBERI:        0.037,    // 3,7%
  JHT_KARYAWAN:       0.020,    // 2,0%
  BUNGA_JHT_DEFAULT:          0.060,    // 6%/tahun
  REDUKSI_DIPERCEPAT: 0.040,    // 4%/tahun
  JAMINAN_CACAT_BULAN:   25,    // 25 bulan upah
  PCT_AHLI_WARIS:      0.50,    // 50%
};

// ── DATA STORE ─────────────────────────────────────
let karyawanList = JSON.parse(localStorage.getItem('pensiunid_data') || '[]');

// ── UTILITIES ──────────────────────────────────────
function simpanData() {
  localStorage.setItem('pensiunid_data', JSON.stringify(karyawanList));
}

function hitungSelisihTahun(tglAwal, tglAkhir) {
  const a = new Date(tglAwal), b = new Date(tglAkhir);
  let tahun = b.getFullYear() - a.getFullYear();
  const bulanDiff = b.getMonth() - a.getMonth();
  if (bulanDiff < 0 || (bulanDiff === 0 && b.getDate() < a.getDate())) tahun--;
  return Math.max(0, tahun);
}

function formatRp(angka) {
  if (angka === null || angka === undefined || isNaN(angka)) return '-';
  return 'Rp ' + Math.round(angka).toLocaleString('id-ID');
}

function formatNum(n) {
  return Math.round(n).toLocaleString('id-ID');
}

function parseGaji(str) {
  return parseInt(String(str).replace(/\D/g, ''), 10) || 0;
}

function showToast(msg, duration = 2800) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), duration);
}

// ── KALKULASI UTAMA ─────────────────────────────────
function hitungPensiun(k) {
  const ref    = k.tglBerhenti ? k.tglBerhenti : new Date().toISOString().split('T')[0];
  const usia   = hitungSelisihTahun(k.tglLahir, ref);
  const mk     = hitungSelisihTahun(k.tglMasuk, ref);
  const gaji   = k.gajiPokok;

  // pengembangan dari data karyawan, fallback ke default CFG
  const bungaJHT = (k.pengembangan !== undefined) ? k.pengembangan : CFG.BUNGA_JHT_DEFAULT;

  // Status pensiun
  let status;
  if      (usia >= CFG.USIA_PENSIUN_NORMAL + 3)  status = 'terlambat';
  else if (usia >= CFG.USIA_PENSIUN_NORMAL)       status = 'normal';
  else if (usia >= CFG.USIA_DIPERCEPAT_MIN && mk >= CFG.MK_DIPERCEPAT_MIN) status = 'dipercepat';
  else                                             status = 'belum';

  const sisaTahun = Math.max(0, CFG.USIA_PENSIUN_NORMAL - usia);

  // Gaji dasar JP (dibatasi batas atas)
  const gajiDasarJP = Math.min(gaji, CFG.BATAS_GAJI_JP);

  // JP Bulanan Normal / Terlambat
  const jpNormal = Math.max(CFG.FAKTOR_JP * mk * gajiDasarJP, CFG.JP_MIN);

  // JP Dipercepat
  let jpDipercepat = 0;
  if (status === 'dipercepat') {
    const tahunLebihAwal = CFG.USIA_PENSIUN_NORMAL - usia;
    const reduksi = Math.min(CFG.REDUKSI_DIPERCEPAT * tahunLebihAwal, 0.5);
    jpDipercepat = Math.max(jpNormal * (1 - reduksi), CFG.JP_MIN);
  }

  const jpBulanan = (status === 'dipercepat') ? jpDipercepat : jpNormal;
  const jpLumpSum = jpBulanan * 12 * CFG.FAKTOR_ANUITAS;

  // JHT
  const iuranJHTPerBulan = (CFG.JHT_PEMBERI + CFG.JHT_KARYAWAN) * gaji;
  const r = bungaJHT / 12;
  const n = mk * 12;
  const saldoJHT = (mk === 0) ? 0 : iuranJHTPerBulan * ((Math.pow(1 + r, n) - 1) / r);

  // Total manfaat
  const totalLumpSum = jpLumpSum + saldoJHT;

  // Cacat total
  const manfaatCacat = (mk >= CFG.MK_CACAT_MIN)
    ? Math.max(jpNormal, (CFG.JAMINAN_CACAT_BULAN * gaji) / 12)
    : 0;

  // Ahli waris
  const manfaatAhliWaris = (mk >= CFG.MK_CACAT_MIN)
    ? jpBulanan * CFG.PCT_AHLI_WARIS
    : 0;

  return {
    usia, mk, gaji, gajiDasarJP, status, sisaTahun,
    jpNormal, jpDipercepat, jpBulanan, jpLumpSum,
    iuranJHTPerBulan, saldoJHT, totalLumpSum,
    manfaatCacat, manfaatAhliWaris,
  };
}

// ── TAMPILKAN HASIL ─────────────────────────────────
function tampilHasil(k, hasil) {
  const panel = document.getElementById('resultPanel');
  panel.style.display = 'block';

  // Badge
  const badgeMap = {
    normal:     ['✅ Pensiun Normal',    'badge-normal'],
    terlambat:  ['⚠️ Sudah Lewat Usia',  'badge-terlambat'],
    dipercepat: ['⚡ Pensiun Dipercepat', 'badge-dipercepat'],
    belum:      ['🔵 Belum Dapat Pensiun','badge-belum'],
  };
  const [badgeTxt, badgeCls] = badgeMap[hasil.status];
  const badge = document.getElementById('resultBadge');
  badge.textContent = badgeTxt;
  badge.className = `result-badge ${badgeCls}`;

  document.getElementById('resultNama').textContent = k.nama;

  // Meta
  document.getElementById('resultMeta').innerHTML = `
    <span>NIK: <strong>${k.nik}</strong></span>
    <span>Usia: <strong>${hasil.usia} tahun</strong></span>
    <span>Masa Kerja: <strong>${hasil.mk} tahun</strong></span>
    <span>Jabatan: <strong>${k.jabatan || '-'}</strong></span>
    ${hasil.sisaTahun > 0 ? `<span>Sisa ke pensiun: <strong>${hasil.sisaTahun} tahun</strong></span>` : ''}
  `;

  // Grid nilai utama
  document.getElementById('resultGrid').innerHTML = `
    <div class="result-item">
      <div class="result-item-label">Gaji Pokok</div>
      <div class="result-item-value">${formatRp(hasil.gaji)}</div>
    </div>
    <div class="result-item">
      <div class="result-item-label">Gaji Dasar JP</div>
      <div class="result-item-value">${formatRp(hasil.gajiDasarJP)}</div>
    </div>
    <div class="result-item">
      <div class="result-item-label">JP Bulanan</div>
      <div class="result-item-value highlight">${formatRp(hasil.jpBulanan)}</div>
    </div>
    <div class="result-item">
      <div class="result-item-label">JP Lump Sum (15 th)</div>
      <div class="result-item-value highlight">${formatRp(hasil.jpLumpSum)}</div>
    </div>
    <div class="result-item">
      <div class="result-item-label">Iuran JHT/Bulan</div>
      <div class="result-item-value">${formatRp(hasil.iuranJHTPerBulan)}</div>
    </div>
    <div class="result-item">
      <div class="result-item-label">Estimasi Saldo JHT</div>
      <div class="result-item-value highlight">${formatRp(hasil.saldoJHT)}</div>
    </div>
    <div class="result-item" style="grid-column: span 2">
      <div class="result-item-label">Total Manfaat (JP + JHT)</div>
      <div class="result-item-value big">${formatRp(hasil.totalLumpSum)}</div>
    </div>
  `;

  // Skenario
  document.getElementById('resultScenarios').innerHTML = `
    <div style="font-size:.8rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-muted);margin-bottom:.5rem">Semua Skenario</div>
    <div class="scenario-row">
      <span class="scenario-icon">✅</span>
      <div class="scenario-info">
        <div class="scenario-title">Pensiun Normal (usia 57)</div>
        <div class="scenario-desc">1% × ${hasil.mk} th × ${formatRp(hasil.gajiDasarJP)} = JP Bulanan</div>
      </div>
      <span class="scenario-value">${formatRp(hasil.jpNormal)}/bln</span>
    </div>
    ${hasil.jpDipercepat > 0 ? `
    <div class="scenario-row">
      <span class="scenario-icon">⚡</span>
      <div class="scenario-info">
        <div class="scenario-title">Pensiun Dipercepat (usia ${hasil.usia})</div>
        <div class="scenario-desc">Reduksi 4%/tahun lebih awal dari 57</div>
      </div>
      <span class="scenario-value">${formatRp(hasil.jpDipercepat)}/bln</span>
    </div>` : ''}
    <div class="scenario-row">
      <span class="scenario-icon">🦽</span>
      <div class="scenario-info">
        <div class="scenario-title">Pensiun Cacat Total</div>
        <div class="scenario-desc">${hasil.mk >= CFG.MK_CACAT_MIN ? `MAX(JP Normal, 25 bulan upah)` : 'Belum memenuhi syarat masa kerja minimum'}</div>
      </div>
      <span class="scenario-value">${hasil.manfaatCacat > 0 ? formatRp(hasil.manfaatCacat)+'/bln' : '—'}</span>
    </div>
    <div class="scenario-row">
      <span class="scenario-icon">🕊️</span>
      <div class="scenario-info">
        <div class="scenario-title">Meninggal – Manfaat Ahli Waris</div>
        <div class="scenario-desc">${hasil.manfaatAhliWaris > 0 ? '50% dari JP Bulanan untuk ahli waris' : 'Belum memenuhi syarat masa kerja minimum'}</div>
      </div>
      <span class="scenario-value">${hasil.manfaatAhliWaris > 0 ? formatRp(hasil.manfaatAhliWaris)+'/bln' : '—'}</span>
    </div>
    <div class="scenario-row" style="background:var(--green-lt);border-color:var(--green)">
      <span class="scenario-icon">💰</span>
      <div class="scenario-info">
        <div class="scenario-title" style="color:var(--green)">Total Manfaat ${k.jenisBayar} (JP + JHT)</div>
        <div class="scenario-desc">JP Lump Sum + Estimasi Saldo JHT</div>
      </div>
      <span class="scenario-value" style="color:var(--green);font-size:1.15rem">${formatRp(hasil.totalLumpSum)}</span>
    </div>
  `;

  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ── TAMBAH KARYAWAN ─────────────────────────────────
function tambahKaryawan() {
  const errEl = document.getElementById('formError');
  errEl.textContent = '';

  const nama    = document.getElementById('fNama').value.trim();
  const nik     = document.getElementById('fNIK').value.trim();
  const lahir   = document.getElementById('fLahir').value;
  const masuk   = document.getElementById('fMasuk').value;
  const berhenti= document.getElementById('fBerhenti').value;
  const gajiStr = document.getElementById('fGaji').value;
  const jabatan = document.getElementById('fJabatan').value.trim();
  const divisi  = document.getElementById('fDivisi').value.trim();
  const bpjs    = document.getElementById('fBPJS').value.trim();
  const bayar   = document.getElementById('fBayar').value;

  // Validasi
  if (!nama)    { errEl.textContent = '⚠ Nama lengkap wajib diisi.'; return; }
  if (!nik)     { errEl.textContent = '⚠ NIK / ID Karyawan wajib diisi.'; return; }
  if (!lahir)   { errEl.textContent = '⚠ Tanggal lahir wajib diisi.'; return; }
  if (!masuk)   { errEl.textContent = '⚠ Tanggal masuk kerja wajib diisi.'; return; }
  const gaji = parseGaji(gajiStr);
  if (!gaji || gaji < 1000) { errEl.textContent = '⚠ Gaji pokok wajib diisi dengan benar.'; return; }
  if (new Date(lahir) >= new Date(masuk)) { errEl.textContent = '⚠ Tanggal masuk kerja harus setelah tanggal lahir.'; return; }
  if (berhenti && new Date(berhenti) < new Date(masuk)) { errEl.textContent = '⚠ Tanggal berhenti tidak valid.'; return; }

  // Cek NIK duplikat
  if (karyawanList.find(k => k.nik === nik)) {
    errEl.textContent = `⚠ NIK "${nik}" sudah ada dalam daftar.`; return;
  }

  // AMBIL VALUE LANGSUNG DARI FORM SAAT INI
  const pengembanganVal = parseFloat(document.getElementById('fPengembangan').value) / 100;

  const k = {
    id: Date.now(),
    nama, nik,
    tglLahir: lahir,
    tglMasuk: masuk,
    tglBerhenti: berhenti || null,
    gajiPokok: gaji,
    jabatan, divisi,
    noBPJS: bpjs,
    jenisBayar: bayar,
    pengembangan: pengembanganVal,
  };

  karyawanList.push(k);
  simpanData();
  updateStats();
  renderTable();

  const hasil = hitungPensiun(k);
  tampilHasil(k, hasil);

  showToast(`✅ ${nama} berhasil ditambahkan!`);
  resetForm();
}

// ── RESET FORM ──────────────────────────────────────
function resetForm() {
  ['fNama','fNIK','fLahir','fMasuk','fBerhenti','fGaji','fJabatan','fDivisi','fBPJS'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('fBayar').value = 'Lump Sum';
  document.getElementById('fPengembangan').value = '6';
  document.getElementById('formError').textContent = '';
}

// ── HAPUS KARYAWAN ──────────────────────────────────
function hapusKaryawan(id) {
  const k = karyawanList.find(x => x.id === id);
  if (!k) return;
  if (!confirm(`Hapus data ${k.nama}?`)) return;
  karyawanList = karyawanList.filter(x => x.id !== id);
  simpanData();
  updateStats();
  renderTable();
  showToast(`🗑 Data ${k.nama} dihapus.`);
}

function hapusSemua() {
  if (!karyawanList.length) return showToast('Tidak ada data untuk dihapus.');
  if (!confirm('Hapus SEMUA data karyawan? Tindakan ini tidak bisa dibatalkan.')) return;
  karyawanList = [];
  simpanData();
  updateStats();
  renderTable();
  showToast('🗑 Semua data telah dihapus.');
}

// ── LIHAT DETAIL ────────────────────────────────────
function lihatDetail(id) {
  const k = karyawanList.find(x => x.id === id);
  if (!k) return;
  const h = hitungPensiun(k);

  const statusLabel = {
    normal:     '✅ Pensiun Normal',
    terlambat:  '⚠️ Sudah Lewat Usia Pensiun',
    dipercepat: '⚡ Bisa Pensiun Dipercepat',
    belum:      '🔵 Belum Memenuhi Syarat',
  };

  document.getElementById('modalContent').innerHTML = `
    <h2 style="font-family:var(--font-serif);font-size:1.6rem;margin-bottom:.25rem">${k.nama}</h2>
    <p style="color:var(--ink-muted);margin-bottom:1.5rem">${k.nik} · ${k.jabatan || '-'} · ${k.divisi || '-'}</p>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;margin-bottom:1.5rem">
      ${infoRow('Tanggal Lahir', new Date(k.tglLahir).toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'}))}
      ${infoRow('Tanggal Masuk', new Date(k.tglMasuk).toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'}))}
      ${infoRow('Usia', h.usia + ' tahun')}
      ${infoRow('Masa Kerja', h.mk + ' tahun')}
      ${infoRow('Status', statusLabel[h.status])}
      ${h.sisaTahun > 0 ? infoRow('Sisa ke Pensiun', h.sisaTahun + ' tahun') : ''}
      ${infoRow('No. BPJS TK', k.noBPJS || '-')}
      ${infoRow('Pilihan Bayar', k.jenisBayar)}
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:.88rem">
      <thead><tr style="background:var(--ink);color:#fff">
        <th style="padding:.6rem .9rem;text-align:left">Komponen</th>
        <th style="padding:.6rem .9rem;text-align:right">Nilai</th>
      </tr></thead>
      <tbody>
        ${tableRow('Gaji Pokok', formatRp(h.gaji))}
        ${tableRow('Gaji Dasar JP (dibatasi)', formatRp(h.gajiDasarJP))}
        ${tableRow('JP Bulanan', formatRp(h.jpBulanan), true)}
        ${tableRow('JP Lump Sum (15 tahun)', formatRp(h.jpLumpSum), true)}
        ${tableRow('Iuran JHT/Bulan (5,7%)', formatRp(h.iuranJHTPerBulan))}
        ${tableRow('Estimasi Saldo JHT', formatRp(h.saldoJHT), true)}
        ${tableRow('Total Manfaat (JP+JHT)', formatRp(h.totalLumpSum), true, true)}
        ${tableRow('Manfaat Cacat Total', h.manfaatCacat > 0 ? formatRp(h.manfaatCacat)+'/bln' : '—')}
        ${tableRow('Manfaat Ahli Waris', h.manfaatAhliWaris > 0 ? formatRp(h.manfaatAhliWaris)+'/bln' : '—')}
      </tbody>
    </table>
  `;
  document.getElementById('modalOverlay').classList.add('open');
}

function infoRow(label, val) {
  return `<div style="background:var(--bg);padding:.7rem .9rem;border-radius:8px;border:1px solid var(--border)">
    <div style="font-size:.72rem;font-weight:700;color:var(--ink-muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:.2rem">${label}</div>
    <div style="font-weight:600;font-size:.9rem">${val}</div>
  </div>`;
}
function tableRow(label, val, bold = false, big = false) {
  const style = big ? 'color:var(--green);font-size:1.05rem;font-family:var(--font-serif)' :
                bold ? 'color:var(--accent);font-weight:600' : '';
  return `<tr style="border-bottom:1px solid var(--border)">
    <td style="padding:.6rem .9rem">${label}</td>
    <td style="padding:.6rem .9rem;text-align:right;${style}">${val}</td>
  </tr>`;
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('open');
}

// ── RENDER TABLE ────────────────────────────────────
function renderTable() {
  const tbody = document.getElementById('tableBody');
  const emptyEl = document.getElementById('emptyState');
  const q = (document.getElementById('searchInput').value || '').toLowerCase();
  const fs = (document.getElementById('filterStatus').value || '').toLowerCase();

  let list = karyawanList.filter(k => {
    const h = hitungPensiun(k);
    const matchQ = !q ||
      k.nama.toLowerCase().includes(q) ||
      k.nik.toLowerCase().includes(q) ||
      (k.jabatan || '').toLowerCase().includes(q) ||
      (k.divisi || '').toLowerCase().includes(q);
    const matchStatus = !fs || h.status === fs;
    return matchQ && matchStatus;
  });

  if (list.length === 0) {
    tbody.innerHTML = '';
    emptyEl.style.display = 'block';
    return;
  }
  emptyEl.style.display = 'none';

  const statusDisplay = {
    normal:     '<span class="status-badge" style="background:var(--green-lt);color:var(--green)">✅ Normal</span>',
    terlambat:  '<span class="status-badge" style="background:var(--orange-lt);color:var(--orange)">⚠️ Terlambat</span>',
    dipercepat: '<span class="status-badge" style="background:var(--blue-lt);color:var(--blue)">⚡ Dipercepat</span>',
    belum:      '<span class="status-badge" style="background:#f0f4ff;color:#5c6bc0">🔵 Belum</span>',
  };

  tbody.innerHTML = list.map((k, i) => {
    const h = hitungPensiun(k);
    return `<tr>
      <td>${i+1}</td>
      <td style="font-weight:600">${k.nik}</td>
      <td><strong>${k.nama}</strong><br/><small style="color:var(--ink-muted)">${k.jabatan||''} ${k.divisi?'· '+k.divisi:''}</small></td>
      <td>${h.usia} th</td>
      <td>${h.mk} th</td>
      <td>${statusDisplay[h.status]||''}</td>
      <td style="font-weight:500">${formatRp(h.gaji)}</td>
      <td style="color:var(--accent);font-weight:600">${formatRp(h.jpBulanan)}</td>
      <td>${formatRp(h.saldoJHT)}</td>
      <td style="text-align:center;font-weight:600;color:var(--blue)">${formatPersen(k.pengembangan)}</td>
      <td style="color:var(--green);font-weight:700">${formatRp(h.totalLumpSum)}</td>
      <td>
        <button class="btn-view" onclick="lihatDetail(${k.id})">Detail</button>
        <button class="btn-del"  onclick="hapusKaryawan(${k.id})">Hapus</button>
      </td>
    </tr>`;
  }).join('');
}

// ── UPDATE STATS ────────────────────────────────────
function updateStats() {
  const counts = { total: karyawanList.length, normal: 0, terlambat: 0, dipercepat: 0, belum: 0 };
  karyawanList.forEach(k => {
    const h = hitungPensiun(k);
    if (h.status in counts) counts[h.status]++;
  });
  animCount('statTotal',      counts.total);
  animCount('statNormal',     counts.normal);
  animCount('statTerlambat',  counts.terlambat);
  animCount('statDipercepat', counts.dipercepat);
}

function animCount(id, target) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = parseInt(el.textContent) || 0;
  const diff  = target - start;
  if (diff === 0) return;
  const step  = diff / 20;
  let current = start;
  const timer = setInterval(() => {
    current += step;
    if ((diff > 0 && current >= target) || (diff < 0 && current <= target)) {
      el.textContent = target;
      clearInterval(timer);
    } else {
      el.textContent = Math.round(current);
    }
  }, 25);
}

// ── EKSPOR CSV ──────────────────────────────────────
function exportCSV() {
  if (!karyawanList.length) { showToast('⚠ Tidak ada data untuk diekspor.'); return; }

  const headers = [
    'No','NIK','Nama','Jabatan','Divisi','Tgl Lahir','Tgl Masuk','Tgl Berhenti',
    'Gaji Pokok','Usia','Masa Kerja','Status','Gaji Dasar JP',
    'JP Bulanan (Rp)','JP Lump Sum (Rp)','Iuran JHT/Bln (Rp)','Estimasi Saldo JHT (Rp)',
    'Total Manfaat (Rp)','Manfaat Cacat (Rp/bln)','Manfaat Ahli Waris (Rp/bln)',
    'Pilihan Bayar','No BPJS TK'
  ];

  const rows = karyawanList.map((k, i) => {
    const h = hitungPensiun(k);
    const statusMap = { normal:'Normal', terlambat:'Terlambat', dipercepat:'Dipercepat', belum:'Belum Pensiun' };
    return [
      i+1, k.nik, k.nama, k.jabatan||'', k.divisi||'',
      k.tglLahir, k.tglMasuk, k.tglBerhenti||'',
      h.gaji, h.usia, h.mk, statusMap[h.status]||'',
      h.gajiDasarJP, Math.round(h.jpBulanan), Math.round(h.jpLumpSum),
      Math.round(h.iuranJHTPerBulan), Math.round(h.saldoJHT), Math.round(h.totalLumpSum),
      Math.round(h.manfaatCacat), Math.round(h.manfaatAhliWaris),
      k.jenisBayar, k.noBPJS||''
    ].map(v => `"${String(v).replace(/"/g,'""')}"`).join(',');
  });

  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `PensiunID_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('✅ File CSV berhasil diunduh!');
}

// ── FORMAT GAJI INPUT (auto-format) ────────────────
document.getElementById('fGaji').addEventListener('input', function() {
  const raw = this.value.replace(/\D/g,'');
  if (raw) this.value = parseInt(raw).toLocaleString('id-ID');
  else this.value = '';
});

// ── STICKY HEADER SHADOW ────────────────────────────
window.addEventListener('scroll', () => {
  document.getElementById('siteHeader')
    .classList.toggle('scrolled', window.scrollY > 10);
});

// ── MOBILE MENU ─────────────────────────────────────
function toggleMenu() {
  document.getElementById('mobileNav').classList.toggle('open');
}

// ── KEYBOARD SHORTCUT ───────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

// 🔧 MIGRASI: Fix data lama yang mungkin masih string/persen
karyawanList = karyawanList.map(k => {
  if (typeof k.pengembangan === 'string') {
    // Kalau masih tersimpan sebagai "3", "6", atau "12"
    k.pengembangan = parseFloat(k.pengembangan) / 100;
  } else if (!k.pengembangan) {
    // Kalau gak ada sama sekali, kasih default 6%
    k.pengembangan = 0.06;
  }
  return k;
});
simpanData(); // Update localStorage dengan format baru

// ── INIT ─────────────────────────────────────────────
updateStats();
renderTable();

function formatPersen(desimal) {
  if (desimal === undefined || desimal === null) return '6%'; // default
  return Math.round(desimal * 100) + '%';
}