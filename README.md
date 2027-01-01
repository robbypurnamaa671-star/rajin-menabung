# Rajin Menabung

Aplikasi Android offline untuk membangun kebiasaan menabung: target tabungan, catatan setoran dan penarikan, tantangan menabung, kalender aktivitas, simulasi, statistik, pencapaian, dan pengingat lokal.

Tanpa login, tanpa backend, tanpa API eksternal, dan tanpa izin internet. Semua data ada di perangkat.

## Stack

- React 19 + TypeScript, Vite 8, Tailwind CSS 4
- react-router (HashRouter, agar rute berjalan dari server lokal Capacitor)
- lucide-react (ikon)
- Capacitor 8: `@capacitor/app` (tombol kembali Android, pause), `@capacitor/splash-screen`, `@capacitor/local-notifications` (pengingat), `@capacitor/filesystem` + `@capacitor/share` (ekspor cadangan), `SystemBars` bawaan core (status bar dan safe area)
- Grafik ditulis tangan dengan SVG. Tidak ada library grafik, state, form, atau UI tambahan, dan tidak memakai TanStack.

## Menjalankan dan membangun

```bash
npm install
npm run dev            # pratinjau browser di http://localhost:5173
npm test               # 30 unit test (Vitest) untuk perhitungan uang, tanggal, simulasi, statistik, tantangan, penyimpanan
npm run build          # type-check + bundle produksi di dist/
npm run android:sync   # build lalu salin ke proyek Android
npm run android:open   # buka di Android Studio
```

Di Android Studio: tunggu Gradle sync, lalu **Run** ke HP/emulator, atau **Build > Generate Signed App Bundle / APK** untuk Play Store. Butuh JDK 21 dan Android SDK 36 (bawaan Capacitor 8: minSdk 24, target/compile 36).

Uji end-to-end (butuh Chrome):

```bash
npm run build && npx vite preview --port 4173 &
node scripts/smoke-test.mjs http://localhost:4173/ ./screenshots
```

50 pemeriksaan di layar ukuran HP: onboarding, buat/ubah/jeda target, setoran, validasi nominal, penarikan dengan konfirmasi dan batas saldo, edit/hapus transaksi, tantangan (centang tidak berurutan, jeda, kosongkan, selesai), kalender, statistik, simulasi, pengingat, ekspor/impor JSON, tema gelap, pemulihan data rusak, persistensi setelah reload, dan lebar 320/412/768 px.

## Struktur

```
src/
  App.tsx                 rute, bottom navigation, tombol kembali Android, tema, sinkron pengingat, cadangan harian
  components/
    TxSheet.tsx           lembar cepat tambah tabungan / catat penarikan / ubah transaksi
    ChallengeStart.tsx    pengaturan saat memulai tantangan
    GoalCard.tsx, TxRow.tsx, charts.tsx, Onboarding.tsx, ui.tsx
  lib/
    types.ts              model data
    money.ts              format Rupiah, parsing, validasi nominal (bilangan bulat)
    date.ts               tanggal kalender lokal, bulan, minggu (Senin)
    finance.ts            SEMUA perhitungan uang: saldo, validasi ledger, estimasi target, simulasi, statistik
    challenges.ts         10 tantangan bawaan dan progresnya
    achievements.ts       13 pencapaian
    storage.ts            localStorage, validasi dan perbaikan data, ekspor/impor
    snapshots.ts          titik pemulihan di IndexedDB
    store.ts              store global, autosave, aksi yang memvalidasi aturan uang
    reminders.ts          notifikasi lokal
    share.ts              ekspor file (Android share sheet / unduhan browser)
  pages/                  satu file per layar
scripts/smoke-test.mjs    uji end-to-end
resources/                sumber ikon dan splash (@capacitor/assets)
```

## Navigasi

Bottom navigation: **Beranda, Target, Tantangan, Kalender, Statistik**. Pengaturan ada di ikon roda gigi di Beranda (bottom bar dibatasi 5 tab agar tidak padat). Simulasi ada di Beranda dan halaman Target; Pencapaian ada di Beranda dan Statistik.

## Data dan akurasi uang

- Semua nominal disimpan sebagai **bilangan bulat Rupiah**. Tidak ada floating-point untuk uang; persen dibulatkan ke bawah (99,9% tidak tampil 100%), estimasi per hari/minggu/bulan dibulatkan ke atas.
- **Saldo tidak pernah disimpan.** Saldo target, total, progres, kalender, dan statistik selalu dihitung dari transaksi, jadi mengedit atau menghapus transaksi tidak bisa membuat angka berbeda.
- Setiap simpan/edit/hapus transaksi divalidasi dengan memutar ulang riwayat target berdasarkan tanggal: saldo tidak boleh minus di titik mana pun. Akibatnya penarikan tidak bisa melebihi saldo, dan setoran yang sudah dipakai untuk penarikan tidak bisa dihapus/dikecilkan.
- Nominal harus lebih dari Rp0 (maks Rp999 miliar), tanggal tidak boleh di masa depan.
- Setiap target, transaksi, tantangan, dan pengingat punya ID unik. Lembar transaksi membuat ID saat dibuka, jadi ketuk dua kali tidak membuat duplikat; impor membuang ID ganda.
- Data rusak: setiap data yang dibaca melewati `sanitize()`. Jika kunci utama rusak, salinan cermin terakhir dipulihkan otomatis.

Penyimpanan:

| Tempat | Isi |
|---|---|
| localStorage `rajin-menabung:data` | semua data (preferensi, target, transaksi, tantangan, pengingat, riwayat pencapaian) |
| localStorage `rajin-menabung:data:backup` | salinan cermin simpanan terakhir yang baik |
| IndexedDB `rajin-menabung` / `snapshots` | titik pemulihan: otomatis 1x sehari (7 terakhir) + manual (10 terakhir) |

Pengaturan > Data & cadangan: ekspor JSON, impor JSON (data saat ini disimpan dulu sebagai titik pemulihan), cadangan lokal, hapus seluruh data.

## Tantangan

10 tantangan bawaan: 30 Hari (nominal naik Rp1.000/hari, total Rp465.000), 52 Minggu (dasar bisa diatur, Rp10.000 = Rp13.780.000), Rp10.000/Rp20.000/Rp50.000 per hari (30/60/100/365 hari), Rp1 Juta, Rp5 Juta, Rp10 Juta, Nominal Acak, dan Sesuai Kemampuan. Tantangan tipe kotak bisa dicentang **dalam urutan apa pun**; melewatkan hari tidak menghapus progres. Setoran tantangan masuk ke target tabungan yang dipilih (atau target baru yang dibuat otomatis), jadi saldo tetap satu sumber.

## Android

- appId `id.rajinmenabung.app`, label "Rajin Menabung"
- Izin INTERNET dihapus (`tools:node="remove"`). Hanya `POST_NOTIFICATIONS` untuk pengingat (diminta saat pengguna mengaktifkan), plus izin penyimpanan khusus Android 10 ke bawah untuk menyimpan file cadangan.
- `SCHEDULE_EXACT_ALARM` dihapus: pengingat tidak perlu tepat menit, jadi tidak memakai izin yang dibatasi Google Play.
- `allowBackup=false` dan aturan ekstraksi data mengecualikan semuanya, agar catatan keuangan tidak ikut ke cadangan cloud Google. Konsekuensinya: data hilang jika aplikasi dihapus tanpa ekspor. Ini dijelaskan di onboarding, Pengaturan, dan halaman Tentang.
- `windowSoftInputMode="adjustResize"` agar keyboard tidak menutupi input; input nominal juga menggulir ke tengah saat fokus.
- Ikon adaptif, ikon notifikasi monokrom (`ic_stat_notify`), dan splash terang/gelap dibuat dari PNG di `resources/` dengan `npx @capacitor/assets generate --android` (SVG lama disimpan di `resources/old/`). Gambar pembuka layar penuh ada di `public/splash.webp`, ditampilkan `index.html` dan ditutup oleh `src/splash.ts`.
- APK belum dibangun di lingkungan pengembangan ini (unduhan Android SDK diblokir di sana). Proyek `android/` sudah di-sync dan siap dibuka di Android Studio.
