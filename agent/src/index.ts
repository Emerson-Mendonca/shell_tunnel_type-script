import WebSocket from "ws";

const SERVER = "ws://localhost:8080";

function startAgent() {
  const ws = new WebSocket(SERVER);

  ws.on("open", () => {
    console.log("Agent connected to server");
    setInterval(() => {
      ws.send(JSON.stringify({ type: "heartbeat", ts: Date.now() }));
    }, 5000);
  });

  ws.on("message", (msg) => {
    console.log("Received from server:", msg.toString());
  });

  ws.on("close", () => {
    console.log("Disconnected, retrying...");
    setTimeout(startAgent, 3000);
  });
}

startAgent();
