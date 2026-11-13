"use client";
import { initializeApp, getApps } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  type GenerativeModel,
} from "firebase/ai";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FB_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FB_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FB_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FB_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FB_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FB_APP_ID,
};

export const CLOUD_MODEL = "gemini-3.6-flash";

let models: {
  vision: GenerativeModel;
  assistant: GenerativeModel;
  safety: GenerativeModel;
} | null = null;

export function getModels() {
  if (models) return models;
  const app = getApps()[0] ?? initializeApp(config);

  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_KEY;
  if (process.env.NODE_ENV !== "production") {
    // Debug token for local development / judges (allowed by the contest rules).
    // A fixed token (registered once in the console) if provided, else a random one.
    (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
      process.env.NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN || true;
  }
  if (siteKey) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }

  const ai = getAI(app, { backend: new GoogleAIBackend() });

  models = {
    // Reading a medicine box / prescription photo: private → on-device first.
    vision: getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          expectedInputs: [{ type: "image" }, { type: "text", languages: ["en"] }],
          expectedOutputs: [{ type: "text", languages: ["en"] }],
        },
      },
      inCloudParams: { model: CLOUD_MODEL },
    }),
    // Everyday questions about the user's own schedule: on-device first.
    assistant: getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      onDeviceParams: {
        createOptions: {
          expectedInputs: [{ type: "text", languages: ["en"] }],
          expectedOutputs: [{ type: "text", languages: ["en"] }],
        },
      },
      inCloudParams: { model: CLOUD_MODEL },
    }),
    // Drug-interaction analysis needs broad medical knowledge → cloud first,
    // but only anonymised drug names are ever sent.
    safety: getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_IN_CLOUD,
      inCloudParams: { model: CLOUD_MODEL },
    }),
  };
  return models;
}
