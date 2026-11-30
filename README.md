# ANNIVERSARY TIMES — Azzam & Renra (1st Anniversary • 22 November)

Digital editorial e-magazine celebrating the **1st Anniversary of Azzam & Renra (22 November)**, complete with a **Photo-First Admin Studio** (`/admin`) ready for **Vercel** deployment and local editing.

## Deploy ke Vercel (Gratis & Langsung Online)

1. Buka [vercel.com/new](https://vercel.com/new) dan import repository **Our-Anniversary**.
2. Klik **Deploy** (tidak perlu build command khusus — `vercel.json` dan Serverless API di `/api/*` sudah siap otomatis).
3. **Supaya ganti foto & teks di `/admin` tersimpan permanen ke semua HP/device:**
   - Di halaman project Vercel, buka tab **Storage** -> **Create Database** -> pilih **Blob** (gratis) -> **Connect to Project**.
   - Klik **Redeploy** sekali di tab **Deployments**.
   - Selesai! Buka `https://<domain-kamu>.vercel.app/admin`, upload/drag-and-drop foto, dan semua orang langsung melihat hasilnya secara real-time.

## Menjalankan Secara Lokal

```bash
python server.py
```

Setelah server aktif:
- **Majalah Publik:** `http://localhost:8080/`
- **Admin Studio (Ganti Foto & Teks):** `http://localhost:8080/admin` (langsung masuk tanpa password)

## Fitur Utama
- **16 Slide Editorial Interaktif** — Sampul majalah, amplop pink 3D flip card, kalender 22 November dengan animasi lingkaran merah, artikel 2 kolom, spread *Azzam & Renra*, marquee banner, kolase stiker yang bisa digeser (*drag & drop*), strip film 35mm, buku catatan *10 Things I Love About Us*, photo roll, hingga footer Paris.
- **Photo-First Admin Studio (`/admin`)** — Drag & drop ganti foto di 21 slot, kompresi gambar otomatis sebelum upload, bulk upload, atur posisi crop (*Atas / Tengah / Bawah*), galeri upload, auto-save, dan live split-screen preview.
- **Siap untuk Vercel Serverless + Vercel Blob** — Lengkap dengan `vercel.json`, `package.json`, dan endpoint `/api/*` + fallback IndexedDB otomatis jika Blob belum dihubungkan.
