# FCHub

**Sistem pencatatan produksi penjahit untuk Firdaus Collection** (konveksi tas kain).

Penjahit mencatat hasil kerja harian dari HP, owner menyetujuinya, lalu sistem menghitung upah borongan, progres proyek, dan leaderboard secara otomatis. Tidak ada lagi buku catatan ganda dan rekap manual setiap Sabtu.

![Next.js](https://img.shields.io/badge/Next.js-App_Router-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06b6d4)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_Auth-3ecf8e)

<!-- TODO: tambahkan tangkapan layar di docs/screenshots/ (dashboard owner, input penjahit, serah terima upah) lalu tautkan di sini. -->

---

## Daftar isi

1. [Latar belakang](#latar-belakang)
2. [Fitur](#fitur)
3. [Tech stack](#tech-stack)
4. [Aturan bisnis utama](#aturan-bisnis-utama)
5. [Struktur proyek](#struktur-proyek)
6. [Persiapan dan menjalankan lokal](#persiapan-dan-menjalankan-lokal)
7. [Skrip](#skrip)
8. [Deploy ke Vercel](#deploy-ke-vercel)
9. [Keamanan](#keamanan)
10. [Menulis migration baru](#menulis-migration-baru)
11. [Troubleshooting](#troubleshooting)
12. [Dokumentasi proyek](#dokumentasi-proyek)
13. [Rencana pengembangan](#rencana-pengembangan)

---

## Latar belakang

Firdaus Collection mengerjakan banyak proyek tas kain dari instansi dan pelanggan, dengan 15-18 penjahit dan target sekitar 100 pcs per penjahit per hari. Upah dibayar **borongan per pcs** dan **tunai setiap Sabtu**.

Sebelumnya, penjahit dan owner masing-masing mencatat di buku, lalu mencocokkannya secara manual setiap pekan. FCHub menggantikan proses itu:

- Penjahit mencatat hasil kerja harian (biasanya malam hari).
- Owner menyetujui, mengoreksi, atau menolak input pada hari berikutnya.
- Hanya input yang **disetujui** yang dihitung ke upah, progres proyek, dan leaderboard.
- Pembayaran tetap tunai. Sistem **tidak memproses pembayaran**; ia menghitung dan mencatat bukti penerimaan.

## Fitur

### Penjahit (dipakai dari HP)

- Login dengan username dan PIN (tanpa email).
- Input hasil kerja harian: pilih proyek lewat dropdown, tanggal, jumlah pcs.
- Riwayat input dengan status (menunggu, disetujui, ditolak) beserta catatan owner.
- Estimasi upah dengan rincian `pcs × tarif`.
- Progres menuju reward dan leaderboard untuk proyek yang reward-nya aktif.
- Pesan hangat dan maskot (sapaan sebelum input, ucapan setelah kirim).
- Status penerimaan upah mingguan (hanya baca).

### Owner (dipakai dari tablet atau laptop)

- Dashboard multi-proyek dengan pemilih proyek yang bisa dicari, banner bermerek, progres, perkiraan selesai, dan penjahit yang belum input.
- Approval harian: setujui, tolak dengan catatan, koreksi jumlah, setujui semua. Input yang tidak wajar diberi tanda peringatan.
- Rekap upah mingguan, ditambah laporan pengeluaran upah per bulan, tahun, atau rentang bebas dengan rincian per proyek dan per penjahit, ekspor CSV, dan cetak.
- Serah terima upah tunai dengan **tanda tangan penjahit di tablet**, nomor referensi, dan bukti penerimaan yang bisa dicetak.
- Kalender kerja (hari libur, lembur) dengan indikator warna per proyek.
- Kelola proyek (target, tarif, deadline, toggle reward) dan penjahit (reset PIN, nonaktifkan).
- Detail penjahit: proyek yang dikerjakan, histori pendapatan mingguan, riwayat pembayaran.
- Stok gudang: barang jadi sisa produksi dengan foto, pencarian, filter, dan riwayat mutasi stok.

## Tech stack

| Lapisan | Teknologi |
| --- | --- |
| Aplikasi | Next.js (App Router), React, TypeScript (strict) |
| Gaya | Tailwind CSS, shadcn/ui, ikon lucide-react, font Plus Jakarta Sans |
| Validasi | zod |
| Database dan Auth | Supabase (PostgreSQL, Auth, Row-Level Security) |
| Penyimpanan | Supabase Storage (bucket privat untuk foto stok dan tanda tangan) |
| Hosting | Vercel |

Login memakai username dan PIN 6 digit. Username dipetakan ke email internal `username@fchub.local` dan PIN menjadi password Supabase Auth.

## Aturan bisnis utama

Aturan ini dijaga di **database** (constraint, trigger, RLS, fungsi), bukan hanya di tampilan:

1. Hanya input berstatus **disetujui** yang dihitung ke upah, progres, dan leaderboard.
2. Upah = `qty_disetujui × tarif_snapshot`. Tarif disalin ke setiap input saat dibuat, sehingga mengubah tarif proyek tidak mengubah riwayat.
3. Jumlah asli dari penjahit tidak pernah tertimpa. Koreksi owner tercatat (siapa dan kapan).
4. Penjahit hanya melihat data miliknya sendiri. Leaderboard hanya menampilkan nama dan jumlah pcs, tanpa upah orang lain.
5. Pembayaran upah dicatat sebagai riwayat yang tidak bisa diubah atau dihapus. Pembayaran yang sudah ditandatangani tidak bisa dibatalkan; selisih ditangani dengan pembayaran tambahan.
6. Reward bersifat opsional per proyek (toggle owner). Proyek tanpa reward tidak memiliki leaderboard atau progres reward untuk penjahit.
7. Penentuan hari kerja dan libur punya satu sumber di database.
8. Stok tidak boleh minus, dan semua perubahan stok tercatat sebagai mutasi.

Daftar lengkapnya ada di [`AGENTS.md`](AGENTS.md).

## Struktur proyek

```
app/
  login/             halaman login
  owner/             halaman owner (dashboard, approval, rekap, proyek, kalender, stok, penjahit)
  penjahit/          halaman penjahit (beranda, input, riwayat, leaderboard)
components/          komponen UI bersama (kartu, tombol, pemilih proyek, maskot, banner)
lib/                 helper (format, tanggal, upah, pesan, konfigurasi, tipe database)
public/              aset yang dilayani aplikasi (logo, maskot)
design-assets/       berkas sumber desain (tidak dilayani aplikasi)
scripts/             skrip bantu (membuat owner, optimasi gambar)
supabase/
  migrations/        skema SQL, RLS, fungsi, dan view (dijalankan berurutan)
  seed.sql           data contoh untuk demo
AGENTS.md            aturan bisnis, keamanan, dan konvensi untuk pengembang dan agen AI
design-fchub.md      panduan desain
```

Struktur ini bisa berubah seiring pengembangan. Rujuk folder `app/` untuk keadaan sebenarnya.

## Persiapan dan menjalankan lokal

### Prasyarat

- Node.js versi LTS dan npm
- Git
- Akun [Supabase](https://supabase.com) (paket gratis cukup untuk uji coba)

### 1. Ambil kode dan pasang dependensi

```bash
git clone <alamat-repositori>
cd <nama-folder>
npm install
```

### 2. Siapkan project Supabase

1. Buat project baru di Supabase. Pilih region terdekat, simpan database password.
2. Di **Authentication > Sign In / Providers > Email**: biarkan provider Email **aktif**, tetapi matikan **Confirm email** (login memakai email internal yang tidak bisa dikonfirmasi).
3. Catat tiga nilai dari **Project Settings > API**: Project URL, anon (atau publishable) key, dan service_role (atau secret) key.

### 3. Isi variabel lingkungan

```bash
cp .env.example .env.local        # Windows PowerShell: copy .env.example .env.local
```

Isi `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

`SUPABASE_SERVICE_ROLE_KEY` bersifat rahasia dan hanya dipakai di server. Jangan menaruhnya di `.env.example`, kode klien, atau commit.

### 4. Jalankan migration

Di Supabase buka **SQL Editor** dan jalankan isi setiap berkas di `supabase/migrations/` **satu per satu, berurutan menurut nomor berkas**, di lembar query yang kosong. Setelah semuanya selesai:

```sql
notify pgrst, 'reload schema';
```

Catatan:

- Jalankan tiap berkas **satu kali**. Berkas dibungkus transaksi, jadi bila gagal, seluruh perubahannya dibatalkan.
- Peringatan "Potential issue detected" muncul bila berkas memuat perintah `drop`. Periksa isinya; `drop ... if exists` pada view, fungsi, atau kebijakan yang dibuat ulang itu wajar.
- Jangan menjalankan ulang berkas lama pada database yang sudah terpasang.

### 5. Buat akun owner pertama

```bash
node scripts/create-owner.mjs "<Nama Owner>" <username> <PIN-6-digit>
```

Skrip membaca `SUPABASE_SERVICE_ROLE_KEY` dari `.env.local`. Penjahit dibuat oleh owner lewat halaman **Penjahit** di aplikasi.

### 6. (Opsional) Data demo

Lihat [`supabase/README.md`](supabase/README.md) untuk mengisi data contoh (penjahit, proyek, riwayat input). Akun penjahit harus dibuat lewat Supabase Auth, jadi pengisian data demo membutuhkan skrip yang memakai service_role key.

### 7. Jalankan

```bash
npm run dev
```

Buka <http://localhost:3000> lalu login dengan akun owner. Setiap kali `.env.local` berubah, hentikan dan jalankan ulang server.

## Skrip

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run start` | Menjalankan hasil build |
| `npm run lint` | Pemeriksaan ESLint |
| `npm run typecheck` | Pemeriksaan tipe TypeScript |

Sebelum push: `lint`, `typecheck`, dan `build` harus lolos.

## Deploy ke Vercel

1. **Jalankan migration yang baru di Supabase terlebih dahulu.** Kode baru yang berjalan sebelum databasenya siap akan menampilkan error "Could not find the function/table".
2. Di Vercel, pilih **Add New > Project** dan impor repositori ini.
3. Isi **Environment Variables**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY`.
4. Klik **Deploy**. Setelah selesai, buka tautannya dari HP dan jalankan daftar uji (login dua peran, input, approval, rekap).
5. Bila bermasalah, buka deployment sebelumnya di Vercel lalu **Promote to Production** untuk kembali ke versi lama. Mengembalikan kode tidak membatalkan migration, tetapi migration bersifat menambah sehingga kode lama biasanya tetap berjalan.

Catatan operasional:

- Hobby plan Vercel ditujukan untuk pemakaian non-komersial. Untuk pemakaian usaha sehari-hari, pertimbangkan paket berbayar.
- Project Supabase gratis dijeda bila lama tidak aktif dan tidak menyediakan cadangan harian. Untuk data upah yang sebenarnya, siapkan paket berbayar atau cadangan berkala (ekspor data).
- Lokal dan produksi dapat memakai satu database. Hati-hati agar data uji tidak tercampur dengan data sungguhan.

## Keamanan

- **RLS aktif di semua tabel.** Penjahit hanya mengakses datanya sendiri. Pengunjung tanpa login tidak mendapat akses ke tabel, view, maupun fungsi.
- Fungsi `security definer` selalu memakai `set search_path = public` dan memeriksa peran (`is_owner()`) di awalnya.
- View memakai `security_invoker = true` agar RLS tabel dasarnya tetap berlaku.
- Bucket penyimpanan **privat**; berkas dibuka lewat tautan sementara yang dibuat di server. Foto stok dan tanda tangan tidak boleh publik.
- PIN tidak disimpan mentah. Kunci `service_role` hanya ada di server dan variabel lingkungan.
- Jangan pernah meng-commit `.env.local`. Bila kunci pernah terkirim ke repositori, anggap bocor dan buat kunci baru di Supabase.

## Menulis migration baru

Aturan wajib agar skema tetap aman dan mudah dipasang ulang:

1. Satu berkas baru per perubahan dengan nomor berurutan; **jangan mengubah migration lama** yang sudah terpasang.
2. Bungkus dengan `begin; ... commit;` dan hindari `cascade`.
3. Setiap tabel baru: aktifkan RLS dan tulis kebijakannya.
4. Setiap view baru: `security_invoker = true`. `create or replace view` hanya boleh menambah kolom di **akhir**; bila bentuk berubah, gunakan `drop view if exists` lalu `create view` dan buat ulang view yang bergantung padanya.
5. Setiap fungsi baru: `set search_path = public`, periksa `auth.uid()` dan peran di awal.
6. Setiap tabel, view, dan fungsi baru: `revoke all ... from public, anon;` lalu `grant ... to authenticated;`. Jangan pernah memberi akses ke `anon`.
7. Setelah menjalankan migration di Supabase: `notify pgrst, 'reload schema';`.

Pemeriksaan cepat fungsi yang terbuka untuk pengunjung tanpa login (hasil idealnya hanya `rls_auto_enable` dan fungsi trigger):

```sql
select p.proname
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and has_function_privilege('anon', p.oid, 'execute')
order by 1;
```

## Troubleshooting

| Gejala | Penyebab umum dan penanganan |
| --- | --- |
| `Could not find the function/table/column ... in the schema cache` | Migration terkait belum dijalankan, atau cache belum dimuat ulang. Jalankan migration, lalu `notify pgrst, 'reload schema';` dan tunggu sekitar 10 detik |
| `Invalid login credentials` | PIN bukan 6 digit, "Confirm email" belum dimatikan, atau akun belum punya baris di `public.users` |
| Halaman kosong atau berulang kembali ke `/login` | `.env.local` kosong atau server dev belum dijalankan ulang |
| `Bucket not found` | Migration bucket penyimpanan belum dijalankan |
| `permission denied for table/function ...` | Peran `authenticated` belum diberi `grant`, atau halaman membaca data tanpa sesi login |
| `ERROR: 42703: column ... does not exist` saat migration | Urutan objek di berkas salah (view atau fungsi dibuat sebelum kolomnya). Perbaiki berkas yang belum pernah terpasang; transaksi yang gagal dibatalkan otomatis |
| `already exists` saat migration | Berkas itu sudah pernah dijalankan. Jangan diulang |
| Push ditolak GitHub (secret scanning) | Ada kunci di berkas yang di-commit. Hapus kuncinya, jangan memakai tautan "unblock secret" |

## Dokumentasi proyek

| Berkas | Isi |
| --- | --- |
| [`AGENTS.md`](AGENTS.md) | Aturan bisnis, keamanan, konvensi kode, dan cara bekerja untuk pengembang maupun agen AI |
| [`design-fchub.md`](design-fchub.md) | Panduan desain: warna, tipografi, komponen, layout, maskot, dan watermark |
| `docs/` | Dokumen kebutuhan produk (PRD) bila tersedia |
| [`supabase/README.md`](supabase/README.md) | Urutan migration dan cara mengisi data demo |

## Rencana pengembangan

- Kasbon dan potongan upah, serta pencatatan reward dan bonus
- Penugasan penjahit ke proyek dan target per penjahit
- Halaman Pendapatan Saya dan simulasi upah untuk penjahit
- Mode offline (draf input saat sinyal putus)
- Impor data lama dan laporan akhir proyek
- Keamanan akun tambahan (penguncian PIN, ganti PIN wajib)
- Uji otomatis untuk rumus upah dan aturan akses database

## Hak cipta

Hak cipta dipegang oleh Firdaus Collection. Belum ada lisensi publik; jangan menyalin atau menyebarkan tanpa izin.
