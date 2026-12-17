# Product Requirements Document (PRD)

# Aplikasi Asisten Guru Berbasis Suara (*Voice-First Teacher Assistant*)


| Informasi Dokumen   | Keterangan                                                                                                              |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Nama Produk**     | Asisten Guru Berbasis Suara (*Personal Edition*)                                                                        |
| **Versi**           | `1.1`                                                                                                                   |
| **Tanggal**         | 18 Desember 2026                                                                                                        |
| **Target Pengguna** | Pribadi (1 Guru terlebih dahulu; struktur data siap dikembangkan untuk banyak guru di masa depan)                       |
| **Cara Kerja AI**   | Aplikasi menyediakan antrean tugas & akses data melalui MCP untuk diproses oleh Antigravity CLI (`agy`) di VPS          |
| **Cakupan Dokumen** | Visi & Misi, Aturan Bisnis, Daftar Fitur, dan Skema Database *(tanpa spesifikasi desain UI & tanpa detail kode teknis)* |


---

## 1. Visi & Misi Produk

### 1.1 Latar Belakang Masalah

Selama ini guru harus mengerjakan banyak administrasi berulang di luar jam mengajar: mengabsen manual, mengingat siapa santri yang aktif/beradab baik atau kurang tertib di kelas, mencatat materi apa saja yang sudah disampaikan agar tidak lupa saat membuat soal ulangan/ujian, hingga memeriksa lembar jawaban tulisan tangan dan memindahkan nilai ke blanko rapor.

### 1.2 Visi

**Menjadi asisten pribadi berbasis suara yang membebaskan guru dari beban administrasi harian, sehingga guru cukup fokus mengajar, membimbing ilmu, dan membina akhlak santri di kelas.**

### 1.3 Misi

1. **Menghilangkan Administrasi Klik-Klik (*Zero-Click Administration*):** Memungkinkan guru menyelesaikan pencatatan kelas cukup lewat rekaman suara saat mengajar atau perintah suara singkat (*voice chat*) tanpa harus mengisi banyak formulir.
2. **Merekam Kehadiran & Pembinaan Akhlak Secara Objektif:** Mengekstrak data absensi serta catatan akhlak baik maupun buruk santri langsung dari rekaman suasana belajar, lengkap dengan kutipan bukti dan detik rekaman agar penilaian adab adil dan terverifikasi.
3. **Menghubungkan Materi Mengajar Langsung ke Evaluasi Belajar:** Mengubah setiap penjelasan materi yang disampaikan guru di kelas menjadi arsip materi terstruktur yang siap dijadikan soal latihan, ulangan harian, maupun ujian beserta kisi-kisinya.
4. **Menyatukan Siklus Penilaian hingga Rapor secara Aman:** Mengintegrasikan pemeriksaan lembar jawaban ujian, aturan ketuntasan (KKM & perbaikan), dan rekap nilai semester ke dalam satu sumber data yang terjaga keasliannya serta selalu berada dalam kendali persetujuan guru.

---

## 2. Prinsip & Aturan Bisnis Wajib

Seluruh fitur dan logika aplikasi wajib mematuhi aturan pengajaran nyata berikut:

1. **Guru Tetap Pemegang Keputusan Akhir (*Human-in-the-Loop*):**
   - Semua hasil analisis AI dari rekaman suara maupun usulan perubahan nilai berstatus **draf/menunggu persetujuan** sebelum menjadi data resmi, dan setiap perubahan oleh AI wajib tercatat riwayatnya agar bisa dibatalkan (*undo*).
2. **Pengenalan Nama Panggilan Santri (*Aliases*):**
   - Saat mengajar, guru sering memanggil nama pendek/panggilan santri. Sistem wajib menyimpan daftar nama panggilan tiap santri agar AI akurat mencocokkan suara rekaman ke santri yang tepat.
3. **Pemisahan Kelas Belajar vs Tab Rapor Pondok:**
   - Ada santri yang ikut belajar di suatu kelas harian (misalnya santri program `MA LONCATAN` yang bergabung di kelas reguler/tahfidz), tetapi di blanko nilai pondok tercatat pada tab rapor tersendiri. Sistem wajib memisahkan **kelas tempat belajar** dan **tab tujuan rapor**.
4. **Pemisahan Santri yang Diampu vs Tidak Diampu:**
   - Dalam satu rombongan kelas atau blanko, bisa terdapat santri/santriwati yang bukan bagian penilaian guru, atau santri yang dikecualikan dari perbaikan nilai. Sistem wajib mendukung penandaan santri yang aktif diampu agar rekap absensi, nilai, dan remedial tidak tercampur.
5. **Komponen Nilai Fleksibel Antar Kelas:**
   - Tiap kelas dapat memiliki komponen nilai berbeda (contoh: Kelas 1 memiliki `UH 1`, `UH 2`, `Tugas`, `Ujian Semester`; sedangkan Kelas 2 hanya `UH 1`, `Tugas`, `Ujian Semester`).
   - Santri yang *Sakit/Izin* pada suatu ulangan dicatat kosong (bukan angka `0`) agar tidak merusak rata-rata nilai harian. Nilai latihan di atas 100 dinormalisasi ke `100`.
6. **Aturan Batas Lulus (KKM 60) & Perbaikan Nilai (Remedial):**
   - Standar KKM adalah `60`. Santri dengan nilai akhir di bawah `60` masuk daftar perbaikan.
   - Untuk tugas/ujian perbaikan, sistem wajib mendukung aturan **batas nilai maksimal tepat KKM (**`60` **pas, tidak lebih dari 60)** bagi yang mengumpulkan perbaikan, sementara yang belum mengumpulkan tidak diubah.
7. **Dukungan Bahasa Indonesia & Bahasa Arab:**
   - Seluruh pencatatan materi, istilah kaidah (Tajwid/Tahsin/Tahfidz), potongan ayat, bank soal, hingga alasan penilaian wajib mendukung teks campuran Bahasa Indonesia dan Bahasa Arab secara utuh dan benar.
8. **Keaslian Berkas Mentah (*Immutable Originals*):**
   - Rekaman suara asli, berkas pindaian (scan) lembar jawaban asli siswa, dokumen soal/kisi-kisi asli, serta file blanko asli **dilarang keras** ditimpa atau dihapus. Hasil olahan AI selalu disimpan sebagai berkas/salinan terpisah.

---

## 3. Daftar Fitur yang Dibutuhkan

> [!NOTE]  
> Daftar di bawah berfokus pada **kemampuan fungsional** yang harus dimiliki aplikasi (bebas dari bentuk desain tampilan/UI karena desain dapat menyesuaikan selama pembangunan).

### Modul A — Akun Pribadi & Master Data Akademik *(Fase 1)*

1. **Autentikasi Pemilik Tunggal:** Login privat untuk 1 akun guru pemilik aplikasi beserta pengaturan semester aktif dan batas KKM default (`60`).
2. **Manajemen Semester, Mata Pelajaran & Kelas:** Pengelolaan tahun ajaran/semester, mata pelajaran (agar bank soal bisa dipakai lintas kelas), serta daftar kelas beserta konfigurasi komponen nilai dan rumus bobot masing-masing kelas.
3. **Manajemen Data Santri & Nama Panggilan (*Aliases*):**
   - Pengelolaan daftar santri lengkap dengan nama resmi, daftar nama panggilan/alias, jenis kelamin, status diampu/tidak diampu, penempatan tab rapor, dan penanda pengecualian remedial.
   - Fitur **Impor Daftar Santri** (dari file tabel/spreadsheet) agar tidak perlu mengetik satu per satu di awal semester.

### Modul B — Rekaman Mengajar & Analisis AI Otomatis *(Fase 1)*

4. **Perekaman & Pengunggahan Suara Mengajar:**
   - Merekam suara guru langsung dari perangkat saat mengajar di kelas (tahan untuk durasi 30–60 menit dengan ukuran file suara yang hemat penyimpanan).
   - Mengunggah file rekaman suara dari luar aplikasi (misalnya rekaman aplikasi perekam HP atau voice note WhatsApp).
   - Opsi memilih kelas secara langsung atau membiarkan AI mendeteksi nama kelas dari ucapan awal guru di rekaman.
5. **Ekstraksi Kehadiran (*Absensi*) dari Rekaman Suara:**
   - AI mendengarkan rekaman mengajar sambil mencocokkan daftar nama & panggilan santri di kelas tersebut.
   - Menghasilkan status kehadiran (*Hadir, Sakit, Izin, Alpa, Terlambat, atau Belum Disebut*) beserta kutipan ucapan dan detik waktu (*timestamp*) dalam rekaman.
6. **Ekstraksi Penilaian Akhlak & Adab Santri dari Rekaman Suara:**
   - AI mendeteksi kejadian sikap santri selama pelajaran berlangsung, baik **akhlak positif** (aktif menjawab, sopan, hafalan baik, membantu teman) maupun **akhlak kurang baik/negatif** (ribut/mengobrol, tidak memperhatikan, tidur, kurang beradab).
   - Setiap catatan dilengkapi kategori sikap, usulan poin dampak, ringkasan kejadian, kutipan kalimat di kelas, dan detik waktu rekaman.
7. **Ekstraksi Deskripsi Materi Pelajaran:**
   - AI merangkum pelajaran apa saja yang disampaikan guru pada pertemuan tersebut: judul topik/bab, penjelasan ringkas materi, poin kaidah/istilah penting (termasuk istilah Arab), contoh lafadz/ayat yang dibahas, serta catatan PR/tugas bila guru menyebutkannya.

### Modul C — Persetujuan Hasil AI, Bukti Suara & Keamanan Data *(Fase 1)*

8. **Daftar Tinjauan & Persetujuan Cepat (*Review Inbox*):**
   - Menampilkan ringkasan hasil kerja AI yang menunggu dicek guru (absensi, catatan akhlak, deskripsi materi, draf soal, atau usulan perubahan nilai).
   - Guru dapat menyetujui seluruh hasil sesi sekaligus, mengedit poin tertentu jika ada nama/catatan yang kurang tepat, atau menolak item yang salah.
9. **Pemutar Bukti Rekaman (*Timestamp Audio Evidence*):**
   - Setiap catatan absensi dan catatan akhlak hasil AI dapat diputar langsung pada detik rekaman tempat kejadian tersebut terdengar, sehingga guru bisa memastikan kebenarannya dalam hitungan detik tanpa mendengarkan ulang rekaman 1 jam penuh.
10. **Log Audit & Pembatalan Perubahan (*Undo*):**
    - Mencatat seluruh penambahan/perubahan data yang dilakukan oleh AI maupun guru (kondisi data sebelum dan sesudah) sehingga perubahan AI kapan pun dapat dikembalikan (*undo*).

### Modul D — Generator Bank Soal & Rekap Nilai Akhlak *(Fase 2)*

11. **Pembuatan Soal Otomatis dari Deskripsi Materi:**
    - Guru memilih satu atau beberapa deskripsi materi pertemuan yang sudah diajarkan, lalu menentukan jenis evaluasi (*Latihan, Ulangan Harian, Ujian Semester, atau Tes Lisan*), tipe soal (*Esai, Pilihan Ganda, Isian Singkat, Lisan*), jumlah soal, dan tingkat kesulitan.
    - AI menyusun butir soal, kunci jawaban, serta **kisi-kisi/rubrik penilaian berbasis makna (skala 0–10 per soal)**.
12. **Pengelolaan Bank Soal & Ekspor Dokumen Siap Cetak:**
    - Menyimpan, menyunting, dan menyetujui draf soal di Bank Soal.
    - Mengekspor naskah soal (untuk santri) serta dokumen kunci jawaban & kisi-kisi (untuk guru) ke format dokumen siap cetak/pakai (PDF / Word) dengan dukungan teks Arab & Indonesia yang rapi.
13. **Rangkuman Akhlak Semester untuk Nilai Tugas/Adab:**
    - Mengakumulasi seluruh catatan akhlak santri yang sudah terverifikasi sepanjang semester menjadi rekomendasi angka **Nilai Tugas/Adab**, lengkap dengan ekspor dokumen alasan penilaian adab per santri.

### Modul E — Voice Chat Asisten Guru *(Fase 2)*

14. **Tanya Jawab Data Kelas Lewat Suara (*Voice Query*):**
    - Guru cukup berbicara (atau mengetik singkat) untuk menanyakan informasi kelas, seperti siapa saja yang nilainya di bawah KKM 60, siapa yang sering sakit/absen, rekap catatan akhlak santri tertentu, atau materi apa yang belum dibuatkan soal ulangan. Asisten menjawab langsung berdasarkan database.
15. **Perintah Perubahan Data & Tugas Lewat Suara (*Voice Command with Confirmation*):**
    - Guru dapat memberi perintah suara untuk mengoreksi absensi, menambah/menghapus catatan akhlak, menyesuaikan nilai santri (misalnya menetapkan nilai perbaikan pas 60), atau meminta pembuatan paket soal.
    - Untuk setiap perintah yang **mengubah atau menghapus data penting**, asisten wajib membuat usulan pratinjau (*sebelum → sesudah*) dan menunggu persetujuan guru sebelum perubahan benar-benar disimpan.

### Modul F — Koreksi Lembar Jawaban Ujian & Blanko Nilai *(Fase 3)*

16. **Manajemen Penilaian / Asesmen & Arsip Soal (*Snapshot*):**
    - Mengelola kegiatan Ulangan Harian, Tugas, Ujian Semester, dan Perbaikan (Remedial) per kelas.
    - Mengunci salinan (*snapshot*) soal dan kisi-kisi yang dipakai pada suatu ujian agar perubahan bank soal di masa depan tidak mengubah histori ujian yang sudah lewat.
17. **Unggah & Koreksi Otomatis Scan Lembar Jawaban PDF:**
    - Mengunggah kumpulan scan lembar jawaban tulisan tangan siswa.
    - AI memeriksa jawaban mengacu kisi-kisi berbasis makna/kaidah (0–10 per soal), menangani urutan jawaban acak maupun penandaan anomali (scan ganda, halaman terpotong, nomor tertukar), serta menghasilkan salinan PDF baru berisi coretan koreksi tinta merah dan halaman **Poin Alasan & Catatan Penilaian** berukuran ringan (`<= 540 KB`) tanpa mengubah scan asli.
18. **Kalkulasi Nilai Semester, Rekap Remedial & Sinkronisasi Blanko:**
    - Menghitung rata-rata nilai harian dan nilai akhir semester secara otomatis mengikuti rumus tiap kelas dan aturan batas nilai perbaikan (`kkm_cap = 60`).
    - Menghasilkan daftar ringkas santri di bawah KKM (`< 60`) yang siap dibagikan untuk pengumuman perbaikan.
    - Menyinkronkan nilai secara langsung (*in-place*) ke blanko Google Sheets gabungan tunggal sesuai pemetaan tab rapor tiap santri (termasuk santri lintas tab `MA LONCATAN`) serta mendukung ekspor file Excel (`.xlsx`).

### Modul G — Jembatan Integrasi AI (`MCP` & Antrean Pekerjaan) *(Fase 1–3)*

19. **Antrean Pekerjaan AI Berurutan (*Serial Job Queue*):**
    - Setiap tugas berat (analisis rekaman mengajar, voice chat, pembuatan soal, koreksi ujian) masuk ke tabel antrean dan dijalankan **satu per satu secara berurutan** oleh worker di VPS agar penggunaan memori stabil di VPS RAM 2 GB, dilengkapi status progres dan fitur coba ulang (*retry*) jika gagal.
20. **Layanan MCP Internal Aplikasi untuk** `agy` **CLI:**
    - Aplikasi menyediakan akses MCP khusus lokal (hanya dapat diakses oleh `agy` di server yang sama dengan token rahasia) yang mencakup kemampuan:
      - *Baca konteks:* ambil detail tugas antrean & lokasi file lokal, ambil daftar santri beserta nama panggilan (`aliases`), ambil riwayat materi ajar, ambil rekap nilai/absensi/akhlak, dan ambil paket soal/scan ujian.
      - *Tulis hasil:* simpan hasil analisis sesi mengajar secara utuh (transkrip + absensi + akhlak + materi), simpan draf soal baru, simpan hasil koreksi lembar jawaban PDF, kirim jawaban/usulan aksi *voice chat*, serta tandai tugas antrean selesai/gagal.

---

## 4. Skema Database yang Dibutuhkan (17 Tabel Domain + Autentikasi)

> [!IMPORTANT]  
> Skema ini dirancang **netral terhadap database relasional** (dapat diimplementasikan di PostgreSQL maupun SQLite). Seluruh tabel standar memiliki kolom waktu pembuatan (`created_at`) dan pembaruan (`updated_at`), ditambah tabel akun/sesi login bawaan dari sistem autentikasi yang Anda pilih.

### Peta Ringkas 17 Tabel per Fase


| No  | Nama Tabel             | Modul            | Fase   | Fungsi Utama                                                       |
| --- | ---------------------- | ---------------- | ------ | ------------------------------------------------------------------ |
| 1   | `academic_terms`       | Akademik         | Fase 1 | Data semester / tahun ajaran & KKM default                         |
| 2   | `subjects`             | Akademik         | Fase 1 | Master mata pelajaran (Tajwid, Tahsin, Tahfidz, dll.)              |
| 3   | `classes`              | Akademik         | Fase 1 | Master kelas, tab blanko default, & konfigurasi rumus nilai        |
| 4   | `students`             | Akademik         | Fase 1 | Profil santri, daftar nama panggilan (`aliases`), & status ampu    |
| 5   | `class_enrollments`    | Akademik         | Fase 1 | Anggota santri per kelas & pemetaan tab rapor lintas sheet         |
| 6   | `teaching_sessions`    | Rekaman Mengajar | Fase 1 | Data rekaman suara mengajar, transkrip, & status tinjauan          |
| 7   | `attendance_records`   | Absensi          | Fase 1 | Kehadiran santri per sesi + kutipan & detik bukti suara            |
| 8   | `behavior_logs`        | Akhlak / Adab    | Fase 1 | Catatan akhlak baik/buruk santri + kutipan & detik bukti suara     |
| 9   | `lesson_topics`        | Materi Pelajaran | Fase 1 | Deskripsi materi, kaidah, & contoh ayat yang diajarkan guru        |
| 10  | `ai_jobs`              | Antrean AI       | Fase 1 | Antrean tugas serial antara aplikasi dan `agy` CLI                 |
| 11  | `audit_logs`           | Keamanan & Undo  | Fase 1 | Riwayat perubahan data sebelum/sesudah oleh AI maupun guru         |
| 12  | `question_bank`        | Bank Soal        | Fase 2 | Butir soal dari materi + kunci jawaban + rubrik makna              |
| 13  | `voice_interactions`   | Voice Chat       | Fase 2 | Riwayat perintah suara guru, jawaban asisten, & usulan aksi        |
| 14  | `assessments`          | Ujian & Tugas    | Fase 3 | Kegiatan UH, Tugas, Ujian Semester, & Perbaikan (`kkm_cap`)        |
| 15  | `assessment_questions` | Ujian & Tugas    | Fase 3 | Salinan terkunci (*snapshot*) soal & rubrik untuk tiap ujian       |
| 16  | `student_submissions`  | Koreksi PDF      | Fase 3 | File scan asli, file PDF koreksi tinta merah, & rincian skor soal  |
| 17  | `term_grades`          | Rekap Rapor      | Fase 3 | Nilai komponen, nilai akhir semester, & status sinkronisasi blanko |


---

### Rincian Struktur Tiap Tabel

#### 1. `academic_terms` (Semester / Tahun Ajaran)

Memisahkan seluruh data kelas dan nilai antar semester agar histori semester lama tetap aman.

- `id` — Primary Key
- `name` — Teks nama semester (mis. *"Ganjil 2026/2027"*)
- `kkm_default` — Angka bulat batas lulus standar (default `60`)
- `is_active` — Boolean penanda semester yang sedang berjalan

#### 2. `subjects` (Mata Pelajaran)

Memungkinkan materi dan bank soal mata pelajaran yang sama dipakai lintas kelas paralel.

- `id` — Primary Key
- `name` — Teks nama mapel (mis. *"Tajwid"*, *"Tahsin"*, *"Tahfidz"*)
- `code` — Kode unik mapel

#### 3. `classes` (Kelas Mengajar)

Menyimpan daftar kelas yang diajar beserta aturan komponen nilainya masing-masing.

- `id` — Primary Key
- `term_id` — Foreign Key ke `academic_terms`
- `subject_id` — Foreign Key ke `subjects`
- `name` — Nama kelas (mis. *"Kelas 1 B"*, *"Kelas 2 B"*)
- `grade_level` — Tingkat kelas (`1`, `2`, `3`)
- `default_sheet_tab` — Nama tab default pada blanko nilai (mis. *"I.B"*, *"II. B"*)
- `grading_config_json` — Data JSON struktur komponen aktif (mis. apakah memakai `UH 2` atau tidak), bobot rata-rata harian vs ujian, dan KKM kelas

#### 4. `students` (Master Santri)

Menyimpan identitas santri dan nama panggilan agar dikenali AI dari rekaman suara.

- `id` — Primary Key
- `full_name` — Nama lengkap resmi santri sesuai blanko
- `aliases` — Daftar/array teks nama panggilan harian di kelas
- `gender` — Jenis kelamin (`M` / `F`)
- `is_managed` — Boolean apakah santri ini termasuk yang diampu/dinilai oleh guru
- `notes` — Catatan khusus santri (opsional)

#### 5. `class_enrollments` (Pendaftaran Santri di Kelas)

Menghubungkan santri ke kelas belajarnya sekaligus menangani santri lintas tab rapor (`MA LONCATAN`).

- `id` — Primary Key
- `class_id` — Foreign Key ke `classes`
- `student_id` — Foreign Key ke `students` *(unik bersama* `class_id`*)*
- `roll_number` — Nomor urut absen di kelas
- `report_sheet_tab` — Nama tab rapor tujuan di blanko bila berbeda dari tab kelas belajar (mis. *"1 MA LONCATAN"*)
- `report_sheet_row` — Nomor baris referensi di blanko (opsional)
- `exclude_from_remedial` — Boolean pengecualian khusus dari daftar tagihan perbaikan nilai

#### 6. `teaching_sessions` (Sesi Rekaman Mengajar)

Menyimpan berkas rekaman suara guru saat mengajar beserta transkrip dan status pemeriksaannya.

- `id` — Primary Key
- `class_id` — Foreign Key ke `classes` (boleh kosong sementara jika menunggu deteksi kelas otomatis)
- `session_date` — Tanggal pertemuan
- `meeting_no` — Nomor pertemuan ke-N
- `audio_path` — Lokasi penyimpanan file audio asli (*immutable*)
- `audio_mime` — Jenis format file audio
- `duration_sec` — Durasi rekaman dalam detik
- `transcript_text` — Teks transkrip keseluruhan hasil pembacaan AI
- `segments_json` — Data JSON potongan kalimat beserta detik mulai & selesai
- `ai_summary` — Ringkasan singkat hasil sesi untuk ditampilkan saat tinjauan
- `status` — Status proses (`uploaded`, `processing`, `needs_review`, `approved`, `failed`)
- `approved_at` — Waktu guru menyetujui hasil sesi

#### 7. `attendance_records` (Catatan Kehadiran / Absensi)

Menyimpan kehadiran tiap santri per sesi mengajar lengkap dengan bukti rekaman.

- `id` — Primary Key
- `session_id` — Foreign Key ke `teaching_sessions` *(unik bersama* `student_id`*)*
- `student_id` — Foreign Key ke `students`
- `status` — Status kehadiran (`present`, `sick`, `permission`, `absent`, `late`, `unmentioned`)
- `evidence_quote` — Kutipan ucapan saat pengabsenan di rekaman
- `evidence_ts_sec` — Detik waktu dalam rekaman suara sebagai bukti
- `confidence` — Tingkat keyakinan deteksi AI (`0.0`–`1.0`)
- `source` — Sumber pencatatan (`ai_audio`, `voice_cmd`, `manual`)
- `is_verified` — Boolean apakah sudah disetujui guru

#### 8. `behavior_logs` (Catatan Akhlak & Adab Santri)

Menyimpan kejadian akhlak baik maupun buruk santri, baik yang terekam saat mengajar maupun dari catatan suara spontan guru di luar sesi.

- `id` — Primary Key
- `session_id` — Foreign Key ke `teaching_sessions` (opsional/nullable bila dicatat di luar rekaman mengajar)
- `class_id` — Foreign Key ke `classes`
- `student_id` — Foreign Key ke `students`
- `sentiment` — Arah penilaian sikap (`positive`, `negative`, `neutral`)
- `category` — Kategori sikap (`adab`, `keaktifan`, `disiplin`, `hafalan`, `lainnya`)
- `score_delta` — Usulan bobot poin positif/negatif (mis. `+5` atau `-5`)
- `description` — Penjelasan perilaku santri yang terjadi
- `evidence_quote` — Kutipan perkataan/kejadian dalam rekaman
- `evidence_ts_sec` — Detik waktu dalam rekaman suara sebagai bukti
- `source` — Sumber pencatatan (`ai_audio`, `voice_cmd`, `manual`)
- `is_verified` — Boolean apakah sudah disetujui guru

#### 9. `lesson_topics` (Deskripsi Materi yang Diajarkan)

Menyimpan rincian pelajaran yang disampaikan guru pada tiap sesi untuk diolah menjadi soal ulangan/latihan/ujian.

- `id` — Primary Key
- `session_id` — Foreign Key ke `teaching_sessions` (opsional bila guru menambah materi manual)
- `class_id` — Foreign Key ke `classes`
- `subject_id` — Foreign Key ke `subjects`
- `title` — Judul bab atau topik pelajaran
- `description` — Narasi ringkasan materi yang dijelaskan guru
- `key_concepts_json` — Daftar kaidah, pengertian, dan istilah penting (Indonesia & Arab)
- `examples_json` — Daftar contoh potongan ayat atau lafadz yang dibahas di kelas
- `homework_note` — Catatan tugas/PR yang diberikan guru (opsional)
- `is_verified` — Boolean apakah sudah disetujui guru

#### 10. `ai_jobs` (Antrean Tugas AI)

Mengatur antrean pekerjaan yang harus dieksekusi satu per satu oleh `agy` CLI di VPS.

- `id` — Primary Key
- `job_type` — Jenis pekerjaan (`analyze_audio`, `voice_cmd`, `gen_quiz`, `grade_exam`)
- `ref_table` — Nama tabel sumber tugas (mis. `teaching_sessions`, `voice_interactions`, `assessments`)
- `ref_id` — ID baris pada tabel sumber tersebut
- `status` — Status antrean (`queued`, `running`, `completed`, `failed`, `cancelled`)
- `priority` — Angka prioritas antrean (agar *voice chat* singkat bisa didahulukan dibanding batch besar)
- `payload_json` — Parameter tambahan untuk tugas tersebut
- `result_summary` — Ringkasan hasil setelah selesai diproses
- `error_message` — Pesan kendala bila gagal
- `retry_count` & `max_retries` — Jumlah percobaan ulang otomatis
- `started_at` & `finished_at` — Waktu mulai dan selesai pemrosesan

#### 11. `audit_logs` (Riwayat Perubahan & Undo)

Jaring pengaman yang mencatat setiap perubahan data penting oleh AI maupun guru.

- `id` — Primary Key
- `actor` — Pelaku perubahan (`teacher`, `agy_mcp`, `system`)
- `job_id` — Foreign Key ke `ai_jobs` (bila dilakukan oleh AI)
- `action` — Jenis aksi (`create`, `update`, `delete`, `approve`, `revert`)
- `entity_table` & `entity_id` — Tabel dan ID data yang diubah
- `before_json` & `after_json` — Isi data sebelum dan sesudah perubahan
- `created_at` — Waktu perubahan

#### 12. `question_bank` (Bank Soal & Kisi-Kisi)

Menyimpan soal latihan, ulangan harian, dan ujian yang dihasilkan dari materi ajar.

- `id` — Primary Key
- `subject_id` — Foreign Key ke `subjects`
- `grade_level` — Tingkat kelas sasaran
- `source_topic_id` — Foreign Key ke `lesson_topics` asal materi soal
- `question_type` — Bentuk soal (`essay`, `mcq`, `short`, `oral`)
- `difficulty` — Tingkat kesulitan (`easy`, `medium`, `hard`)
- `question_text` — Pertanyaan soal (mendukung teks Indonesia & Arab)
- `options_json` — Pilihan jawaban (khusus soal pilihan ganda)
- `answer_key_text` — Kunci jawaban acuan
- `rubric_json` — Kisi-kisi penilaian berbasis makna dan pembagian poin (skala `0–10`)
- `status` — Status soal (`draft`, `approved`, `archived`)

#### 13. `voice_interactions` (Percakapan & Perintah Voice Chat)

Menyimpan riwayat tanya-jawab maupun perintah suara singkat guru beserta status konfirmasinya.

- `id` — Primary Key
- `class_id` — Foreign Key ke `classes` (opsional bila perintah bersifat umum)
- `audio_path` — Lokasi file rekaman perintah suara (opsional bila diketik teks)
- `transcript_text` — Teks hasil pembacaan perintah guru
- `intent` — Kategori maksud perintah (`query`, `update_grade`, `update_attendance`, `update_behavior`, `gen_quiz`, `note`)
- `assistant_reply` — Jawaban penjelasan dari asisten
- `proposed_actions_json` — Rincian perubahan data yang diusulkan asisten (nilai sebelum & sesudah) jika perintah mengubah data
- `status` — Status eksekusi (`pending`, `answered`, `awaiting_confirm`, `executed`, `rejected`, `failed`)
- `confirmed_at` — Waktu guru menyetujui aksi perubahan

#### 14. `assessments` (Kegiatan Ulangan, Tugas, Ujian & Remedial)

Mengelompokkan setiap pelaksanaan penilaian di suatu kelas.

- `id` — Primary Key
- `class_id` — Foreign Key ke `classes`
- `title` — Nama penilaian (mis. *"UH 1 Tajwid"*, *"Ujian Semester Ganjil"*, *"Perbaikan Nilai < 60"*)
- `type` — Jenis penilaian (`uh`, `task`, `final_exam`, `remedial`)
- `sequence_no` — Urutan ke-N (mis. `1` untuk UH 1, `2` untuk UH 2)
- `parent_assessment_id` — Foreign Key ke `assessments` induk (khusus remedial agar terhubung ke ujian asalnya)
- `kkm_cap` — Batas maksimal nilai akhir setelah perbaikan (mis. `60` untuk aturan nilai tepat 60 pas)
- `rubric_file_path` & `rubric_json` — Dokumen atau data kisi-kisi acuan pemeriksaan
- `assessment_date` — Tanggal pelaksanaan
- `status` — Status kegiatan (`draft`, `published`, `grading`, `completed`)

#### 15. `assessment_questions` (Snapshot Soal Ujian)

Menyimpan salinan soal & rubrik pada saat ujian berlangsung agar riwayat penilaian lama tidak rusak jika Bank Soal diubah di kemudian hari.

- `id` — Primary Key
- `assessment_id` — Foreign Key ke `assessments` *(unik bersama* `question_number`*)*
- `question_id` — Foreign Key ke `question_bank` (opsional bila soal dari dokumen luar)
- `question_number` — Nomor urut soal di lembar ujian
- `question_text_snapshot` — Salinan teks soal saat diujikan
- `rubric_snapshot_json` — Salinan kisi-kisi/poin saat diujikan
- `max_points` — Bobot poin maksimal soal (default `10`)

#### 16. `student_submissions` (Lembar Jawaban & Hasil Koreksi PDF)

Menyimpan pasangan berkas scan asli siswa dan berkas PDF hasil koreksi tinta merah beserta rincian skor per nomor.

- `id` — Primary Key
- `assessment_id` — Foreign Key ke `assessments`
- `student_id` — Foreign Key ke `students`
- `raw_file_path` — Lokasi berkas scan lembar jawaban asli (*immutable / tidak boleh diubah*)
- `graded_pdf_path` — Lokasi berkas PDF hasil koreksi tinta merah + halaman Poin Alasan
- `graded_pdf_kb` — Ukuran file PDF hasil koreksi dalam KB (batas `<= 540 KB`)
- `status` — Status pemeriksaan (`uploaded`, `grading`, `qa_failed`, `qa_passed`, `approved`)
- `raw_score` — Skor murni hasil pemeriksaan lembar jawaban
- `final_score` — Skor yang diberlakukan setelah aturan perbaikan/override
- `per_question_scores_json` — Rincian skor tiap nomor soal beserta teks alasan penilaiannya
- `anomaly_flags_json` — Penanda catatan khusus (mis. terdeteksi scan ganda, jawaban mentok bawah halaman 1, atau nomor soal tertukar)

#### 17. `term_grades` (Rekap Nilai Akhir Semester / Rapor)

Menyimpan rekap nilai gabungan per santri yang siap disinkronkan ke blanko nilai pondok.

- `id` — Primary Key
- `class_id` — Foreign Key ke `classes` *(unik bersama* `student_id`*)*
- `student_id` — Foreign Key ke `students`
- `uh1`, `uh2`, `uh3` — Nilai ulangan harian (nullable bila sakit/izin atau tidak dipakai kelas tersebut)
- `task_adab` — Nilai tugas / adab-akhlak
- `nh_average` — Rata-rata nilai harian
- `exam_score` — Nilai ujian semester
- `final_grade` — Nilai akhir semester
- `is_below_kkm` — Boolean penanda nilai akhir di bawah KKM (`< 60`)
- `is_manual_override` & `override_reason` — Penanda dan alasan jika nilai ditetapkan langsung oleh keputusan guru (mis. penyesuaian remedial tepat `60`)
- `synced_sheet_at` — Waktu terakhir nilai baris ini tersinkronisasi ke blanko Google Sheets

---

## 5. Urutan Prioritas Pembangunan & Batasan Sistem

### 5.1 Urutan Rilis Bertahap

1. **Fase 1 (Fondasi Harian — 11 Tabel):** Akun guru, Master Akademik & Santri (`aliases`), Rekam/Unggah Suara Mengajar, Antrean `ai_jobs` + MCP dasar untuk `agy`, Ekstraksi Absensi + Akhlak + Materi, Persetujuan Hasil + Pemutar Bukti Detik Suara, serta `audit_logs` (Undo).
2. **Fase 2 (Asisten Aktif — +2 Tabel):** Generator Bank Soal & Kisi-Kisi dari Materi + Ekspor Dokumen Soal, Rekap Akhlak Semester ke Nilai Tugas/Adab, serta fitur *Voice Chat* (tanya data & perintah suara dengan konfirmasi).
3. **Fase 3 (Ujian & Blanko — +4 Tabel):** Manajemen Ujian & Remedial (`kkm_cap`), Koreksi Scan PDF Tinta Merah + Poin Alasan (`<= 540 KB`), Kalkulasi Nilai Semester `term_grades`, dan Sinkronisasi ke Blanko Nilai Tunggal.

### 5.2 Batasan Non-Fungsional Utama

- **HTTPS Wajib:** Aplikasi harus berjalan di atas HTTPS agar browser HP mengizinkan akses mikrofon saat merekam mengajar maupun *voice chat*.
- **Hemat Memori untuk VPS RAM 2 GB:** Pemrosesan tugas AI (`agy`) wajib berjalan **berurutan satu per satu** (tidak paralel) dengan dukungan *swap* di server.
- **Keamanan Akses MCP & Data:** Jalur komunikasi MCP hanya boleh terbuka secara lokal di dalam VPS (tidak terbuka ke internet publik), seluruh halaman aplikasi wajib dilindungi login pemilik, dan isi rekaman suara/tulisan siswa selalu diperlakukan sebagai *data* (bukan perintah sistem).

