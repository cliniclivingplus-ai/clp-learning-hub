"use client";
import { useEffect, useState } from "react";

const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789";

/**
 * Text that resolves from random characters, for codes such as a certificate
 * number. The real text is what the server sends, so it is there without
 * JavaScript and a printed page always shows it.
 */
export default function DecodeText({ text }: { text: string }) {
  const [shown, setShown] = useState(text);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let step = 0;
    const timer = setInterval(() => {
      step += 0.6;
      setShown(
        text.split("").map((char, i) =>
          i < step || !/[A-Za-z0-9]/.test(char) ? char : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
        ).join("")
      );
      if (step >= text.length) { clearInterval(timer); setShown(text); }
    }, 38);
    const finish = () => { clearInterval(timer); setShown(text); };
    window.addEventListener("beforeprint", finish);
    return () => { clearInterval(timer); window.removeEventListener("beforeprint", finish); };
  }, [text]);

  return (
    <span>
      <span className="sr-only">{text}</span>
      <span className="tabular" aria-hidden="true">{shown}</span>
    </span>
  );
}
