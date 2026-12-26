# Sensei Audio Tutor (Offline-First PWA)

PDF စာမျက်နှာများနှင့် ပုံများမှ ဂျပန်စာ အသံသင်ခန်းစာ (Structured Cards + Hiragana/Katakana TTS Audio) ဖန်တီးနိုင်ပြီး Offline ပြန်ဖွင့်နားထောင်နိုင်သော Progressive Web App ဖြစ်ပါသည်။

## GitHub Pages Deployment Checklist (Conflict-Free Multi-Repo)

GitHub repository နာမည်ကို **`sensei-audio-tutor`** (case-sensitive) ဖြင့် တည်ဆောက်ပြီး ဤဖိုင်အားလုံးကို push လုပ်ပါ။

- `manifest.json` — `id`, `start_url`, `scope`, `icons` အားလုံး `/sensei-audio-tutor/` subpath ဖြင့် ချိတ်ဆက်ထားပါသည်။
- `sw.js` — Cache name: `sensei-audio-tutor-cache-v1` (အခြား PWA repo များ၏ cache ကို မထိပါ)။
- `localStorage` prefix: `sensei_audio_tutor_`
- `IndexedDB` database: `sensei_audio_tutor_db`
- JSON Backup Export/Import သည် `backup.app === "sensei-audio-tutor"` ကို စစ်ဆေးပါသည်။

## Included Features

- **PDF Thumbnail Picker + Multi-Image Input**: PDF.js (Japanese CMap enabled) ဖြင့် စာမျက်နှာများကို ပုံအဖြစ်ပြောင်းပြီး လိုချင်သော စာမျက်နှာကို ရွေးပို့နိုင်ပါသည်။
- **Teaching Modes**: အသေးစိတ်ရှင်းပြ / အနှစ်ချုပ်မြန်မြန် / ဝေါဟာရ & စာမေးပွဲ
- **Structured Cards + Furigana Toggle + Editable TTS Script**
- **Font Size Slider & Light/Dark Mode**
- **Waveform Audio Player**: `0.6x–1.5x` speed, `-5s / +10s` skip, **MP3 & WAV Download**, Sticky Mini Player (Mobile)
- **Non-Lite Flash Auto-Fallback**:
  - TTS: `gemini-3.8-flash-tts` → `gemini-3.1-flash-tts-preview` → `gemini-2.5-flash-preview-tts`
  - Script: `gemini-4-hydrogen` → `gemini-3.8-flash` → `gemini-3.5-flash`
- **Offline Library (IndexedDB)** + JSON Backup Export/Import

## File Structure

- `index.html` — PWA shell & responsive layout
- `style.css` — Warm Japanese Paper theme + Dark Mode + mobile-first UI
- `manifest.json` — Web App Manifest
- `sw.js` — Repo-scoped Service Worker
- `icons/icon-192.png`, `icons/icon-512.png`, `icons/apple-touch-icon.png`
- `js/storage.js` — 3-layer offline storage (localStorage / IndexedDB / JSON backup)
- `js/pdf.js` — PDF thumbnail renderer & image compressor
- `js/gemini.js` — Gemini REST client, structured JSON prompt & fallback logic
- `js/audio.js` — PCM → WAV/MP3 encoders & Canvas waveform renderer
- `js/app.js` — UI controller & event bindings

> **Note**: Browser site data ရှင်းလင်းလိုက်ပါက Offline Library နှင့် Settings များ ပျက်နိုင်သဖြင့် Settings → **Export Backup (.json)** ဖြင့် မကြာခဏ backup သိမ်းထားပါ။
