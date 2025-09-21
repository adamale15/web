"use client";

import React, { useRef, useState } from "react";

type Msg =
  | { type: "ready" }
  | { type: "final_stt"; text: string } // echoes what you typed
  | { type: "persona_say"; who: string; text: string } // assistant reply
  | { type: "info"; message: string }
  | { type: "error"; message: string };

function speak(text: string) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0;
    u.pitch = 1.0;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {}
}

export default function TherapyChat() {
  const [connected, setConnected] = useState(false);
  const [input, setInput] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  function add(line: string) {
    setLog((prev) => [
      ...prev.slice(-300),
      `[${new Date().toLocaleTimeString()}] ${line}`,
    ]);
  }

  function connect() {
    if (connected) return;
    const url = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8080";
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      add("Connected to server");
    };
    ws.onclose = () => {
      setConnected(false);
      add("Disconnected");
    };
    ws.onerror = () => add("WebSocket error");

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as Msg;
        if (msg.type === "ready") add("Server ready");
        if (msg.type === "final_stt") add(`You: ${msg.text}`);
        if (msg.type === "persona_say") {
          add(`THERA: ${msg.text}`);
          speak(msg.text);
        }
        if (msg.type === "info") add(msg.message);
        if (msg.type === "error") add(`ERROR: ${msg.message}`);
      } catch {
        // ignore non-JSON frames
      }
    };
  }

  function disconnect() {
    wsRef.current?.close();
  }

  function sendText() {
    if (!wsRef.current || wsRef.current.readyState !== 1) return;
    const txt = input.trim();
    if (!txt) return;
    wsRef.current.send(JSON.stringify({ type: "text_input", text: txt }));
    setInput("");
  }

  function resetMemory() {
    wsRef.current?.send(JSON.stringify({ type: "reset" }));
  }

  return (
    <main className="min-h-screen p-6 space-y-3">
      <h1 className="text-2xl font-semibold">Therapy AI (Local, Typed)</h1>

      <div className="flex gap-2">
        <button
          onClick={connect}
          disabled={connected}
          className="px-3 py-2 bg-black text-white rounded disabled:opacity-50"
        >
          Connect
        </button>
        <button
          onClick={disconnect}
          disabled={!connected}
          className="px-3 py-2 border rounded"
        >
          Disconnect
        </button>
        <button
          onClick={resetMemory}
          disabled={!connected}
          className="px-3 py-2 border rounded"
        >
          Reset Memory
        </button>
      </div>

      <div className="flex gap-2">
        <input
          className="border p-2 flex-1"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Share what's on your mind…"
          onKeyDown={(e) => {
            if (e.key === "Enter") sendText();
          }}
        />
        <button
          onClick={sendText}
          disabled={!connected}
          className="px-3 py-2 bg-blue-600 text-white rounded"
        >
          Send
        </button>
      </div>

      <textarea
        readOnly
        value={log.join("\n")}
        className="w-full max-w-2xl h-96 p-3 border rounded font-mono text-sm"
      />

      <p className="text-xs text-gray-600">
        Runs on <b>Ollama</b> locally (no API cost). Replies are spoken with
        your browser’s <b>SpeechSynthesis</b>.
      </p>
    </main>
  );
}
