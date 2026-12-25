# Buku Panduan (Manual) — Apotik FE v2

Dokumentasi teknis dan operasional lengkap untuk **Apotik FE v2** (rebuild modern dari `apotik_fe` menggunakan **Angular 22**, **Tailwind CSS v4**, dan **100% stack MIT** tanpa lisensi berbayar) yang terhubung penuh ke backend Go/Gin `apotik_be`.

---

## Daftar Isi
1. [Ringkasan Tech Stack](#1-ringkasan-tech-stack)
2. [Persiapan & Instalasi dari Awal](#2-persiapan--instalasi-dari-awal)
3. [Menjalankan di Local (Development)](#3-menjalankan-di-local-development)
4. [Build ke Production / Cloud & Auto-ZIP](#4-build-ke-production--cloud--auto-zip)
5. [Cara Menambah Environment Baru](#5-cara-menambah-environment-baru)
6. [Deploy ke Web Server (Nginx / Apache / IIS)](#6-deploy-ke-web-server-nginx--apache--iis)
7. [Kustomisasi Branding, Logo & Tema Warna](#7-kustomisasi-branding-logo--tema-warna)
8. [Struktur Folder & Daftar Modul](#8-struktur-folder--daftar-modul)
9. [Troubleshooting Umum](#9-troubleshooting-umum)

---

## 1. Ringkasan Tech Stack

Seluruh library yang digunakan berlisensi **100% MIT / Open Source** (bebas watermark, bebas license key, aman untuk penggunaan jangka panjang):

| Komponen | Teknologi | Keterangan |
|---|---|---|
| Framework | **Angular 22.3** | Standalone Components, Signals, Zoneless, Lazy-loaded routes |
| Runtime Build | **Node.js v24.24.0 LTS** | Minimum Angular CLI 22.3 adalah Node `>= 24.15.0` |
| Styling | **Tailwind CSS v4** + CSS Variables | Mendukung ganti tema warna dinamis secara runtime |
| Overlay / CDK | **@angular/cdk v22** | Dropdown menu, overlay, modal |
| Ikon | **@lucide/angular** | Ikon vektor tajam & ringan |
| Font | **@fontsource-variable/plus-jakarta-sans** | Self-hosted lokal (tampilan tetap rapi meski LAN apotek tanpa internet) |
| Hashing Login | **js-sha256** | Kompatibel 100% di jaringan **HTTP LAN** (tidak bergantung `crypto.subtle` HTTPS) |
| Backend API | **apotik_be** (Go / Gin / GORM / PostgreSQL) | Kontrak API 100% sama dengan `apotik_fe` versi lama |

---

## 2. Persiapan & Instalasi dari Awal

### A. Instalasi Node.js v24 (Menggunakan NVM for Windows)
Jika di komputer masih ada proyek lama (`apotik_fe` Angular 7 dengan **Node v10**), gunakan **NVM for Windows** agar Node v10 dan Node v24 bisa hidup berdampingan tanpa bentrok.

1. Download & install **NVM for Windows** dari GitHub (`coreybutler/nvm-windows`).
2. Install Node.js v24 LTS (minimal `24.15.0`, disarankan `24.24.0`):
   ```cmd
   nvm install 24.24.0
   ```
   > **Catatan:** Anda **tidak wajib** menjalankan `nvm use 24.24.0` secara global jika Node global tetap ingin dibiarkan di `v10.24.1` untuk proyek lama. Semua script `.bat` dan `.ps1` di proyek ini sudah otomatis mengarahkan `PATH` ke `C:\Users\User\AppData\Local\nvm\v24.24.0`.
   >
   > Jika Anda menginstall di komputer lain dengan nama user Windows berbeda, cukup sesuaikan baris `NODE_V24=...` di `start-dev.bat`, `start-dev.ps1`, dan `build-env.bat` (atau jalankan `nvm use 24.24.0`).

### B. Instalasi Dependencies Proyek
Buka PowerShell atau CMD di folder `apotik_fe_v2`:

**Via PowerShell:**
```powershell
cd e:\code\apotik_floren\apotik_fe_v2
$env:PATH = "C:\Users\User\AppData\Local\nvm\v24.24.0;$env:PATH"
node -v
npm install
```

**Via CMD:**
```cmd
cd /d e:\code\apotik_floren\apotik_fe_v2
set PATH=C:\Users\User\AppData\Local\nvm\v24.24.0;%PATH%
node -v
npm install
```

Pastikan output `node -v` menampilkan `v24.24.0` (atau `>= v24.15.0`).

---

## 3. Menjalankan di Local (Development)

### Prasyarat
Pastikan backend **`apotik_be`** sudah berjalan di `http://localhost:7700/` (sesuai setting di `src/environments/environment.ts`).

### Cara Menjalankan (Pilih Salah Satu)

1. **Paling Mudah (Double-Click):**
   Klik 2x file **`start-dev.bat`** di folder `apotik_fe_v2`.
2. **Lewat PowerShell:**
   ```powershell
   cd e:\code\apotik_floren\apotik_fe_v2
   .\start-dev.ps1
   ```
3. **Manual (jika Node v24 sudah aktif di PATH):**
   ```cmd
   npm start
   ```

Setelah proses compile selesai, buka browser ke:
- **URL:** `http://localhost:4200/`
- Setiap perubahan kode akan otomatis melakukan *live-reload* di browser.

---

## 4. Build ke Production / Cloud & Auto-ZIP

### Kenapa Tidak Pakai Flag `--prod`?
Pada Angular modern (v12–v22), flag `--prod` sudah dihapus dan digantikan oleh `--configuration production` (yang otomatis aktif sebagai default saat `ng build`).

Hasil build di folder `dist\apotik_fe_v2\browser` **sudah 100% minified, AOT-compiled, tanpa sourceMap, dan tree-shaken**. File `chunk-*.js` yang terpecah adalah fitur **Lazy Loading** (browser hanya mengunduh halaman yang sedang dibuka saja, sehingga jauh lebih cepat daripada 1 file besar di Angular 7). Total seluruh aplikasi + font offline + gambar setelah di-ZIP hanya sekitar **~700 KB**.

### Cara Build Menggunakan Script `.bat` (Otomatis Build + ZIP)

| File Script | Target Environment | File Env yang Dipakai |
|---|---|---|
| **`build-prod.bat`** | Production (LAN Server) | `src/environments/environment.prod.ts` |
| **`build-cloud.bat`** | Cloud Server | `src/environments/environment.cloud.ts` |
| **`build-env.bat`** | Interaktif / Bebas pilih env | Sesuai pilihan (`1/2/3`) atau argumen CLI |

**Contoh penggunaan:**
- **Double-click `build-prod.bat`** → langsung build production + menghasilkan file ZIP di folder `dist\`.
- **Double-click `build-cloud.bat`** → langsung build cloud + menghasilkan file ZIP di folder `dist\`.
- **Double-click `build-env.bat`** → muncul menu pilihan `1 = production`, `2 = cloud`, `3 = development`.
- **Lewat CMD dengan argumen:**
  ```cmd
  build-env.bat production
  build-env.bat cloud
  ```

### Lokasi Hasil Build
Setelah build sukses, hasilnya tersedia di dua bentuk:
1. **Folder siap copy:** `dist\apotik_fe_v2\browser\`
2. **Arsip ZIP siap upload:** `dist\apotik_fe_v2_<env>_<YYYYMMDD_HHmm>.zip`
   (Contoh: `dist\apotik_fe_v2_production_20261224_1026.zip`)

---

## 5. Cara Menambah Environment Baru

### Daftar Environment Bawaan

| Nama Environment | File | API Endpoint Default |
|---|---|---|
| `development` | `src/environments/environment.ts` | `http://localhost:7700/` |
| `production` | `src/environments/environment.prod.ts` | `http://192.168.100.200:8800/` |
| `cloud` | `src/environments/environment.cloud.ts` | `http://54.254.189.165:7700/` |

### Langkah Menambah Environment Baru (Contoh: `staging` atau `cabang2`)

#### Langkah 1 — Buat File Environment Baru
Buat file baru `src/environments/environment.staging.ts` (copy dari `environment.prod.ts`):
```ts
import { AppEnvironment } from './environment.model';

export const environment: AppEnvironment = {
  production: true,
  environmentName: 'staging',
  apiEndpoint: 'http://192.168.100.250:8800/', // pastikan diakhiri tanda '/'
};
```
> **Penting:** Nilai `apiEndpoint` **harus diakhiri garis miring (`/` )**, misalnya `http://192.168.100.250:8800/`.

#### Langkah 2 — Daftarkan di `angular.json`
Buka `angular.json`, cari bagian `projects.apotik_fe_v2.architect.build.configurations`, lalu copy blok `"cloud"` dan ubah menjadi `"staging"`:
```json
"staging": {
  "optimization": true,
  "sourceMap": false,
  "extractLicenses": true,
  "fileReplacements": [
    {
      "replace": "src/environments/environment.ts",
      "with": "src/environments/environment.staging.ts"
    }
  ],
  "budgets": [
    {
      "type": "initial",
      "maximumWarning": "1.2MB",
      "maximumError": "2.5MB"
    },
    {
      "type": "anyComponentStyle",
      "maximumWarning": "6kB",
      "maximumError": "12kB"
    }
  ],
  "outputHashing": "all"
}
```

#### Langkah 3 — (Opsional) Tambah Script di `package.json` & `build-env.bat`
Di `package.json`:
```json
"build:staging": "ng build --configuration staging"
```
Di `build-env.bat`, tambahkan opsi nomor `4` pada menu pilihan jika ingin memilih lewat menu interaktif.

#### Langkah 4 — Jalankan Build
Anda sudah bisa langsung build & ZIP environment baru lewat CMD:
```cmd
build-env.bat staging
```
Atau langsung lewat `ng build`:
```cmd
npx ng build --configuration staging
```

---

## 6. Deploy ke Server On-Premise (Tanpa Nginx / Nginx / Apache / IIS)

Ekstrak seluruh isi file ZIP (atau copy seluruh isi folder `dist\apotik_fe_v2\browser\*`) ke server Anda.

### Opsi Paling Praktis di On-Premise Windows (Tanpa Nginx — Pakai `start-server-fe.bat`)
Jika server on-premise tidak ingin repot menginstall Nginx/Apache/IIS, cukup gunakan server statis bawaan proyek (**zero dependency**, 100% offline, sudah mendukung **Gzip compression**, **Browser Caching**, dan **SPA Fallback**):

1. Ekstrak file ZIP hasil `build-prod.bat` ke satu folder di server on-premise (`server.js` dan `start-server-fe.bat` sudah **otomatis ikut terbungkus** di dalam ZIP — kompatibel dengan Node v10 s/d v24).
2. Double-click **`start-server-fe.bat`**.
3. Aplikasi langsung aktif di **`http://<IP-SERVER>:4200/`** (bisa diakses semua komputer kasir/admin di jaringan LAN).
4. Untuk mengubah port (misal ke port `80` atau `8080`), edit baris `set "PORT=4200"` di `start-server-fe.bat`.

> **Catatan:** Untuk pemakaian 24/7 jangka panjang di server produksi, Nginx Windows tetap disarankan karena sangat ringan (< 10 MB RAM), namun `start-server-fe.bat` sudah sangat stabil & cepat untuk kebutuhan apotek LAN (bisa juga didaftarkan sebagai Windows Service via **NSSM** agar auto-start saat PC nyala).

### Opsi Web Server Standar (Nginx / Apache / IIS)
> **Wajib Konfigurasi SPA Fallback!**
> Karena Angular menggunakan HTML5 History Routing (`/main/purchase-order`, `/main/stock`, dll.), web server **harus** mengarahkan semua request URL yang bukan file fisik ke `index.html`. Tanpa aturan ini, menekan `F5 / Refresh` di halaman dalam akan menghasilkan error `404 Not Found`.

### Contoh Konfigurasi Nginx
```nginx
server {
    listen 80;
    server_name _;

    root /var/www/apotik_fe_v2;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache file JS/CSS ber-hash lebih lama (aman karena Angular memakai outputHashing: all)
    location ~* \.(js|css|woff2|png|jpg|svg|ico)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
```

### Contoh Konfigurasi Apache (`.htaccess`)
Simpan file `.htaccess` di folder root yang sama dengan `index.html`:
```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>
```

### Contoh Konfigurasi IIS (`web.config`)
Simpan file `web.config` di folder root (pastikan module **URL Rewrite** IIS terpasang):
```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="Angular Routes" stopProcessing="true">
          <match url=".*" />
          <conditions logicalGrouping="MatchAll">
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
          </conditions>
          <action type="Rewrite" url="/index.html" />
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>
```

---

## 7. Kustomisasi Branding, Logo & Tema Warna

### Ubah Nama Apotek, Tagline & Default Config
Edit satu file terpusat: **`src/app/core/config/app-branding.config.ts`**

```ts
export const APP_BRANDING = {
  appName: 'APOTEK KURNIA SEHAT',
  shortName: 'Apotek System',
  tagline: 'Pharmacy ERP & POS Management',
  appVersion: 'V2.0.0',
  logoPath: 'assets/images/logo_bg_putih.png',
  logoTransparentPath: 'assets/images/logo_transparant.png',
  defaultAvatarPath: 'assets/images/logo-user.png',
  defaultTheme: 'pharmacy-green' as ThemePresetId,
} as const;
```

Perubahan di file ini otomatis berlaku di **Halaman Login**, **Sidebar**, **Topbar**, dan **Dashboard**.

### Mengganti Logo Apotek
Ganti file gambar di folder **`public/assets/images/`**:
- `logo_bg_putih.png` (logo utama di sidebar & login)
- `logo_transparant.png` (varian transparan)
- `logo-user.png` (avatar default user)

### Tema Warna (Theme Switcher)
Tersedia 4 preset tema warna (didefinisikan di `src/app/core/theme/theme.config.ts`):
- `pharmacy-green` (Default — Hijau Emerald → Teal)
- `coral-orange`
- `ocean-blue`
- `royal-indigo`

User juga bisa mengganti tema warna secara instan melalui ikon palet di kanan atas (**Topbar**), dan pilihannya tersimpan otomatis di browser (`localStorage`).

---

## 8. Struktur Folder & Daftar Modul

```text
apotik_fe_v2/
├── public/assets/images/       # Aset statis (logo apotek, avatar)
├── src/
│   ├── environments/           # Konfigurasi URL API per environment
│   └── app/
│       ├── core/               # Auth, Guard, Interceptor, Menu RBAC, Theme, Branding, Date/Download Util
│       ├── shared/ui/          # Komponen UI 100% MIT (Toast, Dialog, Confirm, Pagination, ActionMenu, ProductAutocomplete)
│       ├── layout/             # MainLayout, Sidebar dinamis, Topbar, ChangePasswordDialog
│       └── features/
│           ├── auth/           # Login
│           ├── dashboard/      # Dashboard operasional
│           ├── admin/          # User, Role, Access Matrix, Lookup, Apotik Param
│           ├── master/         # Product, Proses Master Product (CSV), Product Group, Brand, Customer, Pelanggan, Supplier, Salesman, Warehouse
│           ├── purchasing/     # Purchase Order (Standar/Prekursor/OOT), Receiving, Return Receiving, Payment Supplier, Matrix Harga Beli
│           ├── inventory/      # Stock, Stock Batch/ED, History Stock (Kartu Stok), Adjustment, Stock Mutation, Stock Opname (CSV & Manual)
│           ├── sales/          # Sales Order (Kredit), Direct Sales (POS Tunai), Direct Sales Payment (Kasir Split Payment), Retur Penjualan, Pelunasan Piutang (AR)
│           └── reports/        # Laporan Pembayaran Tunai, Laporan Penjualan, Laporan Pembayaran Supplier (.xlsx)
├── start-dev.bat / .ps1        # Menjalankan dev server local (Node v24)
├── build-prod.bat              # Build Production + Auto-ZIP
├── build-cloud.bat             # Build Cloud + Auto-ZIP
└── build-env.bat               # Build & Auto-ZIP per environment pilihan
```

---

## 9. Troubleshooting Umum

| Masalah | Penyebab & Solusi |
|---|---|
| **`Node.js version v10.x is not supported`** | Terminal masih memakai Node v10 global. Jalankan lewat `start-dev.bat` / `build-prod.bat`, atau tambahkan folder Node v24 ke `PATH` (`nvm use 24.24.0`). |
| **Menu tertentu (mis. Payment) tidak tampil di sidebar kiri** | Sidebar memuat menu **100% dinamis** dari backend (`GET /api/menu/list-user-menu`) berdasarkan Role user. Buka **Access Matrix (`/main/access-matrix`)**, pilih Role terkait, centang menunya, klik Simpan, lalu refresh halaman. |
| **Refresh halaman (F5) di server Production jadi `404 Not Found`** | Web server (Nginx/Apache/IIS) belum dipasang rule **SPA Fallback** ke `index.html`. Lihat [Bagian 6](#6-deploy-ke-web-server-nginx--apache--iis). |
| **Data di grid list tidak muncul / filter terasa nyangkut** | Klik tombol **Reset Filter** pada kartu filter untuk membersihkan filter tersimpan di `sessionStorage`, dan pastikan rentang tanggal mencakup transaksi yang dicari. |
| **Login gagal atau request error `ERR_CONNECTION_REFUSED`** | Pastikan `apotik_be` sudah berjalan dan URL `apiEndpoint` di file `src/environments/environment*.ts` sesuai dengan IP & port backend (jangan lupa trailing slash `/`). |
| **Error `Compress-Archive` saat membuat ZIP** | Pastikan menjalankan lewat `build-env.bat` terbaru yang sudah menyertakan `$ProgressPreference = 'SilentlyContinue'`. |
