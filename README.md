# dar

Situs pribadi Dian: https://dar9617.github.io

HTML, CSS, dan JavaScript biasa, tanpa proses build. Alat 3D-nya dibuat dari kode dengan three.js (WebGPU, otomatis turun ke WebGL2), dan pemandangan di akhir digambar shader WGSL yang mengikuti jam WIB.

| File | Isi |
|---|---|
| `index.html` | Teks halaman, Indonesia dan Inggris |
| `device.js` | Model alat ukur |
| `stage.js` | Kamera, cahaya, dan gerak per bab |
| `house.js`, `scene.wgsl` | Pemandangan rumah |
| `sky.js` | Warna langit, fase bulan, sapaan |
| `vendor/three.js` | Bagian three.js yang dipakai, lihat `tools/three-entry.js` |

Jalankan lokal: `python3 -m http.server`. Tes: `node --test`.
