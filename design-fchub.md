# FCHub — Design Guide

Panduan visual frontend FCHub (sistem pencatatan produksi penjahit Firdaus Collection). Gaya mengacu pada referensi dashboard keuangan: kartu putih bersudut besar di atas latar abu kehijauan, satu aksen hijau lime, tombol dan pill hijau tua, angka besar yang jadi fokus.

> Semua nilai warna di bawah adalah perkiraan dari gambar referensi. Sesuaikan lewat variabel CSS di satu tempat (lihat bagian Implementasi).

---

## 1. Prinsip visual

1. **Angka adalah pahlawan.** Total pcs, upah, dan progres ditampilkan besar dan tebal; label di sekitarnya kecil dan redup.
2. **Satu aksen.** Hijau lime hanya untuk hal yang penting (kartu utama, progres, tombol aksi utama, penanda reward). Selebihnya putih, abu, dan hijau tua.
3. **Kartu, bukan tabel.** Informasi dibagi ke kartu bersudut besar dengan jarak lega. Tabel hanya untuk rekap upah di layar lebar.
4. **Mobile-first.** Penjahit memakai HP. Semua kartu menumpuk satu kolom, tombol besar, jempol mudah menjangkau aksi utama.
5. **Tenang dan bersih.** Tanpa gradien tebal, tanpa bayangan berat, tanpa dekorasi yang tidak membawa informasi.

---

## 2. Design tokens

### Warna

| Token | Nilai | Pemakaian |
| --- | --- | --- |
| `--bg` | `#F2F4EF` | Latar halaman |
| `--surface` | `#FFFFFF` | Kartu biasa |
| `--surface-muted` | `#F6F8F3` | Panel dalam kartu, track progress |
| `--lime-500` | `#B6F36A` | Kartu utama, tab aktif, tombol bulat aksi |
| `--lime-400` | `#A3E84F` | Isi progress bar dan ring |
| `--lime-100` | `#E8FAD0` | Chip tipis, latar badge sukses |
| `--forest-900` | `#12331C` | Tombol primer, pill gelap, teks di atas lime |
| `--ink` | `#0F1A12` | Teks utama dan angka besar |
| `--muted` | `#7A857C` | Label, caption, ikon pasif |
| `--line` | `#E6EAE3` | Garis pemisah dan border tipis |
| `--positive` | `#1F9D55` | Angka naik, status disetujui |
| `--negative` | `#E5484D` | Angka turun, status ditolak |
| `--warning` | `#F5A524` | Status menunggu |

Pemetaan status input:

| Status | Warna badge | Ikon |
| --- | --- | --- |
| Menunggu | latar `warning` 15%, teks `warning` gelap | `Clock` |
| Disetujui | latar `lime-100`, teks `positive` | `Check` |
| Ditolak | latar `negative` 12%, teks `negative` | `X` |

Kontras: teks di atas `lime-500` selalu `forest-900`, bukan putih.

### Palet Warna Proyek (Pengecualian Terbatas Satu Aksen)

Sebagai **pengecualian terbatas** dari prinsip satu aksen hijau lime, FCHub menyediakan palet 8 warna harmonis khusus untuk membedakan indikator multi-proyek (titik kalender, bar garis waktu/timeline, badge kartu proyek, dan chip filter). Indikator tidak boleh hanya mengandalkan warna semata (a11y), melainkan selalu disertai nama lengkap atau inisial proyek.

| Kunci | Nama | Hex Utama | Latar Badge | Border | Pemakaian |
| --- | --- | --- | --- | --- | --- |
| `p1` | Biru Laut (Ocean) | `#2563EB` | `#EFF6FF` | `#BFDBFE` | Proyek tas ransel / sekolah |
| `p2` | Hijau Zamrud (Emerald) | `#059669` | `#ECFDF5` | `#A7F3D0` | Proyek totebag instansi |
| `p3` | Kuning Kunyit (Amber) | `#D97706` | `#FFFBEB` | `#FDE68A` | Proyek tas souvenir / seminar |
| `p4` | Ungu Violet (Purple) | `#7C3AED` | `#F5F3FF` | `#DDD6FE` | Proyek pouch / dompet kain |
| `p5` | Merah Mawar (Rose) | `#E11D48` | `#FFF1F2` | `#FECDD3` | Proyek tas belanja / grocery |
| `p6` | Biru Kehijauan (Cyan) | `#0891B2` | `#ECFEFF` | `#A5F3FC` | Proyek tas promosi UMKM |
| `p7` | Jingga Bata (Orange) | `#EA580C` | `#FFF7ED` | `#FED7AA` | Proyek tas spunbond / custom |
| `p8` | Nila Tua (Indigo) | `#4F46E5` | `#EEF2FF` | `#C7D2FE` | Proyek tas kanvas / premium |

Aturan visual:
- Proyek baru otomatis mendapatkan warna yang paling jarang dipakai di antara proyek yang ada.
- Pada kalender, jika ada lebih dari 4 proyek berproduksi di hari yang sama, tampilkan 4 titik pertama dan sisanya badge `+n`.
- Garis waktu horizontal di HP dapat digeser secara mulus (touch scroll) dengan penanda garis vertikal "Hari Ini".

### Tipografi

- Font: **Plus Jakarta Sans** (alternatif: Urbanist, Outfit) lewat `next/font/google`.
- Angka memakai `font-variant-numeric: tabular-nums`.

| Peran | Ukuran / tinggi baris | Berat |
| --- | --- | --- |
| Angka hero | 44 / 52 (mobile 36 / 44) | 600 |
| Angka kartu | 28 / 34 | 600 |
| Judul halaman (sapaan) | 24 / 32 | 600 |
| Judul kartu | 16 / 24 | 600 |
| Isi | 14 / 22 | 400 |
| Label dan caption | 12 / 16 | 500, warna `muted` |

### Bentuk dan jarak

| Token | Nilai |
| --- | --- |
| Radius kartu | 24px |
| Radius panel dalam | 16px |
| Radius input dan tombol | 14px (tombol utama bisa pill penuh) |
| Radius pill dan badge | 999px |
| Padding kartu | 20px (mobile), 24px (desktop) |
| Jarak antar kartu | 12px (mobile), 16px (desktop) |
| Bayangan | `0 1px 2px rgba(15,26,18,0.04)`; tanpa bayangan besar |
| Target sentuh minimum | 44 x 44px |

---

## 3. Komponen

**Card**: latar `surface`, radius 24, padding 20-24. Header kartu = ikon dalam kotak 36px bersudut 12 di kiri, judul di sebelahnya, menu `...` atau chip pilihan (misal bulan) di kanan.

**Card Aksen (lime)**: latar `lime-500`, teks `forest-900`. Hanya satu per layar. Boleh ada pola garis tipis atau ikon bintang transparan di pojok kanan atas sebagai dekorasi halus.

**Tab pill (navigasi atas desktop)**: deretan teks; tab aktif berupa pill `lime-500` dengan teks `forest-900`, tab lain teks `muted`.

**Bottom nav (mobile)**: 4 item (ikon + label 12px), item aktif memakai pill `lime-500`. Tinggi 64px, latar `surface`, radius atas 24.

**Tombol**

| Jenis | Gaya |
| --- | --- |
| Primer | Latar `forest-900`, teks putih, tinggi 48, pill |
| Sekunder | Border `line`, latar putih, teks `ink` |
| Aksi bulat | Lingkaran 64px `lime-500`, ikon panah `forest-900` (pengganti tombol kirim/ke detail) |
| Ikon kecil | Lingkaran 36px, ikon centang (setujui) dan X (tolak) di daftar approval |

**Segmented pill**: dua sampai tiga opsi dalam wadah `surface-muted`, opsi aktif berlatar putih atau `forest-900`. Dipakai untuk memilih tanggal kerja (Hari Ini / Kemarin / Kustom) dan filter rentang minggu rekap upah.

**Dropdown pemilih proyek (<select>)**: elemen `<select>` native dengan `appearance: none` dan ikon `ChevronDown` di kanan, sehingga di HP membuka pemilih bawaan perangkat (native picker). Tinggi minimal 56px, radius 14px, latar `surface-muted`, border `line`, teks 16px (mencegah zoom otomatis pada iOS), dan memotong nama proyek panjang dengan ellipsis satu baris. Dipakai khusus untuk memilih proyek di formulir Input penjahit.

**Badge status**: pill kecil (tinggi 24, teks 12/500) sesuai pemetaan status.

**Progress bar**: track `surface-muted` tinggi 8, isi `lime-400`, label persentase dalam pill `forest-900` kecil di ujung isi (seperti penanda 51% pada referensi).

**Ring progress**: SVG sederhana, tebal 14, track `surface-muted`, isi `lime-400`, angka di tengah (misal pcs hari ini), chip perubahan di bawahnya.

**Daftar item (riwayat dan approval)**: ikon bulat 40px di kiri, dua baris teks (judul 14/600, keterangan 12 `muted`), nilai di kanan (`positive` atau `negative` untuk selisih). Pemisah garis `line` tipis.

**Input angka besar**: kolom tinggi 72, angka 36/600 di tengah, `inputmode="numeric"`, tombol `-` dan `+` bulat di kedua sisi.

**Chip info**: pill tipis `lime-100` dengan teks `positive` kecil, contoh "+40% bulan ini" atau "Di atas ambang reward".

---

## 4. Layout halaman

### Grid

- Desktop (>= 1024px): 12 kolom, jarak 16, lebar konten maksimum 1200.
  - Baris atas: kartu hero (8 kolom) + kartu aksen lime (4 kolom).
  - Baris bawah: tiga kartu (4 kolom masing-masing).
- Tablet (640-1023px): 2 kolom, kartu hero memenuhi lebar.
- Mobile (< 640px): satu kolom, bottom nav tetap di bawah, konten diberi padding bawah 88px.

### Header

Sapaan "Halo, {nama}" di kiri (24/600 dengan avatar bulat), tab pill di tengah (desktop saja), ikon pencarian dan notifikasi bulat di kanan. Di mobile: sapaan dan avatar saja.

### Peran Penjahit

| Halaman | Isi |
| --- | --- |
| Beranda | Kartu hero "Pcs disetujui minggu ini" (angka besar, chip estimasi upah, tombol aksi bulat ke Input); kartu lime "Leaderboard proyek" (peringkat sendiri, progres menuju ambang reward); kartu "Hari ini" (ring pcs); daftar "Riwayat terbaru" dengan badge status |
| Input | Dropdown pilih proyek (<select> native 56px, rounded 14); Segmented pill tanggal (default hari ini); input angka besar; tombol primer lebar "Kirim" |
| Riwayat | Daftar per tanggal dengan badge status dan catatan owner bila ditolak atau dikoreksi |
| Leaderboard | Daftar peringkat: nomor, avatar, nama, total pcs, progress bar tipis; baris milik sendiri disorot `lime-100`; penanda bintang bagi yang melewati ambang |

### Peran Owner

| Halaman | Isi |
| --- | --- |
| Dashboard | Kartu hero progres proyek (misal 7.200 / 16.000 pcs, progress bar besar); kartu lime "Menunggu approval" (jumlah input + tombol bulat ke antrean); kartu produksi minggu ini (ring); kartu upah minggu ini (ringkasan per penjahit teratas dengan bar); kartu antrean singkat |
| Approval | Daftar input menunggu; tiap baris punya tombol bulat centang dan X, ketuk baris untuk koreksi jumlah; tombol "Setujui semua" tetap di bawah (mobile) atau di header kartu (desktop) |
| Rekap upah | Segmented pill pilih minggu; desktop: tabel (penjahit, pcs disetujui, tarif, upah) dengan total di kartu lime; mobile: daftar kartu per penjahit |
| Proyek | Daftar proyek sebagai kartu: nama, progres, tarif, deadline; form tambah dalam sheet |
| Penjahit | Daftar penjahit aktif; tombol reset PIN per baris |

---

## 5. Ikon dan ilustrasi

- Pustaka ikon: `lucide-react`, garis 1.75px, ukuran 20 (di dalam kotak 36).
- Tanpa foto atau ilustrasi besar; avatar bulat dengan inisial bila belum ada foto.
- Dekorasi hanya pada kartu lime (bintang atau pola tipis transparan).

---

## 6. Interaksi dan gerak

- Transisi 150-200ms (`ease-out`) pada hover, fokus, dan pergantian tab.
- Ring dan progress bar beranimasi sekali saat dimuat (300-500ms).
- Tombol ditekan: turun 1px dan gelap 8%.
- Setelah input terkirim: toast singkat "Terkirim, menunggu persetujuan" dan kolom angka dikosongkan.
- Hormati `prefers-reduced-motion`: matikan animasi ring dan progress.

---

## 7. Aksesibilitas

- Kontras teks minimal 4.5:1; teks `muted` hanya untuk label sekunder, bukan informasi penting.
- Status tidak hanya dibedakan warna: selalu ada ikon dan teks pada badge.
- Fokus terlihat: cincin 2px `forest-900` dengan jarak 2px.
- Semua kontrol interaktif minimal 44 x 44px.
- Angka memakai pemisah titik gaya Indonesia (`16.000`), mata uang `Rp` di depan angka.

---

## 8. Implementasi

### Variabel CSS (`globals.css`)

```css
:root {
  --bg: #f2f4ef;
  --surface: #ffffff;
  --surface-muted: #f6f8f3;
  --lime-500: #b6f36a;
  --lime-400: #a3e84f;
  --lime-100: #e8fad0;
  --forest-900: #12331c;
  --ink: #0f1a12;
  --muted: #7a857c;
  --line: #e6eae3;
  --positive: #1f9d55;
  --negative: #e5484d;
  --warning: #f5a524;
  --radius-card: 24px;
  --radius-panel: 16px;
  --radius-control: 14px;
}

body {
  background: var(--bg);
  color: var(--ink);
  font-feature-settings: "tnum";
}
```

### Tailwind

Petakan token ke tema (`colors`: `bg`, `surface`, `lime`, `forest`, `ink`, `muted`, `line`, `positive`, `negative`, `warning`; `borderRadius`: `card`, `panel`, `control`) agar kelas seperti `bg-surface rounded-card p-5` dipakai konsisten.

### Komponen yang dibuat lebih dulu (shadcn/ui sebagai dasar, tema diganti)

`Card`, `CardAccent`, `Button`, `SegmentedPill`, `StatusBadge`, `ProgressBar`, `RingProgress`, `ListItem`, `NumberInput`, `BottomNav`, `TopTabs`, `Toast`.

---

## 9. Pemetaan dari referensi ke FCHub

| Elemen referensi | Dipakai di FCHub sebagai |
| --- | --- |
| Kartu saldo besar + pilihan mata uang | Kartu hero total pcs disetujui + pilihan proyek |
| Tombol panah bulat lime | Aksi utama ke halaman Input (penjahit) atau antrean Approval (owner) |
| Kartu lime "Priority / Rewards" | Leaderboard dan penanda reward (penjahit), jumlah menunggu approval (owner) |
| Kartu "Spending" dengan ring | Ring produksi hari ini atau minggu ini |
| Kartu "Earning" dengan bar rincian | Estimasi upah dan rincian per proyek atau per penjahit |
| Kartu "Transactions" dengan centang dan X | Riwayat input (penjahit) dan antrean approval (owner) |
| Tab pill (Overview, Wealth, ...) | Navigasi desktop; bottom nav di mobile |

---

## 10. Hindari

- Menambah warna aksen kedua.
- Bayangan tebal, gradien mencolok, atau sudut tajam pada kartu.
- Tabel lebar di mobile; ganti dengan daftar kartu.
- Teks putih di atas lime.
- Lebih dari satu kartu lime dalam satu layar.

---

## 11. Maskot dan Ucapan (Pesan Hangat Penjahit)

Sistem FCHub menyediakan sapaan harian sebelum input dan perayaan ucapan setelah mengirim hasil kerja harian menggunakan karakter maskot **Fiko** (kucing hijau berdasi yang ramah dan memotivasi).

### 11.1 Pemetaan Enam Pose Maskot
Semua pose maskot disimpan sebagai berkas WebP transparan teroptimasi ($\le 480$ px, target $\le 80$ KB, bebas layout shift) di `public/mascot/`, dengan berkas resolusi tinggi asli diarsipkan di `design-assets/mascot/`:
1. **`ajakan`** (`/mascot/pose-target-harian.webp`): Kucing hijau berdasi, mata terpejam tersenyum, menunjuk ke samping mengajak bekerja.
2. **`tercapai`** (`/mascot/pose-target-tercapai.webp`): Kucing hijau berdasi melompat gembira dengan jempol merayakan pencapaian target harian.
3. **`melampaui`** (`/mascot/pose-melampaui-target.webp`): Kucing hijau berdasi terkejut senang, mata berbintang saat hasil kerja melampaui target harian ($\ge 125\%$) atau rekor pribadi baru.
4. **`istirahat`** (`/mascot/pose-beristirahat.webp`): Kucing hijau berdasi duduk santai melipat kaki/bersandar tenang, untuk sapaan hari libur kalender kerja tanpa input.
5. **`gagal`** (`/mascot/pose-gagal-terkirim.webp`): Kucing hijau berdasi ekspresi khawatir/bingung memegang kepala atau cemas, untuk indikasi gagal kirim / offline.
6. **`belumCapai`** (`/mascot/pose-belum-capaitarget.webp`): Kucing hijau berdasi menatap penuh harap dan memberi semangat hangat, untuk kartu sapaan sore/malam bila input kerja belum mencapai target harian.

### 11.2 Aturan Animasi CSS
- Animasi dibuat murni dengan CSS (`transform` dan `opacity`), tanpa library eksternal.
- **Ajakan**: Muncul dengan fade-up singkat, lalu gerakan melayang halus (`translateY: ±5px`, 2.4 detik, `ease-in-out` berulang) disertai kemiringan bergantian (`±1.5°`).
- **Tercapai**: Pop-in cepat (skala $0.7 \rightarrow 1.08 \rightarrow 1.0$, durasi 450 ms), satu kali lompatan ringan, lalu gerakan melayang halus.
- **Melampaui**: Pop-in lebih dramatis (skala $0.6 \rightarrow 1.12 \rightarrow 1.0$), goyangan kecil, 4 partikel bintang CSS berkilau di sekitarnya satu kali putar, lalu gerakan melayang halus.
- **Istirahat**: Bernapas pelan (`scale(1)` ke `scale(1.02)`, durasi 4 detik, `ease-in-out` berulang), tanpa gerakan naik-turun atau miring.
- **Gagal**: Bergoyang horizontal kecil sekali lalu diam (`translateX: ±4px`, 2 siklus ~400 ms, `ease-in-out` tidak berulang).
- **Belum Capai**: Melayang halus pelan (`translateY: ±3px`, durasi 3 detik, `ease-in-out` berulang).
- **Aksesibilitas & Pengurangan Gerak**:
  - Dilarang memakai efek zoom besar yang berulang.
  - Menghormati pengaturan sistem `prefers-reduced-motion` (gerakan transform dinonaktifkan, hanya fade).
  - Dilengkapi tombol toggle pengguna "Animasi Maskot" (nyala/mati) yang disimpan di `localStorage` (dengan fallback `try/catch`).

### 11.3 Tampilan Sapaan & Perayaan Setelah Kirim
1. **Sapaan Harian (`DailyGreeting`)**:
   - Tampil di atas form `/penjahit/input` dan di Beranda penjahit (tepat di atas ring target produksi).
   - Dimensi maskot: tinggi 96 px di layar HP dan 120 px di layar desktop.
   - Statis (bukan modal), tidak menambah ketukan alur kerja penjahit.
   - Atribut aksesibilitas: `role="status"` dan `aria-live="polite"` dengan kontras minimal 4.5:1.
   - **Kondisi Hari Libur Tanpa Input**: Kartu sapaan menampilkan pose `istirahat` bernapas pelan dengan pesan santai (*"Hari ini libur kalender. Selamat beristirahat!"*) tanpa ajakan mengejar target.
   - **Kondisi Sore/Malam Belum Capai Target**: Jika penjahit sudah mencatat sebagian hasil kerja ($0 < \text{total} < \text{target}$) pada sore ($\ge 15.00$) atau malam hari, kartu sapaan menggunakan pose `belumCapai` dengan kalimat hangat penuh motivasi (*"Sedikit demi sedikit lama-lama jadi bukit. Tetap semangat!"*) tanpa kata menyindir/menyalahkan. Fitur ini dapat dinonaktifkan via toggle `PAKAI_POSE_BELUM_CAPAI = false` di `lib/config.ts` untuk kembali ke pose `ajakan`.
2. **Ucapan Setelah Kirim (`SubmissionCelebrationModal`)**:
   - Tampil **HANYA** setelah Server Action `createEntryAction` dikonfirmasi berhasil di database.
   - Jika hasil kerja setelah kirim masih di bawah target harian, ucapan perayaan **TETAP memakai pose `ajakan`** (tidak pernah memakai pose `belumCapai` pada modal perayaan kirim).
   - **Perayaan Penuh** (bottom sheet di HP, dialog di desktop, maskot ~170 px): Ditampilkan pada input pertama di hari tersebut atau saat terjadi perubahan pose (misal naik dari ajakan ke tercapai/melampaui). Dilengkapi tombol "Input Lagi" dan "Lihat Riwayat", serta teks kecil penenang *"Menunggu persetujuan owner"*. Hilang otomatis setelah ~3.5 detik atau saat diketuk.
   - **Perayaan Kompak** (toast/banner melayang): Ditampilkan pada input berikutnya di hari yang sama tanpa perubahan pose. Hilang otomatis setelah ~2.5 detik.
   - **Tanpa Nominal Upah**: Ucapan dan perayaan dilarang menyebut nominal rupiah karena entri baru berstatus `menunggu` dan belum diverifikasi owner.
3. **Kondisi Gagal Terkirim & Mode Offline**:
   - Menggunakan maskot pose **`gagal`** (tinggi 96 px) dengan animasi goyang kecil sekali lalu diam (`mascot-shake`).
   - Kartu peringatan memiliki atribut aksesibilitas `role="alert"` dan `aria-live="assertive"`.
   - Pesan ramah dan tidak menyalahkan penjahit:
     - Jika offline (`!navigator.onLine`): *"Sepertinya sinyal sedang putus. Isianmu aman, coba kirim lagi saat tersambung."*
     - Jika error jaringan/server: *"Gagal terkirim. Isianmu aman, coba lagi."*
   - Isian form (jumlah pcs, tanggal, dan proyek) **tetap utuh** di layar sehingga penjahit tidak perlu mengetik ulang.
   - Dilengkapi tombol tindakan **"Coba Lagi"** dengan tinggi minimal $\ge 44 \times 44$ px untuk retry langsung.
   - Bebas suara bising, konfeti, atau perayaan.
4. **Proteksi Anti Input Ganda 2 Menit**:
   - Untuk mencegah duplikasi entri saat koneksi lambat atau penjahit mengetuk tombol "Coba Lagi" berulang kali, Server Action memeriksa entri identik (`user_id`, `project_id`, `tanggal_kerja`, `qty`, status bukan ditolak) dalam rentang 2 menit terakhir (`dibuat_pada >= now() - interval '2 minutes'`).
   - Jika terdeteksi duplikasi, server mengembalikan respon `alreadyRecorded: true`.
   - Antarmuka tidak menampilkan kartu gagal, melainkan kotak ramah: *"Sepertinya input ini sudah tercatat"* disertai tombol **"Lihat Riwayat"** dan formulir dikosongkan/reset agar tidak memicu duplikasi lanjutan.

### 11.4 Cara Menambah Pose Baru
Seluruh pemetaan pose dikelola di **SATU tempat** di `lib/mascot.ts`. Untuk menambah pose baru:
1. Tambahkan nama pose pada tipe `MascotPose` di `lib/mascot.ts`.
2. Daftarkan path berkas WebP, lebar, tinggi, dan deskripsi pada objek `MASCOT_ASSETS`.
3. Tentukan aturan pemicu pesan di `lib/messages.ts`.
4. Tambahkan kelas animasi pendukung di `app/globals.css`.

### 11.5 Catatan Bisnis & TODO(owner)
- `TODO(owner)`: Konfirmasi nama panggilan resmi maskot konveksi Firdaus Collection (nilai konfigurasi saat ini: `"Fiko"` di `lib/config.ts`).
- `TODO(owner)`: Konfirmasi ambang kelipatan untuk status melampaui target (nilai konfigurasi saat ini: `MELAMPAUI_RASIO = 1.25` atau 125% di `lib/config.ts`).
- `TODO(owner)`: Konfirmasi apakah target harian konveksi seragam 100 pcs untuk semua penjahit atau berbeda per proyek/tahap kerja.
- `TODO(owner)`: Konfirmasi apakah penggunaan pose `belumCapai` pada sapaan sore/malam hari dirasa memotivasi atau justru membebani penjahit (dapat dinonaktifkan kapan saja dengan `PAKAI_POSE_BELUM_CAPAI = false` di `lib/config.ts`).

---

## 12. Antarmuka Serah Terima Upah Tunai & Tanda Tangan Tablet Owner

Upah dibayarkan tunai setiap hari Sabtu saat penjahit bertemu tatap muka dengan owner di konveksi. Sistem FCHub tidak memproses transaksi transfer atau perbankan, melainkan menyediakan mekanisme pencatatan tanda terima tunai resmi bertanda tangan digital di tablet owner yang aman, sah, dan tamper-proof.

### 12.1 Layar Penuh Serah Terima (Kiosk Mode di Tablet)
- **Komponen**: `components/wage/HandoverModal.tsx`
- **Konsep Tampilan**: Kiosk layar penuh berlatar gelap elegan (`bg-[#0B150F]`) yang terisolasi total, minim distraksi, dan **tidak menampilkan data penjahit lain**.
- **Elemen Antarmuka**:
  - Nama dan username penjahit yang sedang berhadapan.
  - Kartu rincian proyek (`pcs × tarif = subtotal`) dengan warna palet proyek FCHub.
  - **Angka Total Besar** (`text-[34px]` s.d. `text-[42px]` hijau lime `#B6F36A`) sebagai fokus utama verifikasi kedua belah pihak.
  - **Teks Pernyataan Sah**: *"Saya menyatakan telah menerima uang tunai sebesar Rp{total} untuk hasil kerja periode {mulai} s.d. {selesai}."*
  - **Pilihan Penerima**: Toggle "Penjahit Sendiri" vs "Diwakilkan" (jika diwakilkan, wajib mengisi nama lengkap penerima dan hubungan keluarga).
  - **SignaturePad**: Kanvas tanda tangan responsif dengan tombol ulangi.
  - **Tombol Utama**: "Simpan Tanda Terima" (hanya aktif setelah goresan tanda tangan valid).
  - **Aksi Sekunder Hati-hati**:
    - *"Penjahit keberatan dengan jumlah"*: Membuka dialog pencatatan perselisihan (`record_wage_dispute`) ke tabel audit tanpa mencatat uang keluar.
    - *"Bayar tanpa tanda tangan"*: Membuka dialog alasan darurat wajib minimal 10 karakter (`pay_wage_without_signature`).
- **Mode Antrean Berkelanjutan**:
  - Tombol *"Mulai Antrean Serah Terima"* memuat seluruh penjahit yang belum lunas minggu ini.
  - Indikator progres: *"Penjahit X dari Y dalam antrean"*.
  - Layar perantara *"Terima Kasih"* setelah sukses simpan sebelum melangkah ke orang berikutnya.
  - **Proteksi Keluar Kiosk dengan PIN Owner**: Tombol keluar antrean meminta 6-digit PIN owner (verifikasi Server Action mandiri tanpa mengganggu sesi browser, dibatasi 5 percobaan per 15 menit).

### 12.2 Kanvas Tanda Tangan (`SignaturePad`)
- **Komponen**: `components/wage/SignaturePad.tsx`
- **Spesifikasi Teknis**:
  - Berbasis Pointer Events murni (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`) tanpa dependensi library eksternal.
  - `touch-action: none` untuk mencegah gesture scroll browser saat jari atau stylus menggores kanvas.
  - Skala rendering otomatis mengikuti `window.devicePixelRatio` layar tablet (Retina / High-DPI).
  - Garis goresan mulus memakai kurva Bézier kuadratik (`quadraticCurveTo`) dan memperhitungkan sensitivitas tekanan stylus (`pointerEvent.pressure`).
  - **Pemotongan Otomatis (Auto-Crop Bounding Box)**: Kanvas memotong ruang kosong di sekitar tanda tangan dengan bantalan 12 px, skala maksimal lebar 600 px, dan ukuran target $\le 60$ KB PNG transparan.
  - **Validasi Anti-Coretan Asal**: Menghitung panjang kumulatif goresan ($\ge 100$ px) dan dimensi coretan ($\ge 40 \times 20$ px) agar klik titik tidak sengaja ditolak sistem.

### 12.3 Slip Bukti Penerimaan Upah Resmi (Cetak A5/A4 & PDF)
- **Komponen**: `components/wage/ReceiptSlipModal.tsx`
- **Spesifikasi Dokumen**:
  - Standar cetak konveksi Firdaus Collection: ukuran A5 landscape / A4 dengan tata letak resi resmi.
  - Menampilkan: Nomor Referensi unik sistem (`UPH-YYYY-XXXXX`), nama penjahit, rentang tanggal kerja, tabel rincian proyek, total nominal rupiah, nama petugas pencatat (owner), dan stempel digital.
  - **Tanda Tangan Gambar**: Dimuat melalui signed URL privat berumur pendek (60 detik) khusus untuk owner yang terautentikasi.
  - **Sidik SHA-256 Tamper-Proof**: Menampilkan 8 karakter pertama sidik bukti transaksi (`bukti_sha256`) sebagai kode verifikasi integritas data.
  - **Kasus Tanpa Tanda Tangan**: Tanda tangan digantikan oleh cap peringatan tegas bergaris tebal: *"DIBAYAR TANPA TANDA TANGAN — Alasan: {alasan}"*.

### 12.4 Larangan Jalur Pembayaran Massal
Sesuai Aturan Bisnis #22h, seluruh tombol dan rute "Tandai semua dibayar" dinonaktifkan permanen dari FCHub. Setiap pencatatan upah tunai wajib melalui proses serah terima perorangan di hadapan owner demi integritas audit dan keabsahan tanda terima.

---

## 13. Banner Sapaan dan Ornamen

> **Pengecualian Terbatas Prinsip "Tanpa Dekorasi"**: Ornamen tema jahit (`components/brand/SewingOrnaments.tsx`) dan aset logo resmi di `public/brand/` merupakan pengecualian terbatas atas aturan "tenang dan bersih tanpa dekorasi", selama **hanya** memakai token warna yang sudah ada (`--lime-500`, `--forest-900`, lime lebih terang, dan putih transparan) tanpa menambah warna baru.

### 13.1 Komposisi Banner (`components/brand/HeroBanner.tsx`)
- **Kontainer**: `<section aria-label="Sapaan">` berlatar `--lime-500` (`#B6F36A`), radius `24px`, padding `24–32px` (`20px` di HP), tinggi minimal `160px` di tablet/desktop dan fleksibel di HP.
- **Sisi Kiri (Teks)**:
  - Judul tebal (`28–32px` desktop, `22–24px` HP) berwarna `forest-900` (`#12331C`) dengan kontras $\ge 4,5:1$. Nama owner yang panjang dipotong dengan ellipsis (`truncate`) agar tidak terpotong di lebar `360px`.
  - Subjudul deterministik (`16–18px` desktop, `14px` HP) berdasarkan jam `Asia/Jakarta` dari `lib/greeting.ts` (*pagi/siang*, *sore*, *malam*).
  - Level heading memakai `<h2>` agar tidak terjadi duplikasi `<h1>` di halaman dashboard.
- **Sisi Kanan (Logo)**:
  - Menampilkan `public/brand/logo-fc.png` (berlatar transparan) memakai `next/image` dengan `width` & `height` tetap dan `priority` (di atas lipatan), tinggi `110–140px` di tablet/desktop dan `76px` di HP, vertikal di tengah, tetap statis.

### 13.2 Aturan Zona Bebas Ornamen & Batas Opacity
- **Zona Bebas Teks**: Sekitar **55% bagian kiri** kartu dibiarkan bebas dari elemen ornamen jelas agar teks sapaan selalu bersih dan mudah dibaca; seluruh ornamen berada pada `z-0` dengan `aria-hidden="true"` dan `pointer-events: none`.
- **Tekstur Anyaman Kain**: Pola `repeating-linear-gradient` silang 45°/-45° hijau tua dengan opacity sangat tipis (`4–6%`).
- **Lingkaran Lembut**: Maksimal 2 lingkaran besar (kiri bawah putih opacity ~16%, kanan atas lime terang opacity ~35%) yang sebagian terpotong tepi kartu (`overflow-hidden`), ditambah aura radial tipis di belakang logo.
- **Elemen Jahit SVG Inline (`< 8 KB`)**:
  - Benang melengkung putus-putus (`stroke-dasharray: 6 10`, hijau tua opacity `20–25%`) menuju jarum kecil di kanan.
  - 3–4 kancing kecil (opacity `10–14%`) di sepanjang garis dan 2–3 tas kecil bergaya garis (*outline*, opacity `10–14%`) di bagian atas-tengah.
  - 3 kilau 4-sudut putih di sekitar logo.
- **Responsivitas HP**: Di layar sempit (`< 640px`), ornamen disederhanakan menjadi benang, 1 tas kecil, dan 1 lingkaran lembut agar tetap bersih dan bebas gulir horizontal.

### 13.3 Animasi Banner
- Hanya menggunakan properti `transform` dan `opacity`:
  - Emoji tangan melambai (`👋`): melambai 1 kali saat dimuat (`0.9s`).
  - Kilau di sekitar logo: berkelip pelan (`opacity` 0,4 ke 1, `3s`, jeda bergantian).
  - Jarum jahit: bergeser sangat halus ($\pm 4\text{ px}$, `6s`, berulang).
  - Logo tidak dianimasikan (statis).
- Menghormati `prefers-reduced-motion: reduce` dan kelas `.mascot-no-motion` (seluruh animasi dinonaktifkan).

---

## 14. Watermark Merek

> **Pengecualian Terbatas Prinsip "Tanpa Dekorasi"**: Watermark logo Firdaus Collection (`components/brand/BrandWatermark.tsx`) di latar belakang halaman owner dan penjahit merupakan pengecualian terbatas untuk identitas merek konveksi, dengan syarat tidak mengganggu keterbacaan konten utama.

- **Komponen & Penempatan**: Server Component `BrandWatermark` dipasang hanya melalui layout bersama [`app/owner/layout.tsx`](file:///e:/Kuliah/Semester%205/FCHUB-System/app/owner/layout.tsx) dan [`app/penjahit/layout.tsx`](file:///e:/Kuliah/Semester%205/FCHUB-System/app/penjahit/layout.tsx). **Tidak** dipasang di halaman login (`/login`).
- **Komposisi & Posisi**: Satu elemen statis `position: fixed; inset: 0; z-index: 0; pointer-events: none; aria-hidden="true"` tanpa animasi, filter, blur, atau mask agar ringan di HP murah. Logo `/brand/logo-fc.png` (warna asli dipertahankan, transparan, $\le 80\text{ KB}$) ditempatkan di **tengah layar** (`--watermark-position: center`), tetap diam saat halaman digulir dan tidak terpotong tepi layar, dengan ukuran `--watermark-size: clamp(160px, 55vw, 240px)` di HP dan `clamp(200px, 26vw, 340px)` di tablet/desktop.
- **Kontrol Variabel CSS Terpusat**: Opacity, ukuran, dan posisi dikendalikan dari `:root` di `app/globals.css`: `--watermark-opacity: 0.2`, `--watermark-size`, dan `--watermark-position: center`.
- **Halaman Login (`/login`)**: Tidak memakai watermark; sebagai gantinya menampilkan logo resmi Firdaus Collection di tengah atas formulir di dalam kartu login (`96–112 px` di tablet/desktop, `72–88 px` di HP, jarak bawah `16–24 px`).
- **Keterbacaan & Lapisan**: Seluruh konten halaman (`<main className="relative z-[1]">`), kartu (`bg-surface` solid), dialog, dan bottom nav (`bg-surface` solid) berada di atas watermark dan tidak dibuat transparan.
- **Pencetakan & Aksesibilitas**: Disembunyikan otomatis pada `@media print`, `@media (forced-colors: active)`, dan `@media (prefers-contrast: more)`. Slip cetak, bukti penerimaan PDF, dan kotak tanda tangan (`SignaturePad`) tidak memuat watermark.

---

## 15. Tata Letak Mobile Halaman Penjahit & Modal Terpusat

### 15.1 Baris Daftar Riwayat (`components/penjahit/production-entry-row.tsx`)
- **Struktur Grid 2 Kolom**: `grid-template-columns: minmax(0, 1fr) auto` agar elemen tidak pernah meluber melewati batas kartu pada layar sempit (320–430 px).
  - **Baris 1**: Tanggal tebal di kiri (`min-w-0 truncate`) dan `StatusBadge` di kanan (`shrink-0 whitespace-nowrap`, ukuran 12 px, ikon + teks tidak terpotong).
  - **Baris 2**: Nama proyek di kiri (`min-w-0 truncate` satu baris dengan ellipsis) dan jumlah pcs besar di kanan (`tabular-nums shrink-0`).
  - **Baris 3**: Rumus upah (`200 pcs × Rp750 = Rp150.000`) menggunakan **font utama** (bukan monospace) dengan `font-variant-numeric: tabular-nums` dan `[overflow-wrap:anywhere]` agar membungkus rapi.
- **Anti-Luapan Umum**: Seluruh wadah flex dan grid yang menampung teks dinamis wajib memakai `min-w-0`. Chip dan pemilih proyek di Leaderboard menggunakan `flex-wrap` agar chip `"Ambang: ..."` turun ke baris berikutnya di layar sempit.

### 15.2 Modal di Mobile Berada di Tengah Layar
- **Aturan Modal Bersama (`components/ui/dialog.tsx` & `SubmissionCelebrationModal`)**: Semua modal dan dialog di halaman penjahit **harus tampil di tengah layar pada semua lebar** (bukan bottom sheet):
  - Wadah overlay penuh: `fixed inset-0 flex items-center justify-center` dengan padding `max(16px, env(safe-area-inset-*))`.
  - Kartu modal: lebar `min(calc(100vw - 32px), 420px)` di HP, radius `24px`, `max-height: calc(100dvh - 32px)`, gulir internal (`overflow-y: auto; overscroll-behavior: contain`).
  - Animasi masuk: *fade* dan skala halus (`0.96 -> 1`), bukan geser dari bawah; menghormati `prefers-reduced-motion` (hanya fade).
  - Aksesibilitas: mengunci gulir halaman di belakang, *focus trap* dan pemulihan fokus saat ditutup, tombol `Esc` menutup, ketuk di luar menutup (kecuali dialog yang mengubah/menghapus data seperti Ubah/Hapus entri), `role="dialog"` + `aria-modal="true"` + `aria-labelledby`, serta otomatis menggulir input yang fokus ke tampilan saat papan ketik virtual HP muncul.




