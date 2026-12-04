"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calculator, Eraser, PenTool, Trash2, X } from "lucide-react";

interface ScratchpadPanelProps {
  onClose: () => void;
}

function evaluateSafeMath(expr: string): string {
  const cleaned = expr.trim();
  if (!cleaned) return "";
  try {
    // Allow strictly numbers, math operators, parentheses, decimal points, and standard Math functions
    const normalized = cleaned
      .replace(/\^/g, "**")
      .replace(/\bpi\b/gi, "Math.PI")
      .replace(/\bsqrt\s*\(/gi, "Math.sqrt(")
      .replace(/\bsin\s*\(/gi, "Math.sin(")
      .replace(/\bcos\s*\(/gi, "Math.cos(")
      .replace(/\btan\s*\(/gi, "Math.tan(")
      .replace(/\blog\s*\(/gi, "Math.log10(")
      .replace(/\bln\s*\(/gi, "Math.log(");

    // Strip valid Math.* tokens to verify zero arbitrary identifiers exist
    const residual = normalized.replace(
      /Math\.(PI|sqrt|sin|cos|tan|log10|log)/g,
      ""
    );
    if (/[^0-9+\-*/%.()\s]/.test(residual)) {
      return "Invalid expression";
    }

    const fn = new Function(`"use strict"; return (${normalized});`);
    const val = fn();
    if (typeof val !== "number" || !Number.isFinite(val)) {
      return "Undefined";
    }
    return Number(val.toFixed(6)).toString();
  } catch {
    return "Syntax error";
  }
}

export default function ScratchpadPanel({ onClose }: ScratchpadPanelProps) {
  const [tab, setTab] = useState<"draw" | "calc">("draw");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const [penColor, setPenColor] = useState("#EA580C");
  const [isEraser, setIsEraser] = useState(false);

  const [calcExpr, setCalcExpr] = useState("");
  const [calcHistory, setCalcHistory] = useState<
    { expr: string; res: string }[]
  >([]);
  const [roughNotes, setRoughNotes] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    if (canvas.width !== Math.floor(rect.width)) {
      canvas.width = Math.floor(rect.width);
      canvas.height = 240;
    }
  }, [tab]);

  const getCoords = (
    e: React.PointerEvent<HTMLCanvasElement>
  ): { x: number; y: number } => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (isEraser) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = 18;
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = penColor;
      ctx.lineWidth = 2.5;
    }
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const runCalculation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!calcExpr.trim()) return;
    const res = evaluateSafeMath(calcExpr);
    setCalcHistory((prev) => [{ expr: calcExpr, res }, ...prev.slice(0, 9)]);
    if (!res.includes("error") && res !== "Invalid expression") {
      setCalcExpr(res);
    }
  };

  return (
    <div className="rounded-2xl border border-brand/30 bg-canvas-elevated p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-xl border border-line bg-canvas-subtle p-1">
          <button
            type="button"
            onClick={() => setTab("draw")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
              tab === "draw"
                ? "bg-canvas-elevated text-ink shadow-sm"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <PenTool className="h-3.5 w-3.5 text-brand" />
            <span>Rough Sketchpad</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("calc")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
              tab === "calc"
                ? "bg-canvas-elevated text-ink shadow-sm"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <Calculator className="h-3.5 w-3.5 text-brand" />
            <span>Scientific Calc & Notes</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-ink-muted hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {tab === "draw" ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {["#EA580C", "#2563EB", "#059669", "#7C3AED"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setPenColor(c);
                    setIsEraser(false);
                  }}
                  className={`h-5 w-5 rounded-full border-2 ${
                    !isEraser && penColor === c
                      ? "scale-110 border-ink"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <button
                type="button"
                onClick={() => setIsEraser((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                  isEraser
                    ? "border-brand bg-brand/10 text-brand"
                    : "border-line text-ink-muted"
                }`}
              >
                <Eraser className="h-3 w-3" />
                <span>Eraser</span>
              </button>
            </div>

            <button
              type="button"
              onClick={clearCanvas}
              className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-0.5 text-[11px] font-semibold text-ink-muted hover:text-rose-600"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          </div>

          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="h-[240px] w-full touch-none cursor-crosshair rounded-xl border border-dashed border-line-strong bg-canvas"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <form onSubmit={runCalculation} className="flex gap-1.5">
              <input
                type="text"
                value={calcExpr}
                onChange={(e) => setCalcExpr(e.target.value)}
                placeholder="e.g., sqrt(169) + 12^2 / 4"
                className="flex-1 rounded-xl border border-line bg-canvas px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-brand px-3.5 py-2 font-mono text-xs font-bold text-white"
              >
                =
              </button>
            </form>
            <div className="flex flex-wrap gap-1">
              {["sqrt(", "^2", "pi", "sin(", "cos(", "log("].map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => setCalcExpr((p) => p + tok)}
                  className="rounded-md border border-line bg-canvas px-2 py-0.5 font-mono text-[11px] text-ink-secondary hover:border-brand"
                >
                  {tok}
                </button>
              ))}
            </div>
            {calcHistory.length > 0 && (
              <div className="max-h-28 space-y-1 overflow-y-auto rounded-xl border border-line bg-canvas p-2 font-mono text-[11px]">
                {calcHistory.map((item, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <span className="truncate text-ink-muted">{item.expr}</span>
                    <span className="font-bold text-ink">= {item.res}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <textarea
            rows={5}
            value={roughNotes}
            onChange={(e) => setRoughNotes(e.target.value)}
            placeholder="Type rough equations, intermediate steps, or variable values here..."
            className="w-full rounded-xl border border-line bg-canvas p-3 font-mono text-xs text-ink focus:border-brand focus:outline-none"
          />
        </div>
      )}
    </div>
  );
}
