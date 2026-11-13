# 💊 MedSafe — your medicines, your device, your privacy

MedSafe is a privacy-first medication assistant built with **Firebase AI Logic hybrid inference**.
Private health data is processed **on-device** (Gemini Nano in Chrome) whenever possible, and only
the minimum, anonymised information ever goes to the cloud.

**Live demo:** https://medsafe.buludxanli.com

## Features

| Screen | What it does | Where the AI runs |
| --- | --- | --- |
| **Today** | Daily schedule with reminders and "taken" check-offs | No AI, local only |
| **Medicines** | Snap a photo of a medicine box or prescription and the fields are filled in automatically | **On-device first** (`PREFER_ON_DEVICE`), cloud fallback |
| **Safety** | Checks drug–drug interactions across your list | **Cloud first** (`PREFER_IN_CLOUD`), but **only medicine names** are sent |
| **Ask** | Questions about your own schedule ("Can I take this with food?") | **On-device first**, cloud fallback |

Every AI answer shows an **On-device** / **Cloud** badge, so the user always knows where the data went.
Medicines and schedules are stored only in the browser (`localStorage`). There is no backend and no account.

## Why hybrid?

- **Privacy:** prescription photos and personal schedules are sensitive, so they stay on the device.
- **Quality where it matters:** interaction checks need broad medical knowledge, so they use the cloud
  model (`gemini-3.6-flash`) and receive only drug names.
- **Works everywhere:** browsers without Gemini Nano fall back to the cloud automatically.

## Tech

- Next.js 16 (static export) + Tailwind CSS
- Firebase AI Logic (`firebase/ai`) with `InferenceMode.PREFER_ON_DEVICE` / `PREFER_IN_CLOUD`, Gemini Developer API backend
- Firebase App Check with Fraud Defense (reCAPTCHA Enterprise); debug token in development

## Run locally

```bash
cp .env.example .env.local   # fill in your Firebase web config + reCAPTCHA Enterprise site key
npm install
npm run dev                  # http://localhost:3000
```

1. In the Firebase console, enable **AI Logic** (Gemini Developer API).
2. Register the web app in **App Check** with Fraud Defense (reCAPTCHA Enterprise).
3. For local development, set `NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN` and register the same token
   under *App Check → Manage debug tokens*.

To try on-device inference, use Chrome with the Prompt API / Gemini Nano enabled
(`chrome://flags/#prompt-api-for-gemini-nano`).

## Disclaimer

MedSafe is not a substitute for professional medical advice.

## License

MIT
