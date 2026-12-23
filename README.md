# TAMENG — Deteksi Phishing

## Menjalankan (Windows PowerShell, Python 3.10+)
```powershell
cd TAMENG
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
copy server\.env.example server\.env      # isi GEMINI_API_KEY (opsional)
.\.venv\Scripts\python.exe server\main.py
```
Backend: http://127.0.0.1:5001/health. Lalu `chrome://extensions` > Developer mode > Load unpacked > folder `extension`. Klik ikon TAMENG untuk membuka panel samping.

Latih dulu model URL (sekali saja): `.\.venv\Scripts\python.exe server\train.py`.

## Analisis email Gmail
Salin `model.joblib` hasil training email ke `server/model_email.joblib` dan `prep.py` ke `server/prep.py`, lalu jalankan ulang backend. Tanpa itu email hanya dinilai Gemini.
Dataset email: https://www.kaggle.com/datasets/naserabdullahalam/phishing-email-dataset (bahasa Inggris). Teks email dikirim ke Gemini bila opsinya aktif.

## Cara kerja
1. **Naive Bayes**: URL (tanpa `http://`, `www.`, fragment) dipecah menjadi potongan 3-5 karakter, diberi bobot TF-IDF, lalu dinilai Multinomial NB.
2. **Gemini**: menilai judul dan teks halaman bila skor >= 0,5, ada kolom password, atau tombol "Periksa ulang" ditekan.
3. **Keputusan**: bahaya / curiga / aman. Halaman bahaya ditutup lapisan penahan di halaman itu sendiri.

## Hasil uji (data uji 20%)
| Ambang | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|
| 0,50 | 90,68% | 93,14% | 87,84% | 90,41% |
| 0,70 (blokir) | 90,42% | 96,11% | 84,25% | 89,79% |

Hostname yang belum pernah dilihat (0,50): accuracy 90,03%, recall 84,98%. Ambang blokir dipilih dari cross-validation data latih.

## Keterbatasan (tulis di laporan)
- **Akurasi dunia nyata jauh lebih buruk daripada angka di atas.** Contoh: `google.com` 0,92 dan `mail.google.com` 0,998 (salah). Model menghafal pola teks dari dataset.
- Karena itu ada `server/situs_tepercaya.txt` (cocok persis, wajib HTTPS). Situs sah di luar daftar masih bisa salah diblokir, terutama tanpa Gemini.
- Halaman sudah termuat sebelum ditahan; lapisan penahan bisa disingkirkan oleh script halaman yang sengaja melawannya.
- Query string tidak disimpan atau dikirim ke Gemini. Teks halaman dapat memuat data pribadi.
- Gemini asli belum diuji.

## Tes
`python -m pip install pytest` lalu `python -m pytest tests`
