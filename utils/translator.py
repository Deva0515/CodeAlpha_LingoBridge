"""
translator.py
==============
Translation helper module for the AI Language Translation Tool.

This module wraps the `deep-translator` library (which uses the free,
unofficial Google Translate web endpoint) and exposes a small, clean
API for the Flask application to consume:

    - get_supported_languages() -> dict[str, str]
    - detect_language(text: str) -> str
    - translate_text(text: str, source: str, target: str) -> str

Keeping all third-party translation logic isolated in this module means
the Flask routes stay thin, and swapping the translation backend (e.g.
to the official Google Cloud Translation API or Microsoft Translator)
only requires changes here.
"""

from __future__ import annotations

import logging
from typing import Dict

from deep_translator import GoogleTranslator
from deep_translator.exceptions import LanguageNotSupportedException, NotValidPayload
from langdetect import DetectorFactory, LangDetectException, detect

# langdetect's detector is non-deterministic by default (it samples n-grams);
# seeding it makes repeated detections of the same text stable and testable.
DetectorFactory.seed = 0

logger = logging.getLogger(__name__)


class TranslationError(Exception):
    """Raised when a translation request cannot be completed."""


def get_supported_languages() -> Dict[str, str]:
    """
    Return a mapping of {language_name: language_code} supported by the
    translation backend, e.g. {"english": "en", "french": "fr", ...}.

    An "auto" entry is prepended by the caller (Flask route) where needed
    for source-language auto-detection; this function only returns the
    languages actually supported by the underlying translator engine.
    """
    try:
        languages = GoogleTranslator().get_supported_languages(as_dict=True)
        return languages
    except Exception as exc:  # noqa: BLE001 - surface as a domain error
        logger.exception("Failed to fetch supported languages")
        raise TranslationError("Unable to retrieve supported languages.") from exc


def detect_language(text: str) -> str:
    """
    Detect the ISO 639-1 language code of the given text using `langdetect`
    (an offline, statistical n-gram detector). deep-translator itself does
    not expose the language it auto-detects, so a dedicated detector is
    used here instead. If detection fails for any reason (e.g. text too
    short/ambiguous), "auto" is returned so callers can gracefully fall
    back to auto-detection at translate time.
    """
    if not text or not text.strip():
        raise TranslationError("Cannot detect language of empty text.")

    try:
        return detect(text)
    except LangDetectException:
        logger.warning("Language detection failed; defaulting to 'auto'.")
        return "auto"


def translate_text(text: str, source: str = "auto", target: str = "en") -> str:
    """
    Translate `text` from `source` language to `target` language.

    Parameters
    ----------
    text: The text to translate. Must be non-empty after stripping.
    source: ISO language code, or "auto" to auto-detect the source language.
    target: ISO language code for the desired output language.

    Returns
    -------
    The translated text as a string.

    Raises
    ------
    TranslationError: If the input is invalid or the translation fails.
    """
    if not text or not text.strip():
        raise TranslationError("Input text cannot be empty.")

    if not target:
        raise TranslationError("Target language must be specified.")

    try:
        translator = GoogleTranslator(source=source or "auto", target=target)
        result = translator.translate(text)
        if result is None:
            raise TranslationError("Translation service returned no result.")
        return result
    except (LanguageNotSupportedException, NotValidPayload) as exc:
        logger.warning("Invalid translation request: %s", exc)
        raise TranslationError(str(exc)) from exc
    except Exception as exc:  # noqa: BLE001 - network / third-party failures
        logger.exception("Translation failed")
        raise TranslationError(
            "Translation service is currently unavailable. Please try again."
        ) from exc
