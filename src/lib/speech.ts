"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Thin wrapper over the browser's Web Speech API (Chrome, Edge, Safari). Audio is processed by the
 * browser's own speech service; Sinna only receives the recognised text.
 */
export function useDictation(onFinal: (text: string) => void, lang = "fr-FR") {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const rec = useRef<any>(null);
  const cb = useRef(onFinal);
  cb.current = onFinal;

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setSupported(!!SR);
    if (!SR) return;
    const r = new SR();
    r.lang = lang; r.continuous = true; r.interimResults = true;
    r.onresult = (e: any) => {
      let tmp = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) cb.current(res[0].transcript); else tmp += res[0].transcript;
      }
      setInterim(tmp);
    };
    r.onend = () => { setListening(false); setInterim(""); };
    r.onerror = () => setListening(false);
    rec.current = r;
    return () => { try { r.stop(); } catch {} };
  }, [lang]);

  return {
    supported, listening, interim,
    start: () => { try { rec.current?.start(); setListening(true); } catch {} },
    stop: () => { try { rec.current?.stop(); } catch {} setListening(false); },
  };
}
