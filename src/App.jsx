import React, { useEffect, useRef, useState } from "react";
import LabCatMascot from "./components/LabCatMascot.jsx";
import ChatMarkdown from "./components/ChatMarkdown.jsx";
import { speakText, stopSpeaking } from "./utils/voice.js";

const NOTES_STORAGE_KEY = "tachyon_neko_notes_v1";

const QUICK_PROMPTS = [
  "Crea una nota de laboratorio con una checklist de React + Vite",
  "Analiza este código Python: def suma(a,b): return a+b",
  "Simula una búsqueda sobre qué es Vercel Serverless",
];

export default function App() {
  const [petState, setPetState] = useState("idle");
  const [petExpression, setPetExpression] = useState("none");
  const [muted, setMuted] = useState(false);
  const [input, setInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [loading, setLoading] = useState(false);

  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "¡Saludos, asistente de pruebas! Soy Tachyon-Neko. Pregúntame lo que quieras, crea notas en el sandbox o pega código para analizarlo.",
    },
  ]);

  const [notes, setNotes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(NOTES_STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
  });
  const [analysisLog, setAnalysisLog] = useState(null);
  const [searchPreviews, setSearchPreviews] = useState([]);
  const [copiedTarget, setCopiedTarget] = useState(null);
  const animTimerRef = useRef(null);

  const clearAnimTimer = () => {
    if (animTimerRef.current) {
      clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
  };

  const triggerAnimating = (durationMs = 2400) => {
    clearAnimTimer();
    setPetState("animating");
    animTimerRef.current = setTimeout(() => {
      setPetState((curr) => (curr === "animating" ? "idle" : curr));
      animTimerRef.current = null;
    }, durationMs);
  };

  const copyToClipboard = async (text, target) => {
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const el = document.createElement("textarea");
        el.value = text;
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      setCopiedTarget(target);
      setTimeout(() => {
        setCopiedTarget((curr) => (curr === target ? null : curr));
      }, 1500);
    } catch {
      // Ignorar si el navegador bloquea el portapapeles
    }
  };

  useEffect(() => () => clearAnimTimer(), []);

  useEffect(() => {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  }, [notes]);

  const executeSandboxTool = (name, args) => {
    if (name === "crear_nota_laboratorio") {
      const note = {
        id: Date.now() + Math.random(),
        titulo: String(args.titulo || "Nota sin título"),
        contenido: String(args.contenido || ""),
        fecha: new Date().toLocaleTimeString(),
      };
      setNotes((prev) => [note, ...prev]);
      return { ok: true, mensaje: `Nota '${note.titulo}' guardada en localStorage.` };
    }

    if (name === "analizar_codigo_o_texto") {
      const text = String(args.texto || "");
      setAnalysisLog({
        caracteres: text.length,
        lineas: text.split("\n").length,
        extracto: text.slice(0, 600),
      });
      return {
        ok: true,
        lineas: text.split("\n").length,
        caracteres: text.length,
        contenido: text.slice(0, 4000),
      };
    }

    if (name === "simular_navegacion") {
      const query = String(args.consulta || "").trim();
      const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      setSearchPreviews((prev) => [{ id: Date.now(), query, url }, ...prev.slice(0, 5)]);
      return { ok: true, consulta: query, url_segura: url };
    }

    return { ok: false, error: `Herramienta desconocida: ${name}` };
  };

  const sendMessage = async (customText) => {
    const baseText = (customText ?? input).trim();
    if (!baseText && !codeInput.trim()) return;

    const fullUserText = codeInput.trim()
      ? `${baseText || "Analiza este código o texto:"}\n\n\`\`\`\n${codeInput.trim()}\n\`\`\``
      : baseText;

    if (!customText) setInput("");
    setCodeInput("");
    setShowCodeBox(false);
    stopSpeaking();
    clearAnimTimer();

    const nextHistory = [...messages, { role: "user", content: fullUserText }];
    setMessages(nextHistory);
    setLoading(true);
    setPetState("thinking");

    try {
      let apiMessages = nextHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      let finalReply = "";
      for (let turn = 0; turn < 3; turn++) {
        const resp = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: apiMessages }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || `Error HTTP ${resp.status}`);
        }

        const assistantMsg = data.message;
        apiMessages = [...apiMessages, assistantMsg];

        if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
          finalReply = assistantMsg.content || "Listo, experimento completado.";
          break;
        }

        for (const tc of assistantMsg.tool_calls) {
          let parsedArgs = {};
          try {
            parsedArgs = JSON.parse(tc.function.arguments || "{}");
          } catch {
            parsedArgs = {};
          }
          const result = executeSandboxTool(tc.function.name, parsedArgs);
          apiMessages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify(result),
          });
        }
      }

      if (!finalReply) {
        finalReply = "Listo, revisa el panel lateral del laboratorio.";
      }

      setMessages((prev) => [...prev, { role: "assistant", content: finalReply }]);
      const expr = /[!?¡¿]/.test(finalReply)
        ? "surprised"
        : /jaja|listo|perfecto|limpio/i.test(finalReply)
        ? "smile"
        : "smug";
      setPetExpression(expr);
      speakText(finalReply, {
        muted,
        onStart: () => setPetState("speaking"),
        onEnd: () => {
          setPetState("idle");
          setPetExpression("none");
        },
      });
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `⚠️ Error del laboratorio: ${err.message}` },
      ]);
      setPetState("idle");
    } finally {
      setLoading(false);
    }
  };

  const handlePoke = () => {
    triggerAnimating(1800);
  };

  const runVoiceDemoChip = (text, expr) => {
    stopSpeaking();
    clearAnimTimer();
    setMessages((prev) => [...prev, { role: "assistant", content: text }]);
    setPetExpression(expr);
    setPetState("speaking");
    if (muted) {
      setTimeout(() => {
        setPetState("idle");
        setPetExpression("none");
      }, 2400);
      return;
    }
    speakText(text, {
      muted: false,
      onStart: () => setPetState("speaking"),
      onEnd: () => {
        setPetState("idle");
        setPetExpression("none");
      },
    });
  };

  return (
    <>
      <header className="top-nav">
        <div className="top-nav__brand">
          <span className="dot-live" />
          <strong>NekoLab AI · Agnes Tachyon 3D</strong>
        </div>
        <div className="top-nav__badges">
          <span className="stack-pill">React</span>
          <span className="stack-pill">Three.js</span>
          <span className="stack-pill">Kotlin</span>
          <span className="stack-pill">FastAPI</span>
          <a
            href="https://github.com/Kaemeele"
            target="_blank"
            rel="noreferrer"
            className="github-link"
          >
            GitHub @Kaemeele ↗
          </a>
        </div>
      </header>
      <div className="hud-grid">
        {/* Panel Izquierdo: Mascota HUD */}
        <aside className="hud-panel">
          <div className="hud-header">
            <span>🧬 Tachyon-Neko HUD</span>
            <span className={`state-badge is-${petState}`}>{petState.toUpperCase()}</span>
          </div>

          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 14, gap: 10 }}>
            <LabCatMascot
              state={petState}
              expression={petExpression}
              onPoke={handlePoke}
              onAnimationStart={triggerAnimating}
            />

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn-ghost"
                style={{ flex: 1 }}
                onClick={() => {
                  const next = !muted;
                  setMuted(next);
                  if (next) stopSpeaking();
                }}
              >
                {muted ? "🔇 Voz Silenciada" : "🔊 Voz Activa"}
              </button>
              <button className="btn-ghost" onClick={handlePoke}>
                ⚡ Reaccionar
              </button>
            </div>

            <p style={{ fontSize: 11, color: "var(--text-muted)", lineHeight: 1.4 }}>
              Demo pública segura: sin exposición de API keys ni código backend privado. Arrastra o haz clic en la mascota.
            </p>
          </div>
        </div>
      </aside>

      {/* Panel Central: Chat Terminal */}
      <main className="hud-panel">
        <div className="hud-header">
          <span>⚗️ Terminal de Experimentos</span>
          <button className="btn-ghost" onClick={() => setShowCodeBox((v) => !v)}>
            {showCodeBox ? "Ocultar Código" : "📋 Pegar Código / Apunte"}
          </button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
          {messages.map((m, idx) => (
            <div
              key={idx}
              style={{
                alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                maxWidth: "84%",
                padding: "10px 14px",
                borderRadius: 12,
                fontSize: 13.5,
                lineHeight: 1.5,
                background:
                  m.role === "user"
                    ? "linear-gradient(135deg, rgba(220,38,38,0.28), rgba(249,115,22,0.2))"
                    : "var(--bg-elevated)",
                border:
                  m.role === "user"
                    ? "1px solid rgba(249, 115, 22, 0.45)"
                    : "1px solid rgba(255, 255, 255, 0.08)",
              }}
            >
              {m.role === "assistant" ? (
                <ChatMarkdown content={m.content} />
              ) : (
                <div style={{ whiteSpace: "pre-wrap" }}>{m.content}</div>
              )}
            </div>
          ))}
        </div>

        <div className="quick-prompts-bar">
          {QUICK_PROMPTS.map((q) => (
            <button key={q} className="quick-prompt-btn" onClick={() => sendMessage(q)} disabled={loading}>
              {q}
            </button>
          ))}
          <button
            type="button"
            className="chip-mini"
            onClick={() =>
              runVoiceDemoChip("¡Qué tal! El laboratorio está listo y mis sistemas corren al cien por ciento.", "smile")
            }
          >
            😊 Demo Lip-Sync (Smile)
          </button>
          <button
            type="button"
            className="chip-mini"
            onClick={() =>
              runVoiceDemoChip("Por supuesto que el cálculo da exacto, soy Agnes Tachyon.", "smug")
            }
          >
            😏 Demo Lip-Sync (Smug)
          </button>
          <button
            type="button"
            className="chip-mini"
            onClick={() =>
              runVoiceDemoChip("¡Vaya! Ese resultado superó todas las métricas esperadas.", "surprised")
            }
          >
            😮 Demo Lip-Sync (Sorpresa)
          </button>
        </div>

        {showCodeBox && (
          <div style={{ padding: "8px 14px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
            <textarea
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Pega aquí código fuente o texto para analizar..."
              rows={4}
              style={{
                width: "100%",
                background: "#0a0a10",
                color: "#f4f4f6",
                border: "1px solid var(--border-hud)",
                borderRadius: 8,
                padding: 8,
                fontFamily: "monospace",
                fontSize: 12,
              }}
            />
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          style={{ display: "flex", gap: 8, padding: 14, borderTop: "1px solid rgba(239,68,68,0.25)" }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Escribe tu consulta para Tachyon-Neko..."
            disabled={loading}
            style={{
              flex: 1,
              background: "#0a0a10",
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.16)",
              borderRadius: 8,
              padding: "9px 12px",
              fontSize: 13.5,
            }}
          />
          <button type="submit" className="btn-hud" disabled={loading}>
            {loading ? "Procesando..." : "Enviar"}
          </button>
        </form>
      </main>

      {/* Panel Derecho: Sandbox de Herramientas */}
      <aside className="hud-panel">
        <div className="hud-header">
          <span>🧪 Sandbox de Herramientas</span>
          {notes.length > 0 && (
            <button className="btn-ghost" onClick={() => setNotes([])}>
              Limpiar
            </button>
          )}
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 14 }}>
          <section>
            <div className="sandbox-section-header">
              <h3 style={{ fontSize: 12, color: "var(--orange)" }}>
                📁 Notas Virtuales (localStorage)
              </h3>
              {notes.length > 0 && (
                <div className="sandbox-actions">
                  <button
                    type="button"
                    className="btn-compact"
                    onClick={() =>
                      copyToClipboard(
                        notes.map((n) => `[${n.fecha}] ${n.titulo}\n${n.contenido}`).join("\n\n"),
                        "notes"
                      )
                    }
                  >
                    {copiedTarget === "notes" ? "✓ Copiado" : "📋 Copiar"}
                  </button>
                  <button type="button" className="btn-compact" onClick={() => setNotes([])}>
                    🗑️ Limpiar
                  </button>
                </div>
              )}
            </div>
            {notes.length === 0 ? (
              <p style={{ fontSize: 12, color: "var(--text-muted)" }}>
                Aún no hay notas. Pídele a Tachyon-Neko que cree una.
              </p>
            ) : (
              notes.map((n) => (
                <div
                  key={n.id}
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid rgba(239,68,68,0.25)",
                    borderRadius: 8,
                    padding: 10,
                    marginBottom: 8,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700 }}>
                    <span>{n.titulo}</span>
                    <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>{n.fecha}</span>
                  </div>
                  <pre style={{ marginTop: 6, fontSize: 11.5, whiteSpace: "pre-wrap", color: "#d1d5db" }}>
                    {n.contenido}
                  </pre>
                </div>
              ))
            )}
          </section>

          {analysisLog && (
            <section>
              <div className="sandbox-section-header">
                <h3 style={{ fontSize: 12, color: "var(--crimson-bright)" }}>
                  🔍 Último Análisis ({analysisLog.lineas} líneas · {analysisLog.caracteres} chars)
                </h3>
                <div className="sandbox-actions">
                  <button
                    type="button"
                    className="btn-compact"
                    onClick={() => copyToClipboard(analysisLog.extracto, "analysis")}
                  >
                    {copiedTarget === "analysis" ? "✓ Copiado" : "📋 Copiar"}
                  </button>
                  <button type="button" className="btn-compact" onClick={() => setAnalysisLog(null)}>
                    🗑️ Limpiar
                  </button>
                </div>
              </div>
              <pre
                style={{
                  background: "#0a0a10",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 8,
                  padding: 8,
                  fontSize: 11,
                  whiteSpace: "pre-wrap",
                  color: "#fca5a5",
                }}
              >
                {analysisLog.extracto}
              </pre>
            </section>
          )}

          {searchPreviews.length > 0 && (
            <section>
              <h3 style={{ fontSize: 12, color: "var(--orange)", marginBottom: 6 }}>
                🌐 Enlaces Seguros de Búsqueda
              </h3>
              {searchPreviews.map((s) => (
                <a
                  key={s.id}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "block",
                    padding: "8px 10px",
                    marginBottom: 6,
                    borderRadius: 8,
                    background: "var(--bg-elevated)",
                    border: "1px solid rgba(249,115,22,0.3)",
                    color: "#fed7aa",
                    fontSize: 12,
                    textDecoration: "none",
                  }}
                >
                  🔎 Buscar: {s.query} ↗
                </a>
              ))}
            </section>
          )}
        </div>
      </aside>
    </div>
    </>
  );
}
