import { useCallback, useEffect, useRef, useState } from "react";

const Recognition =
  typeof window === "undefined" ? undefined : window.SpeechRecognition || window.webkitSpeechRecognition;

export const speechRecognitionSupported = Boolean(Recognition);
export const speechSynthesisSupported = typeof window !== "undefined" && "speechSynthesis" in window;

const ERROR_MESSAGES = {
  "not-allowed": "Microphone permission was denied. Allow the microphone in the browser, or type your answer.",
  "service-not-allowed": "Speech recognition is not allowed in this browser. Type your answer instead.",
  "no-speech": "No speech was detected. Try again, or type your answer.",
  "audio-capture": "No microphone was found. Type your answer instead.",
  network: "The browser's speech service could not be reached. Type your answer instead.",
};

/**
 * Browser speech-to-text (Web Speech API). Final phrases are passed to `onFinalText`.
 * Audio is handled by the browser (Chrome sends it to Google's speech service); this app never records or uploads it.
 */
export function useSpeechRecognition({ lang = "en-US", onFinalText }) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const recognitionRef = useRef(null);
  const startedAtRef = useRef(0);
  const spokenMsRef = useRef(0);
  const onFinalRef = useRef(onFinalText);

  useEffect(() => {
    onFinalRef.current = onFinalText;
  }, [onFinalText]);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    if (!Recognition || recognitionRef.current) return;
    setError("");
    const recognition = new Recognition();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onstart = () => {
      startedAtRef.current = Date.now();
      setListening(true);
    };
    recognition.onresult = (event) => {
      let interimText = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript ?? "";
        if (result.isFinal) onFinalRef.current?.(transcript.trim());
        else interimText += transcript;
      }
      setInterim(interimText);
    };
    recognition.onerror = (event) => {
      if (event.error !== "aborted") {
        setError(ERROR_MESSAGES[event.error] ?? "Speech recognition failed. Type your answer instead.");
      }
    };
    recognition.onend = () => {
      if (startedAtRef.current) spokenMsRef.current += Date.now() - startedAtRef.current;
      startedAtRef.current = 0;
      recognitionRef.current = null;
      setListening(false);
      setInterim("");
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setError("Speech recognition could not start. Type your answer instead.");
    }
  }, [lang]);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  /** Seconds the microphone was on since the last reset. */
  const getSpokenSeconds = useCallback(() => {
    const live = startedAtRef.current ? Date.now() - startedAtRef.current : 0;
    return Math.round((spokenMsRef.current + live) / 1000);
  }, []);

  const resetTimer = useCallback(() => {
    spokenMsRef.current = 0;
    if (startedAtRef.current) startedAtRef.current = Date.now();
  }, []);

  return { supported: speechRecognitionSupported, listening, interim, error, start, stop, getSpokenSeconds, resetTimer };
}

export function speak(text, lang = "en-US") {
  if (!speechSynthesisSupported || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  window.speechSynthesis.speak(utterance);
}

export function cancelSpeech() {
  if (speechSynthesisSupported) window.speechSynthesis.cancel();
}
