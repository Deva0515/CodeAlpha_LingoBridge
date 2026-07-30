/**
 * script.js
 * =========
 * Frontend logic for the LingoBridge AI Language Translation Tool.
 *
 * Responsibilities:
 *  - Populate language dropdowns from /api/languages
 *  - Handle translate / swap / copy / speak / download / clear actions
 *  - Maintain translation history in localStorage
 *  - Character counting, dark mode, keyboard shortcuts, and error handling
 */

(() => {
    "use strict";

    // ---------------------------------------------------------------------
    // Constants & DOM references
    // ---------------------------------------------------------------------
    const MAX_CHARS = 5000;
    const HISTORY_KEY = "lingobridge_history";
    const THEME_KEY = "lingobridge_theme";
    const MAX_HISTORY_ITEMS = 25;

    const sourceLangSelect = document.getElementById("sourceLang");
    const targetLangSelect = document.getElementById("targetLang");
    const swapBtn = document.getElementById("swapBtn");

    const inputText = document.getElementById("inputText");
    const outputText = document.getElementById("outputText");
    const inputCharCount = document.getElementById("inputCharCount");
    const outputCharCount = document.getElementById("outputCharCount");

    const translateBtn = document.getElementById("translateBtn");
    const translateBtnText = document.getElementById("translateBtnText");
    const loadingSpinner = document.getElementById("loadingSpinner");

    const clearBtn = document.getElementById("clearBtn");
    const copyBtn = document.getElementById("copyBtn");
    const speakBtn = document.getElementById("speakBtn");
    const downloadBtn = document.getElementById("downloadBtn");

    const alertBox = document.getElementById("alertBox");
    const toast = document.getElementById("toast");

    const historyList = document.getElementById("historyList");
    const clearHistoryBtn = document.getElementById("clearHistoryBtn");

    const themeToggleBtn = document.getElementById("themeToggleBtn");

    let languageMap = {}; // { "english": "en", ... }
    let currentAudio = null;

    // ---------------------------------------------------------------------
    // Utility helpers
    // ---------------------------------------------------------------------

    /** Show a transient toast message in the bottom-right corner. */
    function showToast(message, duration = 2500) {
        toast.textContent = message;
        toast.classList.add("show");
        window.clearTimeout(showToast._timer);
        showToast._timer = window.setTimeout(() => {
            toast.classList.remove("show");
        }, duration);
    }

    /** Display an inline alert above the translate button. */
    function showAlert(message, type = "danger") {
        alertBox.textContent = message;
        alertBox.className = `alert alert-${type} mt-3`;
        alertBox.classList.remove("d-none");
    }

    function hideAlert() {
        alertBox.classList.add("d-none");
    }

    function titleCase(str) {
        return str.replace(/\b\w/g, (c) => c.toUpperCase());
    }

    function setLoading(isLoading) {
        translateBtn.disabled = isLoading;
        loadingSpinner.classList.toggle("d-none", !isLoading);
        translateBtnText.textContent = isLoading ? "Translating..." : "Translate";
    }

    // ---------------------------------------------------------------------
    // Language dropdown population
    // ---------------------------------------------------------------------

    async function loadLanguages() {
        try {
            const response = await fetch("/api/languages");
            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || "Failed to load languages.");
            }

            languageMap = data.languages;

            // Populate target dropdown (no "auto" option there).
            const sortedEntries = Object.entries(languageMap).sort((a, b) =>
                a[0].localeCompare(b[0])
            );

            for (const [name, code] of sortedEntries) {
                const label = titleCase(name);

                const sourceOption = document.createElement("option");
                sourceOption.value = code;
                sourceOption.textContent = label;
                sourceLangSelect.appendChild(sourceOption);

                const targetOption = document.createElement("option");
                targetOption.value = code;
                targetOption.textContent = label;
                targetLangSelect.appendChild(targetOption);
            }

            // Sensible defaults.
            sourceLangSelect.value = "auto";
            targetLangSelect.value = languageMap["french"] ? "fr" : sortedEntries[0][1];
        } catch (err) {
            showAlert(
                "Could not load the language list. Please check your connection and refresh the page."
            );
            console.error(err);
        }
    }

    // ---------------------------------------------------------------------
    // Character counters
    // ---------------------------------------------------------------------

    function updateInputCharCount() {
        const len = inputText.value.length;
        inputCharCount.textContent = `${len} / ${MAX_CHARS}`;
        inputCharCount.style.color = len >= MAX_CHARS ? "#e5484d" : "";
    }

    function updateOutputCharCount() {
        const len = outputText.value.length;
        outputCharCount.textContent = `${len} character${len === 1 ? "" : "s"}`;
    }

    // ---------------------------------------------------------------------
    // Core translate action
    // ---------------------------------------------------------------------

    async function translate() {
        const text = inputText.value.trim();
        hideAlert();

        if (!text) {
            showAlert("Please enter some text to translate.", "warning");
            inputText.focus();
            return;
        }

        if (text.length > MAX_CHARS) {
            showAlert(`Text is too long. Maximum ${MAX_CHARS} characters allowed.`, "warning");
            return;
        }

        const source = sourceLangSelect.value;
        const target = targetLangSelect.value;

        if (!target) {
            showAlert("Please select a target language.", "warning");
            return;
        }

        setLoading(true);
        outputText.value = "";
        updateOutputCharCount();

        try {
            const response = await fetch("/api/translate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text, source, target }),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.error || "Translation failed. Please try again.");
            }

            outputText.value = data.translated_text;
            updateOutputCharCount();
            saveToHistory(text, data.translated_text, data.source, target);
        } catch (err) {
            if (err instanceof TypeError) {
                // Typically a network failure (fetch rejected before a response).
                showAlert("Network error. Please check your internet connection and try again.");
            } else {
                showAlert(err.message);
            }
            console.error(err);
        } finally {
            setLoading(false);
        }
    }

    // ---------------------------------------------------------------------
    // Swap / Clear
    // ---------------------------------------------------------------------

    function swapLanguages() {
        const currentSource = sourceLangSelect.value;
        const currentTarget = targetLangSelect.value;

        if (currentSource === "auto") {
            showToast("Cannot swap while source is set to auto-detect.");
            return;
        }

        sourceLangSelect.value = currentTarget;
        targetLangSelect.value = currentSource;

        const tempText = inputText.value;
        inputText.value = outputText.value;
        outputText.value = tempText;

        updateInputCharCount();
        updateOutputCharCount();
    }

    function clearFields() {
        inputText.value = "";
        outputText.value = "";
        updateInputCharCount();
        updateOutputCharCount();
        hideAlert();
        inputText.focus();
    }

    // ---------------------------------------------------------------------
    // Copy / Speak / Download
    // ---------------------------------------------------------------------

    async function copyTranslation() {
        const text = outputText.value;
        if (!text) {
            showToast("Nothing to copy yet.");
            return;
        }
        try {
            await navigator.clipboard.writeText(text);
            showToast("Copied to clipboard!");
        } catch (err) {
            showToast("Failed to copy text.");
            console.error(err);
        }
    }

    async function speakTranslation() {
        const text = outputText.value.trim();
        if (!text) {
            showToast("Nothing to speak yet.");
            return;
        }

        const lang = targetLangSelect.value;
        speakBtn.disabled = true;
        const originalHtml = speakBtn.innerHTML;
        speakBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Loading';

        try {
            const response = await fetch("/api/speak", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text, lang }),
            });
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.error || "Unable to generate audio.");
            }

            if (currentAudio) {
                currentAudio.pause();
            }
            currentAudio = new Audio(data.audio_url);
            currentAudio.play();
        } catch (err) {
            showToast(err.message || "Speech playback failed.");
            console.error(err);
        } finally {
            speakBtn.disabled = false;
            speakBtn.innerHTML = originalHtml;
        }
    }

    function downloadTranslation() {
        const text = outputText.value;
        if (!text) {
            showToast("Nothing to download yet.");
            return;
        }

        const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `translation_${targetLangSelect.value}_${Date.now()}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showToast("Download started.");
    }

    // ---------------------------------------------------------------------
    // Translation history (localStorage)
    // ---------------------------------------------------------------------

    function getHistory() {
        try {
            return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
        } catch {
            return [];
        }
    }

    function saveToHistory(original, translated, source, target) {
        const history = getHistory();
        history.unshift({
            original,
            translated,
            source,
            target,
            timestamp: new Date().toISOString(),
        });
        localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY_ITEMS)));
        renderHistory();
    }

    function formatTimestamp(iso) {
        const date = new Date(iso);
        return date.toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    }

    function renderHistory() {
        const history = getHistory();

        if (history.length === 0) {
            historyList.innerHTML =
                '<p class="text-muted empty-history-msg">No translations yet. Start translating to build your history.</p>';
            return;
        }

        historyList.innerHTML = history
            .map(
                (item, index) => `
                <div class="history-item" data-index="${index}">
                    <div class="history-item-langs">${item.source} &rarr; ${item.target}</div>
                    <div class="history-item-text"><strong>Original:</strong> ${escapeHtml(
                        truncate(item.original, 120)
                    )}</div>
                    <div class="history-item-text"><strong>Translated:</strong> ${escapeHtml(
                        truncate(item.translated, 120)
                    )}</div>
                    <div class="history-item-time">${formatTimestamp(item.timestamp)}</div>
                </div>
            `
            )
            .join("");

        // Clicking a history item reloads it into the translator.
        historyList.querySelectorAll(".history-item").forEach((el) => {
            el.addEventListener("click", () => {
                const idx = Number(el.dataset.index);
                const item = getHistory()[idx];
                if (!item) return;
                inputText.value = item.original;
                outputText.value = item.translated;
                sourceLangSelect.value = item.source;
                targetLangSelect.value = item.target;
                updateInputCharCount();
                updateOutputCharCount();
                window.scrollTo({ top: 0, behavior: "smooth" });
            });
        });
    }

    function truncate(str, maxLen) {
        return str.length > maxLen ? `${str.slice(0, maxLen)}...` : str;
    }

    function escapeHtml(str) {
        const div = document.createElement("div");
        div.textContent = str;
        return div.innerHTML;
    }

    function clearHistory() {
        localStorage.removeItem(HISTORY_KEY);
        renderHistory();
        showToast("History cleared.");
    }

    // ---------------------------------------------------------------------
    // Dark mode
    // ---------------------------------------------------------------------

    function applyTheme(theme) {
        document.documentElement.setAttribute("data-theme", theme);
        const icon = themeToggleBtn.querySelector("i");
        icon.className = theme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon";
        localStorage.setItem(THEME_KEY, theme);
    }

    function toggleTheme() {
        const current = document.documentElement.getAttribute("data-theme");
        applyTheme(current === "dark" ? "light" : "dark");
    }

    function initTheme() {
        const saved = localStorage.getItem(THEME_KEY);
        const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        applyTheme(saved || (prefersDark ? "dark" : "light"));
    }

    // ---------------------------------------------------------------------
    // Event bindings
    // ---------------------------------------------------------------------

    function bindEvents() {
        translateBtn.addEventListener("click", translate);
        swapBtn.addEventListener("click", swapLanguages);
        clearBtn.addEventListener("click", clearFields);
        copyBtn.addEventListener("click", copyTranslation);
        speakBtn.addEventListener("click", speakTranslation);
        downloadBtn.addEventListener("click", downloadTranslation);
        clearHistoryBtn.addEventListener("click", clearHistory);
        themeToggleBtn.addEventListener("click", toggleTheme);

        inputText.addEventListener("input", updateInputCharCount);

        // Ctrl+Enter keyboard shortcut to translate.
        document.addEventListener("keydown", (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                translate();
            }
        });
    }

    // ---------------------------------------------------------------------
    // Init
    // ---------------------------------------------------------------------

    document.addEventListener("DOMContentLoaded", () => {
        initTheme();
        bindEvents();
        loadLanguages();
        renderHistory();
        updateInputCharCount();
        updateOutputCharCount();
    });
})();
