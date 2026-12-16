"use client";

// Who we are looking at, and a small menu to switch: the featured customers, any account ID, or a surprise.

import { ChevronDown, Search, Shuffle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function CustomerPill({ id, note, featured, has, onPick, onRandom }: { id: number; note: string; featured: { id: number; label: string }[]; has: (id: number) => boolean; onPick: (id: number) => void; onRandom: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [missing, setMissing] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const pick = (n: number) => {
    setOpen(false);
    setText("");
    onPick(n);
  };

  return (
    <div ref={box} className="w2-who">
      <button className="w2-pill" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Customer ${id}. Change customer`}>
        <b>#{id}</b>
        <span>{note}</span>
        <ChevronDown aria-hidden />
      </button>
      {open && (
        <div className="w2-menu">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number(text.trim());
              if (has(n)) pick(n);
              else setMissing(true);
            }}
          >
            <Search aria-hidden />
            <input
              autoFocus
              inputMode="numeric"
              placeholder="Account ID"
              aria-label="Account ID"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setMissing(false);
              }}
            />
          </form>
          {missing && <p role="alert">No customer with that ID.</p>}
          {featured.map((f) => (
            <button key={f.id} className={f.id === id ? "on" : ""} onClick={() => pick(f.id)}>
              <b>#{f.id}</b>
              <span>{f.label}</span>
            </button>
          ))}
          <button
            onClick={() => {
              setOpen(false);
              onRandom();
            }}
          >
            <Shuffle aria-hidden />
            <span>Surprise me</span>
          </button>
        </div>
      )}
    </div>
  );
}
