import net from "net";
import WebSocket from "ws";

export function startTcpProxy(ws: WebSocket, sshid: string) {
  const server = net.createServer((socket) => {
    const streamId = `${Date.now()}-${Math.random()}`;

    // 1. Solicita ao agente abrir conexão TCP local
    ws.send(JSON.stringify({
      type: "open-tcp",
      streamId,
      host: "127.0.0.1",
      port: 22, // teste: SSH local no device
    }));

    // 2. Dados cliente → WS
    socket.on("data", (data) => {
      ws.send(JSON.stringify({
        type: "data",
        streamId,
        payload: data.toString("base64"),
      }));
    });

    // 3. Cliente fechou
    socket.on("close", () => {
      ws.send(JSON.stringify({ type: "close", streamId }));
    });

    // 4. WS → Cliente (escuta no index.ts)
    ws.on("message", (msg) => {
      const parsed = JSON.parse(msg.toString());
      if (parsed.streamId === streamId && parsed.type === "data") {
        socket.write(Buffer.from(parsed.payload, "base64"));
      }
    });
  });

  server.listen(9000, () => {
    console.log(`TCP proxy listening on localhost:9000 → device ${sshid}`);
  });
}
