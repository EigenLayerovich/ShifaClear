"use client";

// Speech-to-text in the browser with the Web Speech API. Free, no API key.
// Works in Chrome and Edge (desktop + Android) and Safari. Firefox: not supported,
// so always keep a text box as a fallback. Demo in Chrome.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type RecognitionEvent = { resultIndex: number; results: ArrayLike<RecognitionResult> };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** lang examples: "en-US", "ar-AE", "ru-RU", "hi-IN", "ur-PK" */
export function useVoiceInput(lang = "en-US") {
  // false on the server, real answer in the browser (no hydration mismatch)
  const supported = useSyncExternalStore(noopSubscribe, () => getRecognition() !== null, () => false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState(""); // final text
  const [interim, setInterim] = useState(""); // words still being recognised
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<Recognition | null>(null);
  const wantListening = useRef(false);

  const start = useCallback(() => {
    const Ctor = getRecognition();
    if (!Ctor) {
      setError("Voice input isn't supported in this browser. Try Chrome.");
      return;
    }
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let finalText = "";
      let interimText = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript + " ";
        else interimText += r[0].transcript;
      }
      if (finalText) setTranscript((t) => (t + finalText).replace(/\s+/g, " ").trimStart());
      setInterim(interimText);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") setError("Microphone permission was blocked.");
      else if (e.error !== "no-speech" && e.error !== "aborted") setError(`Voice error: ${e.error}`);
    };
    // Browsers stop after silence; restart while the user still wants to record.
    rec.onend = () => {
      if (wantListening.current) {
        try {
          rec.start();
          return;
        } catch {
          /* fall through */
        }
      }
      setListening(false);
      setInterim("");
    };
    setError(null);
    wantListening.current = true;
    recRef.current = rec;
    rec.start();
    setListening(true);
  }, [lang]);

  const stop = useCallback(() => {
    wantListening.current = false;
    recRef.current?.stop();
  }, []);

  const reset = useCallback(() => {
    setTranscript("");
    setInterim("");
  }, []);

  useEffect(() => () => {
    wantListening.current = false;
    recRef.current?.stop();
  }, []);

  return { supported, listening, transcript, interim, error, start, stop, reset, setTranscript };
}
