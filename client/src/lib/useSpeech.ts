import { useCallback, useEffect, useRef, useState } from "react";

// Minimal Web Speech API wrapper for zh-CN.
// Returns null/false if the browser doesn't support it (e.g. Firefox).
//
// v2 additions:
//   - 800ms post-utterance silence timer auto-finalizes the result so the
//     UI doesn't have to wait for the browser's slower natural end event.
//   - `onFirstWord` callback fires the moment any interim text arrives,
//     letting the modal show its "matching..." skeleton optimistically.

type SR = any;

const SILENCE_MS = 800;

export function isSpeechSupported(): boolean {
  if (typeof window === "undefined") return false;
  return !!(window as any).SpeechRecognition || !!(window as any).webkitSpeechRecognition;
}

export type UseSpeechOptions = {
  /** fires once when the first interim/final word is recognized */
  onFirstWord?: () => void;
  /** fires when SILENCE_MS of silence has elapsed after speech, OR when
   * the user manually stops. Receives the final transcript. */
  onAutoSubmit?: (text: string) => void;
};

export function useSpeech(opts: UseSpeechOptions = {}) {
  const recRef = useRef<SR | null>(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [finalText, setFinalText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const silenceTimerRef = useRef<number | null>(null);
  const firedFirstWordRef = useRef(false);
  const accFinalRef = useRef("");
  const accInterimRef = useRef("");
  const submittedRef = useRef(false);

  // keep the latest callbacks in refs so we don't have to re-create rec
  const onFirstWordRef = useRef(opts.onFirstWord);
  const onAutoSubmitRef = useRef(opts.onAutoSubmit);
  useEffect(() => {
    onFirstWordRef.current = opts.onFirstWord;
    onAutoSubmitRef.current = opts.onAutoSubmit;
  }, [opts.onFirstWord, opts.onAutoSubmit]);

  useEffect(() => {
    return () => {
      try { recRef.current?.stop(); } catch {}
      if (silenceTimerRef.current) {
        window.clearTimeout(silenceTimerRef.current);
      }
    };
  }, []);

  const clearSilence = () => {
    if (silenceTimerRef.current) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  };

  const armSilence = useCallback(() => {
    clearSilence();
    silenceTimerRef.current = window.setTimeout(() => {
      // User has been silent long enough — finalize.
      const full = (accFinalRef.current + " " + accInterimRef.current).trim();
      if (submittedRef.current) return;
      submittedRef.current = true;
      try { recRef.current?.stop(); } catch {}
      setListening(false);
      onAutoSubmitRef.current?.(full);
    }, SILENCE_MS);
  }, []);

  const start = () => {
    if (!isSpeechSupported()) {
      setError("浏览器暂不支持语音识别，请用 Chrome 试试，或者直接打字");
      return;
    }
    setError(null);
    setInterim("");
    setFinalText("");
    accFinalRef.current = "";
    accInterimRef.current = "";
    firedFirstWordRef.current = false;
    submittedRef.current = false;

    const SRClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const rec: SR = new SRClass();
    rec.lang = "zh-CN";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e: any) => {
      let interimStr = "";
      let finalStr = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalStr += r[0].transcript;
        else interimStr += r[0].transcript;
      }
      if (finalStr) {
        accFinalRef.current += finalStr;
        setFinalText(accFinalRef.current);
      }
      accInterimRef.current = interimStr;
      setInterim(interimStr);

      // First-word notification — optimistic UI hook
      if (!firedFirstWordRef.current && (finalStr || interimStr)) {
        firedFirstWordRef.current = true;
        onFirstWordRef.current?.();
      }

      // (re)arm silence timer on every new token
      armSilence();
    };
    rec.onerror = (e: any) => {
      setError(e?.error === "not-allowed" ? "请允许麦克风权限" : "识别出错，可以直接打字");
      setListening(false);
      clearSilence();
    };
    rec.onend = () => {
      setListening(false);
      // If the silence timer hasn't fired yet (e.g. user clicked stop or
      // the browser ended on its own), submit whatever we have.
      const full = (accFinalRef.current + " " + accInterimRef.current).trim();
      clearSilence();
      if (!submittedRef.current && full) {
        submittedRef.current = true;
        onAutoSubmitRef.current?.(full);
      }
    };
    rec.start();
    recRef.current = rec;
    setListening(true);
  };

  const stop = () => {
    try { recRef.current?.stop(); } catch {}
    setListening(false);
    clearSilence();
  };

  const reset = () => {
    setInterim("");
    setFinalText("");
    setError(null);
    accFinalRef.current = "";
    accInterimRef.current = "";
    firedFirstWordRef.current = false;
    submittedRef.current = false;
    clearSilence();
  };

  return {
    listening,
    interim,
    finalText,
    error,
    supported: isSpeechSupported(),
    start,
    stop,
    reset,
  };
}
