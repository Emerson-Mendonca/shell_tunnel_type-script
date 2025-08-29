// agent/src/index.ts

import WebSocket from "ws";
import { handleTcp } from "./tcpHandler";

const SERVER = "ws://localhost:8080";

// Map para multi-stream TCP
const activeStreams = new Map<string, any>();

function startAgent() {
  const ws = new WebSocket(SERVER);

  ws.on("open", () => {
    console.log("Agent connected to server");

    // Heartbeat
    setInterval(() => {
      ws.send(JSON.stringify({ type: "heartbeat", ts: Date.now() }));
    }, 5000);
  });

  ws.on("message", (raw) => {
    const msg = JSON.parse(raw.toString());

    // Se for TCP, delega para o handler
    if (msg.type === "open-tcp" || msg.type === "data" || msg.type === "close") {
      handleTcp(ws, msg, activeStreams);
    } else {
      console.log("Received from server:", msg);
    }
  });

  ws.on("close", () => {
    console.log("Disconnected, retrying...");
    setTimeout(startAgent, 3000);
  });
}

startAgent();
