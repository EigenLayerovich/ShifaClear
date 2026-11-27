"use client";

// Read-aloud with the browser's built-in speech synthesis. Free, offline in most
// browsers, no API key. Voice quality and Arabic support depend on the device.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const noop = () => () => {};

export function useSpeech(lang: string) {
  const supported = useSyncExternalStore(noop, () => "speechSynthesis" in window, () => false);
  const [speaking, setSpeaking] = useState(false);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text: string) => {
      if (!supported) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      const prefix = lang.split("-")[0];
      const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (voice) u.voice = voice;
      u.rate = 0.92;
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(u);
    },
    [lang, supported],
  );

  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  return { supported, speaking, speak, stop };
}
