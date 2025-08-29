// agent/src/tcpHandler.ts

import net from "net";
import WebSocket from "ws";

interface TcpStreams {
  [streamId: string]: net.Socket;
}

// ws → socket local por stream
export function handleTcp(ws: WebSocket, msg: any, streams: Map<string, net.Socket>) {
  if (msg.type === "open-tcp" && msg.streamId && msg.host && msg.port) {
    if (streams.has(msg.streamId)) return;

    const socket = net.createConnection(
      { host: msg.host, port: msg.port },
      () => {
        console.log(`TCP stream ${msg.streamId} opened`);

        // Confirma para o Gateway que o TCP está pronto
        ws.send(JSON.stringify({
          type: "tcp-ready",
          streamId: msg.streamId
        }));
      }
    );

    // Device → WS
    socket.on("data", (data) => {
      ws.send(JSON.stringify({
        type: "data",
        streamId: msg.streamId,
        payload: data.toString("base64"),
      }));
    });

    // Device close → WS
    socket.on("close", () => {
      ws.send(JSON.stringify({ type: "close", streamId: msg.streamId }));
      streams.delete(msg.streamId);
    });

    streams.set(msg.streamId, socket);
  }

  // WS → Device
  if ((msg.type === "data" || msg.type === "close") && msg.streamId) {
    const socket = streams.get(msg.streamId);
    if (!socket) return;

    if (msg.type === "data") {
      socket.write(Buffer.from(msg.payload, "base64"));
    } else if (msg.type === "close") {
      socket.end();
      streams.delete(msg.streamId);
    }
  }
}
