// gateway/src/proxy.ts
import net from "net";
import WebSocket from "ws";

interface WSMessage {
  type: string;
  streamId: string;
  host?: string;
  port?: number;
  payload?: string;
}

// Map de sshid → streamId → socket
const deviceStreams = new Map<string, Map<string, net.Socket>>();

export function startTcpProxy(ws: WebSocket, sshid: string) {
  if (!deviceStreams.has(sshid)) deviceStreams.set(sshid, new Map());
  const streams = deviceStreams.get(sshid)!;

  const server = net.createServer((socket) => {
    const streamId = `${Date.now()}-${Math.random()}`;

    // 1. Solicita ao agente abrir conexão TCP local
    ws.send(JSON.stringify({
      type: "open-tcp",
      streamId,
      host: "127.0.0.1",
      port: 22, // SSH local do device
    }));

    streams.set(streamId, socket);

    // 2. Dados do cliente → WS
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
      streams.delete(streamId);
    });

    // 4. WS → Cliente
    ws.on("message", (msg) => {
      const parsed = JSON.parse(msg.toString());
      if (parsed.streamId === streamId && parsed.type === "tcp-ready") {
        socket.resume(); // libera o socket quando o Agent confirma
      } else if (parsed.streamId === streamId && parsed.type === "data") {
        socket.write(Buffer.from(parsed.payload, "base64"));
      }
    });
  });

  server.listen(9000, () => {
    console.log(`TCP proxy listening on localhost:9000 → device ${sshid}`);
  });
}
