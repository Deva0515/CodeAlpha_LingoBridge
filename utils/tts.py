"""
tts.py
======
Text-to-Speech helper module for the AI Language Translation Tool.

Uses gTTS (Google Text-to-Speech) to synthesize an MP3 audio file for a
given piece of translated text. Generated files are written to
`static/audio/` with a unique, content-derived filename so repeated
requests for the same text + language reuse the cached file instead of
regenerating audio on every request.
"""

from __future__ import annotations

import hashlib
import logging
import os
from pathlib import Path

from gtts import gTTS
from gtts.lang import tts_langs

logger = logging.getLogger(__name__)

# Directory where generated audio files are stored, relative to the
# Flask app's static folder.
AUDIO_DIR = Path(__file__).resolve().parent.parent / "static" / "audio"
AUDIO_DIR.mkdir(parents=True, exist_ok=True)


class SpeechGenerationError(Exception):
    """Raised when text-to-speech audio cannot be generated."""


def is_language_supported(lang_code: str) -> bool:
    """Check whether gTTS supports the given language code."""
    try:
        return lang_code in tts_langs()
    except Exception:  # noqa: BLE001
        # If the language list can't be fetched (e.g. offline), fail open
        # and let gTTS itself raise a clearer error downstream.
        return True


def _cache_filename(text: str, lang_code: str) -> str:
    """Build a deterministic, filesystem-safe filename for a text+lang pair."""
    digest = hashlib.sha256(f"{lang_code}:{text}".encode("utf-8")).hexdigest()[:16]
    return f"{lang_code}_{digest}.mp3"


def generate_speech(text: str, lang_code: str = "en") -> str:
    """
    Generate an MP3 file for `text` spoken in `lang_code`.

    Returns
    -------
    The filename (not full path) of the generated MP3, located inside
    `static/audio/`. Callers can build a public URL via
    `url_for('static', filename=f'audio/{filename}')`.

    Raises
    ------
    SpeechGenerationError: If synthesis fails or the language is unsupported.
    """
    if not text or not text.strip():
        raise SpeechGenerationError("Cannot synthesize speech for empty text.")

    if not is_language_supported(lang_code):
        raise SpeechGenerationError(f"Text-to-speech is not supported for '{lang_code}'.")

    filename = _cache_filename(text, lang_code)
    filepath = AUDIO_DIR / filename

    # Reuse cached audio if it already exists.
    if filepath.exists():
        return filename

    try:
        tts = gTTS(text=text, lang=lang_code)
        tts.save(str(filepath))
        return filename
    except Exception as exc:  # noqa: BLE001
        logger.exception("Speech generation failed")
        # Clean up a partially written file, if any.
        if filepath.exists():
            os.remove(filepath)
        raise SpeechGenerationError(
            "Unable to generate audio for the requested text/language."
        ) from exc
