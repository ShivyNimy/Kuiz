"use client";

import React from "react";

const SUPERSCRIPT_MAP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻",
  "−": "⁻",
  n: "ⁿ",
};

const SUBSCRIPT_MAP: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
  i: "ᵢ",
  n: "ₙ",
  a: "ₐ",
  e: "ₑ",
  x: "ₓ",
};

function prettifyMathNotation(input: string): string {
  return input
    // Convert ^23 or ^-4 into Unicode superscripts
    .replace(/\^([+\-−]?[0-9n]+)/g, (_, exp: string) =>
      exp
        .split("")
        .map((ch) => SUPERSCRIPT_MAP[ch] || ch)
        .join("")
    )
    // Convert _2 or _n into Unicode subscripts (e.g., log_2 -> log₂, S_n -> Sₙ)
    .replace(/_([0-9inaex]+)/g, (_, sub: string) =>
      sub
        .split("")
        .map((ch) => SUBSCRIPT_MAP[ch] || ch)
        .join("")
    );
}

export default function MathText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const formatted = prettifyMathNotation(text || "");
  const segments = formatted.split(/(`[^`]+`)/g);

  return (
    <span className={className}>
      {segments.map((seg, i) => {
        if (seg.startsWith("`") && seg.endsWith("`") && seg.length >= 2) {
          return (
            <code
              key={i}
              className="rounded-md border border-line bg-canvas-subtle px-1.5 py-0.5 font-mono text-[0.9em] text-brand"
            >
              {seg.slice(1, -1)}
            </code>
          );
        }
        return <React.Fragment key={i}>{seg}</React.Fragment>;
      })}
    </span>
  );
}
