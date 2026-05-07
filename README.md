# PensiunID 🏛️
### Kalkulator Pensiun BPJS Ketenagakerjaan

Aplikasi web kalkulator manfaat pensiun karyawan berbasis regulasi BPJS Ketenagakerjaan Indonesia.

🔗 **Demo Live:** `https://[username].github.io/pensiun-app`

---

## ✨ Fitur

- ✅ **Hitung otomatis** JP Bulanan, JP Lump Sum, estimasi saldo JHT
- ⚡ **Semua skenario** – Pensiun Normal, Dipercepat, Terlambat, Cacat Total, Meninggal
- 💾 **Simpan lokal** – data tersimpan di browser (localStorage), tidak dikirim ke server
- 📊 **Daftar karyawan** – tampilkan, filter, cari, dan hapus data
- ⬇️ **Ekspor CSV** – unduh semua data lengkap dengan perhitungan
- 📱 **Responsive** – berfungsi sempurna di desktop, tablet, dan mobile

---

## 📐 Rumus & Regulasi

| Komponen | Rumus | Sumber |
|---|---|---|
| JP Bulanan | `MAX(1% × MK × Gaji Dasar JP, Rp 300.000)` | PP 46/2015 |
| JP Dipercepat | `JP Normal × (1 − 4% × Tahun Lebih Awal)` | Aktuaria |
| JP Lump Sum | `JP Bulanan × 12 × 15` | Standar |
| Iuran JHT/Bln | `5,7% × Gaji Pokok` | PP 46/2015 Ps.9 |
| Estimasi JHT | Future Value anuitas, bunga 6%/tahun | Asumsi |
| Manfaat Cacat | `MAX(JP Normal, 25 bulan upah)` | PP 46/2015 |
| Ahli Waris | `50% dari JP Bulanan` | PP 46/2015 |

---

## 🚀 Deploy ke GitHub Pages (3 Langkah)

### Langkah 1 – Buat Repository
1. Login ke [github.com](https://github.com)
2. Klik **New repository**
3. Nama repo: `pensiun-app` (atau nama lain)
4. Pilih **Public**
5. Klik **Create repository**

### Langkah 2 – Upload File
Upload 3 file berikut ke repository:
```
index.html
style.css
app.js
```

**Cara upload:**
- Klik **Add file** → **Upload files**
- Drag & drop ketiga file sekaligus
- Klik **Commit changes**

### Langkah 3 – Aktifkan GitHub Pages
1. Buka **Settings** di repository
2. Klik **Pages** (menu kiri)
3. Di bagian **Source**, pilih **Deploy from a branch**
4. Branch: **main**, folder: **/ (root)**
5. Klik **Save**
6. Tunggu 1–3 menit → website siap di:
   `https://[username].github.io/pensiun-app`

---

## 🗂️ Struktur File

```
pensiun-app/
├── index.html    ← Struktur halaman & konten
├── style.css     ← Tampilan & desain
├── app.js        ← Logika perhitungan & interaksi
└── README.md     ← Dokumentasi ini
```

---

## ⚙️ Parameter Default

| Parameter | Nilai | Sumber |
|---|---|---|
| Usia Pensiun Normal | 57 tahun | Perusahaan |
| Usia Min. Dipercepat | 46 tahun | PP 46/2015 |
| MK Min. Dipercepat | 10 tahun | PP 46/2015 |
| Faktor JP | 1%/tahun | PP 46/2015 |
| JP Minimum | Rp 300.000/bln | BPJS TK 2024 |
| Batas Gaji JP | Rp 9.559.600 | BPJS TK 2024 |
| Iuran JHT | 5,7% (3,7% + 2%) | PP 46/2015 |
| Bunga JHT | 6%/tahun | Asumsi |

---

## ⚠️ Disclaimer

Hasil perhitungan bersifat **estimasi**. Nilai aktual saldo JHT dan manfaat JP dapat berbeda. Gunakan aplikasi **JMO (Jamsostek Mobile)** atau kunjungi kantor BPJS Ketenagakerjaan untuk informasi resmi.

---

**Regulasi:** PP No. 45/2015 (JHT) · PP No. 46/2015 (JP) · UU No. 40/2004 (SJSN) · UU No. 24/2011 (BPJS)
