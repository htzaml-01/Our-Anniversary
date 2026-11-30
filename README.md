# ANNIVERSARY TIMES — Azzam & Renra (1st Anniversary • 22 November)

Digital editorial e-magazine celebrating the **1st Anniversary of Azzam & Renra (22 November)**, complete with a **Photo-First Admin Studio** (`/admin`), **Supabase** database & photo storage integration, and **Vercel** serverless deployment.

## Setup Supabase + Deploy ke Vercel

### 1. Setup Supabase (Database + Storage Foto)
1. Buat project gratis di [supabase.com](https://supabase.com).
2. Buka menu **SQL Editor** -> **New query**, lalu copy-paste seluruh isi file `supabase/schema.sql` dan klik **Run**.
   - Ini otomatis membuat tabel `magazine_editions` (untuk teks, tema & multi-edisi) dan bucket publik `anniversary-media` (untuk semua foto yang di-upload).
3. Buka **Project Settings** -> **API** dan salin:
   - **Project URL** (`SUPABASE_URL`)
   - **service_role secret key** (`SUPABASE_SERVICE_ROLE_KEY`)

### 2. Deploy ke Vercel
1. Buka [vercel.com/new](https://vercel.com/new) -> import repository **Our-Anniversary**.
2. Buka bagian **Environment Variables**, lalu tambahkan:
   - `SUPABASE_URL` = Project URL dari Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` = `service_role` key dari Supabase
   - *(Opsional)* `SUPABASE_BUCKET` = `anniversary-media`
3. Klik **Deploy**.
4. Setelah selesai:
   - **Majalah Publik:** `https://<domain-kamu>.vercel.app/`
   - **Admin Studio (tanpa password):** `https://<domain-kamu>.vercel.app/admin` — indikator hijau **`● Supabase Connected`** akan muncul di pojok kiri atas, dan setiap foto yang kamu drag & drop langsung tersimpan ke Supabase Storage & tampil di semua HP/device!

## Menjalankan Secara Lokal

```bash
python server.py
```

- **Majalah Publik:** `http://localhost:8080/`
- **Admin Studio:** `http://localhost:8080/admin`

## Fitur Utama
- **16 Slide Editorial Interaktif** — Sampul majalah, amplop pink 3D flip card, kalender 22 November dengan animasi lingkaran merah, artikel 2 kolom, spread *Azzam & Renra*, marquee banner, kolase stiker yang bisa digeser (*drag & drop*), strip film 35mm, buku catatan *10 Things I Love About Us*, photo roll, hingga footer Paris.
- **Photo-First Admin Studio (`/admin`)** — Drag & drop ganti foto di 21 slot, kompresi gambar otomatis sebelum upload, bulk upload, atur posisi crop (*Atas / Tengah / Bawah*), galeri upload, auto-save, dan live split-screen preview.
- **Multi-Backend Otomatis** — Otomatis memakai **Supabase** (Postgres + Storage) di Vercel, atau **Vercel Blob**, atau **Local Server (`server.py`)**, dengan fallback **IndexedDB** jika belum mengonfigurasi cloud storage.
