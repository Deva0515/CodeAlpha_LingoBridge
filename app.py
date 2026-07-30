"""
app.py
======
AI Language Translation Tool - Flask application entry point.

This module wires together the web UI (templates/index.html), static
assets, and the translation / text-to-speech backend logic housed in
`utils/translator.py` and `utils/tts.py`.

Routes
------
GET  /                      Render the main single-page application.
GET  /api/languages         Return supported languages as JSON.
POST /api/translate         Translate text; body: {text, source, target}.
POST /api/detect            Detect the language of a piece of text.
POST /api/speak             Generate TTS audio; returns an audio URL.

Run locally:
    python app.py

Environment variables (see .env.example):
    FLASK_ENV, FLASK_DEBUG, PORT
"""

from __future__ import annotations

import logging
import os

from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request, url_for
from flask_cors import CORS

from utils.translator import TranslationError, detect_language, get_supported_languages, translate_text
from utils.tts import SpeechGenerationError, generate_speech

# ----------------------------------------------------------------------------
# Application setup
# ----------------------------------------------------------------------------

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

app = Flask(__name__)
app.config["JSON_SORT_KEYS"] = False
app.config["MAX_CONTENT_LENGTH"] = 1 * 1024 * 1024  # 1 MB request body cap

CORS(app)  # Allow cross-origin calls if the frontend is ever served separately

MAX_TEXT_LENGTH = 5000  # Guard against excessively large translation requests


# ----------------------------------------------------------------------------
# View routes
# ----------------------------------------------------------------------------


@app.route("/")
def index():
    """Render the single-page translator UI."""
    return render_template("index.html")


# ----------------------------------------------------------------------------
# API routes
# ----------------------------------------------------------------------------


@app.route("/api/languages", methods=["GET"])
def api_languages():
    """
    Return the list of supported languages as JSON:
        { "languages": { "english": "en", "french": "fr", ... } }
    """
    try:
        languages = get_supported_languages()
        return jsonify({"success": True, "languages": languages}), 200
    except TranslationError as exc:
        logger.error("Failed to load languages: %s", exc)
        return jsonify({"success": False, "error": str(exc)}), 502


@app.route("/api/translate", methods=["POST"])
def api_translate():
    """
    Translate text.

    Expected JSON body:
        {
            "text": "Hello world",
            "source": "en",   // or "auto"
            "target": "fr"
        }

    Response:
        { "success": true, "translated_text": "...", "source": "en", "target": "fr" }
    """
    payload = request.get_json(silent=True) or {}

    text = (payload.get("text") or "").strip()
    source = (payload.get("source") or "auto").strip()
    target = (payload.get("target") or "").strip()

    # --- Input validation -------------------------------------------------
    if not text:
        return jsonify({"success": False, "error": "Please enter text to translate."}), 400

    if len(text) > MAX_TEXT_LENGTH:
        return (
            jsonify(
                {
                    "success": False,
                    "error": f"Text exceeds the maximum length of {MAX_TEXT_LENGTH} characters.",
                }
            ),
            400,
        )

    if not target:
        return jsonify({"success": False, "error": "Please select a target language."}), 400

    if source == target:
        # Nothing to do - short-circuit and echo the input back.
        return (
            jsonify(
                {
                    "success": True,
                    "translated_text": text,
                    "source": source,
                    "target": target,
                }
            ),
            200,
        )

    # --- Translation --------------------------------------------------------
    try:
        translated = translate_text(text=text, source=source, target=target)

        # When the client requested auto-detection, resolve the actual
        # detected language code so the UI/history can display and reuse
        # it instead of the literal string "auto".
        resolved_source = source
        if source == "auto":
            try:
                resolved_source = detect_language(text)
            except TranslationError:
                resolved_source = "auto"

        return (
            jsonify(
                {
                    "success": True,
                    "translated_text": translated,
                    "source": resolved_source,
                    "target": target,
                }
            ),
            200,
        )
    except TranslationError as exc:
        logger.warning("Translation error: %s", exc)
        return jsonify({"success": False, "error": str(exc)}), 502


@app.route("/api/detect", methods=["POST"])
def api_detect():
    """
    Detect the language of a piece of text.

    Expected JSON body: { "text": "Bonjour tout le monde" }
    Response: { "success": true, "detected_language": "fr" }
    """
    payload = request.get_json(silent=True) or {}
    text = (payload.get("text") or "").strip()

    if not text:
        return jsonify({"success": False, "error": "Please enter text to detect."}), 400

    try:
        detected = detect_language(text)
        return jsonify({"success": True, "detected_language": detected}), 200
    except TranslationError as exc:
        logger.warning("Detection error: %s", exc)
        return jsonify({"success": False, "error": str(exc)}), 502


@app.route("/api/speak", methods=["POST"])
def api_speak():
    """
    Generate speech audio for the given text.

    Expected JSON body: { "text": "Bonjour", "lang": "fr" }
    Response: { "success": true, "audio_url": "/static/audio/fr_xxx.mp3" }
    """
    payload = request.get_json(silent=True) or {}
    text = (payload.get("text") or "").strip()
    lang = (payload.get("lang") or "en").strip()

    if not text:
        return jsonify({"success": False, "error": "No text provided for speech synthesis."}), 400

    if len(text) > MAX_TEXT_LENGTH:
        return (
            jsonify(
                {
                    "success": False,
                    "error": f"Text exceeds the maximum length of {MAX_TEXT_LENGTH} characters.",
                }
            ),
            400,
        )

    try:
        filename = generate_speech(text=text, lang_code=lang)
        audio_url = url_for("static", filename=f"audio/{filename}")
        return jsonify({"success": True, "audio_url": audio_url}), 200
    except SpeechGenerationError as exc:
        logger.warning("TTS error: %s", exc)
        return jsonify({"success": False, "error": str(exc)}), 502


# ----------------------------------------------------------------------------
# Error handlers
# ----------------------------------------------------------------------------


@app.errorhandler(404)
def not_found(_error):
    return jsonify({"success": False, "error": "Resource not found."}), 404


@app.errorhandler(413)
def payload_too_large(_error):
    return jsonify({"success": False, "error": "Request payload is too large."}), 413


@app.errorhandler(500)
def server_error(_error):
    logger.exception("Unhandled server error")
    return jsonify({"success": False, "error": "Internal server error."}), 500


# ----------------------------------------------------------------------------
# Entry point
# ----------------------------------------------------------------------------

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug = os.getenv("FLASK_DEBUG", "true").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug)
