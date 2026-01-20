# AI-Powered Appointment Scheduler (Backend)

Converts natural-language (text) or image-based appointment requests into structured scheduling data.

## Features

- Text and image inputs
- OCR via `tesseract.js`
- Entity extraction (department/date/time)
- Date & time normalization via `chrono-node`
- Guardrails + confidence score to quantify uncertainty

## Tech Stack

- Node.js + Express
- ES Modules (`"type": "module"`)
- Multer for file uploads
- Tesseract.js for OCR
- chrono-node for parsing/normalization

## Requirements

- Node.js 18+ recommended

## Setup

Install dependencies:

```bash
npm install
```

Optional environment variables (create a `.env` file in this folder):

```env
PORT=3000
TIMEZONE=Asia/Kolkata
```

Recommended workflow:

```bash
# PowerShell
Copy-Item .env.example .env

# CMD
copy .env.example .env
```

Notes:

- If `TIMEZONE` is not set, the API defaults to `Asia/Kolkata`.

## Run

```bash
npm start
```

Server starts on `http://localhost:3000`.

## API

Base path: `/api/appointment`

### POST `/api/appointment/parse`

Parses either a text request body or an uploaded image.

#### 1) Text input

Request (JSON):

```json
{
  "type": "text",
  "content": "Book dentist next Friday at 3 pm"
}
```

#### 2) Image input

Request (multipart/form-data):

- Form field: `file` (image)
- No JSON body required

Example using curl:

```bash
curl -X POST http://localhost:3000/api/appointment/parse \
  -F "file=@./your-image.png"
```

Uploads are stored under `uploads/` by Multer.

## Architecture

Pipeline:

1. **Input** (Text JSON or Image upload)
2. **OCR** (image only) using `tesseract.js`
3. **Text cleanup** (OCR typo normalization + whitespace cleanup)
4. **Entity extraction** (department/date phrase/time phrase)
5. **Normalization** (convert to ISO date/time via `chrono-node` in `Asia/Kolkata`)
6. **Guardrails** (clarification when nothing usable is extracted)
7. **Final JSON** response with `appointment`, `confidence`, and `status`

Key modules:

- `src/app.js` — Express app + router mount
- `src/routes/appointment.routes.js` — `/api/appointment/parse`
- `src/controllers/appointment.controller.js` — orchestration + response schema
- `src/services/ocr.service.js` — OCR extraction
- `src/services/entityExtraction.service.js` — entity extraction (robust to OCR noise)
- `src/services/normalization.service.js` — chrono-based normalization
- `src/services/guardrail.service.js` — guardrail decision
- `src/utils/confidence.util.js` — field-presence confidence
- `src/utils/textCleanup.util.js` — OCR text normalization

## Responses

### Success (`status: ok`)

```json
{
  "appointment": {
    "department": "dentist",
    "date": "2026-01-30",
    "time": "15:00",
    "tz": "Asia/Kolkata"
  },
  "confidence": 1,
  "status": "ok"
}
```

### Needs clarification (`status: needs_clarification`)

Returned when an image is uploaded but OCR cannot read any usable text, or when nothing useful can be extracted.

```json
{
  "status": "needs_clarification",
  "message": "No valid text or image input provided"
}
```

### Error (`status: error`)

Returned for invalid inputs (wrong type / empty body / missing content).

```json
{
  "status": "error",
  "message": "No valid text or image input provided"
}
```

## Edge Case Examples (curl)

### Case: Different time formats

All of these should normalize correctly:

```bash
curl -s -X POST http://localhost:3000/api/appointment/parse \
  -H "Content-Type: application/json" \
  -d '{"type":"text","content":"Book dentist next Friday at 3 pm"}'

curl -s -X POST http://localhost:3000/api/appointment/parse \
  -H "Content-Type: application/json" \
  -d '{"type":"text","content":"Book dentist next Friday at 15:00"}'

curl -s -X POST http://localhost:3000/api/appointment/parse \
  -H "Content-Type: application/json" \
  -d '{"type":"text","content":"Book dentist next Friday at 3:30pm"}'
```

### Case: Relative dates

```bash
curl -s -X POST http://localhost:3000/api/appointment/parse \
  -H "Content-Type: application/json" \
  -d '{"type":"text","content":"Book dentist tomorrow at 10am"}'
```

### Case: Wrong input type

```bash
curl -s -X POST http://localhost:3000/api/appointment/parse \
  -H "Content-Type: application/json" \
  -d '{"type":"audio","content":"Book dentist"}'
```

Expected:

- `status: error`
- `message: "No valid text or image input provided"`

### Case: Empty body

```bash
curl -s -X POST http://localhost:3000/api/appointment/parse \
  -H "Content-Type: application/json" \
  -d '{}'
```

### Case: Image input (OCR)

```bash
curl -s -X POST http://localhost:3000/api/appointment/parse \
  -F "file=@./sample.png"
```

Notes:

- Noisy/typo OCR text (e.g., `bok dentst nxt fri @ 3`) should still extract `dentist`, normalize date/time, and return `status: ok` with `confidence < 1`.
- Blank/invalid images should return `status: needs_clarification`.

## Confidence Score

Confidence is a number between `0` and `1`.

- Text requests: confidence reflects presence of department/date/time.
  - All present → `1.00`
  - One missing → `0.66`
  - Two missing → `0.33`
  - Nothing usable → `0`
- Image requests: same field-presence confidence, plus a light “noise penalty” when OCR output appears typo/noisy. This allows clear images to reach `1.00` while noisy OCR typically stays below `1`.

## Normalization Notes

- Supported time formats: `3 pm`, `3:30pm`, `15:00`
- Relative dates supported (best-effort via `chrono-node`): `tomorrow`, `next friday`, `next week`

## Troubleshooting

### Stop the server

- In the terminal where the server is running, press `Ctrl + C`.

### Port 3000 already in use

Find the process using the port:

```bat
netstat -ano | findstr :3000
```

Kill the PID:

```bat
taskkill /PID <PID> /F
```

## Assignment Checklist (Coverage)

This project covers the requirements and evaluation criteria as follows:

### Submission requirements

- Working backend demo: runs locally via `npm start` (optionally expose via ngrok)
- GitHub repository: contains complete backend source under `Backend/`
- README: includes setup, architecture, and API usage + examples
- curl/Postman requests: included in this README
- Screen recording: record terminal + Postman showing text + image cases

### Evaluation criteria mapping

- Correct JSON schemas: consistent `status`, `appointment`, and `confidence` fields
- Handles text + image: supports JSON text input and multipart image upload
- OCR pipeline: `tesseract.js` extracts text from images
- Guardrails + error handling: wrong type/empty → `error`, blank OCR/no usable data → `needs_clarification`
- Code organization: separated routes/controller/services/utils
- AI chaining/validation: pipeline stages (OCR → extract → normalize → guardrail → final JSON) with confidence scoring

## Optional: Expose locally with ngrok

1. Start the server: `npm start`
2. In another terminal: `ngrok http 3000`
3. Use the ngrok URL in Postman instead of `http://localhost:3000`
