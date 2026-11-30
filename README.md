# ANNIVERSARY TIMES — Azzam & Renra (1st Anniversary • 22 November)

Digital editorial e-magazine celebrating the **1st Anniversary of Azzam & Renra (22 November)**, complete with a **Photo-First Admin Studio** for managing photos, texts, themes, and editions.

## Menjalankan Secara Lokal (Termasuk Admin Panel)

Pastikan Python 3 terpasang, lalu jalankan di folder project:

```bash
python server.py
```

Setelah server aktif:
- **Majalah Publik:** `http://localhost:8080/`
- **Admin Studio (Ganti Foto & Teks):** `http://localhost:8080/admin`
  - Password default: `admin123` (bisa diubah di menu **Settings & Keamanan**)

## Fitur Utama
- **16 Slide Editorial Interaktif** — Sampul majalah, amplop pink 3D flip card, kalender 22 November dengan animasi lingkaran merah, artikel 2 kolom, spread *Azzam & Renra*, marquee banner, kolase stiker yang bisa digeser (*drag & drop*), strip film 35mm, buku catatan *10 Things I Love About Us*, photo roll, hingga footer Paris.
- **Photo-First Admin Studio (`/admin`)** — Drag & drop ganti foto di 21 slot, bulk upload, atur posisi crop (*Atas / Tengah / Bawah*), galeri upload, auto-save, dan live split-screen preview.
- **Kompatibel dengan GitHub Pages** — Otomatis membaca `data/config.json` saat di-host secara statis.
