# 🌐 LingoBridge — AI Language Translation Tool

> A professional, full-stack AI-powered language translation web application built with **Flask** and **deep-translator**. Built as part of the **CodeAlpha Artificial Intelligence Internship**.

![Python](https://img.shields.io/badge/Python-3.12%2B-blue?logo=python)
![Flask](https://img.shields.io/badge/Flask-3.0-black?logo=flask)
![License](https://img.shields.io/badge/License-MIT-green)
![Status](https://img.shields.io/badge/Status-Complete-success)

---

## 📖 Project Overview

LingoBridge is a Google-Translate-style web application that lets users translate text between 100+ languages in real time. It combines a Flask backend (translation + text-to-speech services) with a modern, responsive, glassmorphism-styled frontend built in vanilla HTML/CSS/JavaScript and Bootstrap 5.

The project demonstrates practical integration of a third-party AI/NLP translation engine into a production-style web application, including proper error handling, input validation, modular architecture, and a polished user experience.

---

## ✨ Features

### Core
- ✅ Text input with live character counter (5,000 char limit)
- ✅ Source language selection (or auto-detect)
- ✅ Target language selection (100+ languages)
- ✅ Real-time translation via `deep-translator` (Google Translate engine)
- ✅ Clean, readable translated output display

### Extended
- ✅ **Copy to clipboard** — one-click copy of translated text
- ✅ **Text-to-speech** — listen to the translation via gTTS-generated audio
- ✅ **Swap languages** — instantly reverse source ⇄ target and text
- ✅ **Clear text** — reset input/output in one click
- ✅ **Download as TXT** — export the translation to a text file
- ✅ **Translation history** — stored locally in the browser (`localStorage`), click any entry to reload it
- ✅ **Dark mode** — persisted theme toggle with system-preference detection
- ✅ **Auto-detect language** — statistical detection via `langdetect`
- ✅ **Keyboard shortcut** — `Ctrl + Enter` to translate instantly
- ✅ **Robust error handling** — empty input, network failures, oversized text, unsupported languages
- ✅ **Fully responsive** — mobile, tablet, and desktop layouts

---

## 🖼️ Screenshots

> Add screenshots of the running application to the `screenshots/` folder and reference them here.

| Light Mode | Dark Mode |
|---|---|
| `screenshots/light-mode.png` | `screenshots/dark-mode.png` |

| Translation in Action | Mobile View |
|---|---|
| `screenshots/translate-demo.png` | `screenshots/mobile-view.png` |

---

## 🛠️ Tech Stack

**Frontend**
- HTML5, CSS3 (custom glassmorphism design system)
- Bootstrap 5.3
- JavaScript (ES6+, vanilla — no frontend framework)
- Font Awesome 6

**Backend**
- Python 3.12+
- Flask 3.0
- Flask-CORS

**AI / Translation**
- `deep-translator` (Google Translate web backend, no API key required)
- `langdetect` (offline statistical language detection)
- `gTTS` (Google Text-to-Speech)

**Tooling**
- `python-dotenv` for environment configuration
- `gunicorn` for production WSGI serving

---

## 📁 Folder Structure

```
language_tran/
│
├── app.py                    # Flask application entry point & API routes
├── requirements.txt          # Python dependencies
├── README.md                 # Project documentation (this file)
├── .gitignore                # Git ignore rules
├── .env.example               # Environment variable template
│
├── static/
│   ├── css/
│   │   └── style.css         # Custom styles (glassmorphism, dark mode, animations)
│   ├── js/
│   │   └── script.js         # Frontend logic (fetch API, history, TTS, etc.)
│   ├── icons/                # App icons/favicons
│   └── audio/                # Generated TTS audio cache (gitignored)
│
├── templates/
│   └── index.html            # Single-page application markup
│
├── utils/
│   ├── __init__.py
│   ├── translator.py         # Translation & language-detection logic
│   └── tts.py                # Text-to-speech generation logic
│
├── docs/                      # Project deliverables (report, script, Q&A, etc.)
└── screenshots/               # UI screenshots for documentation
```

---

## ⚙️ Installation

### Prerequisites
- Python 3.12 or higher
- pip
- Internet connection (required for translation and TTS API calls)

### Steps

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/language_tran.git
cd language_tran

# 2. Create and activate a virtual environment
python -m venv venv

# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Configure environment variables
cp .env.example .env

# 5. Run the application
python app.py
```

The app will be available at **http://127.0.0.1:5000**.

---

## 📦 Requirements

See [`requirements.txt`](requirements.txt) for the pinned dependency list:

```
Flask
Flask-CORS
deep-translator
langdetect
gTTS
python-dotenv
gunicorn
```

---

## 🚀 Usage

1. Type or paste text into the input box (left panel).
2. Choose a source language, or leave it on **Detect Language**.
3. Choose a target language.
4. Click **Translate** (or press `Ctrl + Enter`).
5. Use the toolbar under the output box to **Copy**, **Speak**, or **Download** the result.
6. Click **Swap** to reverse the translation direction.
7. Review past translations in the **Translation History** panel — click any entry to reload it.
8. Toggle **dark mode** via the moon/sun icon in the navbar.

---

## 🔌 API Details

All endpoints return JSON and are prefixed with `/api`.

| Method | Endpoint | Description | Body |
|---|---|---|---|
| GET | `/api/languages` | List supported languages | — |
| POST | `/api/translate` | Translate text | `{ "text": str, "source": str, "target": str }` |
| POST | `/api/detect` | Detect language of text | `{ "text": str }` |
| POST | `/api/speak` | Generate TTS audio for text | `{ "text": str, "lang": str }` |

**Example — Translate**
```bash
curl -X POST http://127.0.0.1:5000/api/translate \
  -H "Content-Type: application/json" \
  -d '{"text": "Hello world", "source": "en", "target": "fr"}'
```

**Response**
```json
{
  "success": true,
  "translated_text": "Bonjour le monde",
  "source": "en",
  "target": "fr"
}
```

Translation is powered by `deep-translator`'s `GoogleTranslator`, which uses Google Translate's public web endpoint and requires **no API key**. The architecture (see `utils/translator.py`) isolates this dependency so it can be swapped for the official Google Cloud Translation API or Microsoft Translator with minimal changes.

---

## 🚧 Future Enhancements

- 🎙️ Voice input (speech-to-text) for hands-free translation
- 🖼️ OCR-based image translation
- 📊 Translation statistics dashboard
- 📄 Export translation history as PDF
- 🕘 "Recent languages" quick-select chips
- 🔍 Searchable language dropdown
- 📴 Offline translation caching
- 🎨 Multiple color themes beyond light/dark

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgements

- [deep-translator](https://github.com/nidhaloff/deep-translator) for the translation engine wrapper
- [gTTS](https://github.com/pndurang/gTTS) for text-to-speech synthesis
- [langdetect](https://github.com/Mimino666/langdetect) for language detection
- [Bootstrap](https://getbootstrap.com/) and [Font Awesome](https://fontawesome.com/) for UI components
- **CodeAlpha** for the internship opportunity that inspired this project

---

<p align="center">Built with ❤️ as part of the CodeAlpha Artificial Intelligence Internship</p>
