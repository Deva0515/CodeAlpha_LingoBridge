# Testing Documentation — LingoBridge

## Testing Approach

Manual and scripted functional testing was performed against the Flask API (via `app.test_client()`) and the browser UI. The table below lists test cases, steps, expected results, and edge cases covered.

---

## API Test Cases

| # | Test Case | Steps | Expected Result |
|---|---|---|---|
| 1 | Load supported languages | `GET /api/languages` | `200 OK`, JSON with `success: true` and a non-empty `languages` dict |
| 2 | Translate valid text | `POST /api/translate` with `{"text": "Hello world", "source": "en", "target": "fr"}` | `200 OK`, `translated_text` is a non-empty French string |
| 3 | Translate with auto-detect | `POST /api/translate` with `{"text": "Bonjour tout le monde", "source": "auto", "target": "en"}` | `200 OK`, response `source` resolves to `"fr"`, `translated_text` is English |
| 4 | Empty text input | `POST /api/translate` with `{"text": "", "target": "fr"}` | `400 Bad Request`, `success: false`, error: "Please enter text to translate." |
| 5 | Missing target language | `POST /api/translate` with `{"text": "Hello", "source": "en"}` | `400 Bad Request`, error: "Please select a target language." |
| 6 | Text exceeds max length | `POST /api/translate` with text > 5000 characters | `400 Bad Request`, error mentions maximum length |
| 7 | Identical source/target | `POST /api/translate` with `source == target` | `200 OK`, input text echoed back unchanged (no wasted API call) |
| 8 | Detect language | `POST /api/detect` with `{"text": "Hola, como estas"}` | `200 OK`, `detected_language: "es"` |
| 9 | Detect empty text | `POST /api/detect` with `{"text": ""}` | `400 Bad Request`, error: "Please enter text to detect." |
| 10 | Generate speech | `POST /api/speak` with `{"text": "Bonjour", "lang": "fr"}` | `200 OK`, `audio_url` points to a valid `.mp3` under `/static/audio/` |
| 11 | Speech for empty text | `POST /api/speak` with `{"text": ""}` | `400 Bad Request`, error: "No text provided for speech synthesis." |
| 12 | Speech audio caching | Call `/api/speak` twice with identical text+lang | Second call returns the same `audio_url` without regenerating the file |
| 13 | Unknown route | `GET /api/does-not-exist` | `404 Not Found`, JSON error body |
| 14 | Oversized request body | Send payload larger than `MAX_CONTENT_LENGTH` (1 MB) | `413 Payload Too Large`, JSON error body |

---

## Frontend / UI Test Cases

| # | Test Case | Steps | Expected Result |
|---|---|---|---|
| 15 | Page load | Navigate to `/` | Page renders with populated language dropdowns, empty text areas, gradient background |
| 16 | Translate button flow | Enter text, select languages, click Translate | Loading spinner appears, button disables, translated text populates output box |
| 17 | Ctrl+Enter shortcut | Focus input, type text, press `Ctrl+Enter` | Translation is triggered without clicking the button |
| 18 | Empty input validation | Click Translate with empty input box | Inline warning alert shown, no API call made unnecessarily |
| 19 | Character counter | Type text into input box | Counter updates live; turns red/warning color at the 5000 limit |
| 20 | Swap languages | Select two distinct languages, translate, click Swap | Source/target swap, input/output text swap |
| 21 | Swap with auto-detect source | Leave source on "Detect Language", click Swap | Toast message: swap disabled while source is auto |
| 22 | Copy button | Translate text, click Copy | Text copied to clipboard; toast confirms |
| 23 | Copy with empty output | Click Copy before translating | Toast: "Nothing to copy yet." |
| 24 | Speak button | Translate text, click Speak | Audio plays back the translated text |
| 25 | Download button | Translate text, click Download | A `.txt` file downloads containing the translated text |
| 26 | Clear button | Enter text, click Clear | Input and output boxes empty, alert hidden |
| 27 | Translation history | Perform several translations | Each appears in the History panel, newest first, max 25 entries |
| 28 | Reload from history | Click a history entry | Input/output boxes and language selectors repopulate with that entry's data |
| 29 | Clear history | Click "Clear History" | History list resets to empty state message |
| 30 | Dark mode toggle | Click the moon/sun icon | Theme switches instantly and persists across page reloads |
| 31 | Responsive layout — mobile | Resize viewport to ~375px width | Layout stacks vertically, swap button rotates 90°, all controls remain usable |
| 32 | Network failure | Disconnect network, click Translate | Friendly "Network error" alert shown instead of a raw exception |

---

## Edge Cases Covered

- Empty / whitespace-only input on translate, detect, and speak endpoints.
- Text at exactly the 5,000-character boundary and one character over it.
- Source and target languages set to the same value.
- Source left as `auto` combined with the Swap action.
- Rapid repeated clicks on Translate (button is disabled mid-request to prevent duplicate submissions).
- Unsupported or malformed language codes passed directly to the API (bypassing the UI).
- Very short or ambiguous text for language auto-detection (may fall back to `"auto"`).
- LocalStorage unavailable or full (history gracefully falls back to an empty list rather than throwing).

---

## How to Run the Manual API Smoke Test

```python
import app as flask_app

client = flask_app.app.test_client()

print(client.get("/api/languages").get_json())
print(client.post("/api/translate", json={"text": "Hello", "source": "en", "target": "fr"}).get_json())
print(client.post("/api/detect", json={"text": "Bonjour"}).get_json())
print(client.post("/api/speak", json={"text": "Bonjour", "lang": "fr"}).get_json())
```
