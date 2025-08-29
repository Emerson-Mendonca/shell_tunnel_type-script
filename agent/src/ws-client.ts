import WebSocket from "ws";
import net from "net";
import { v4 as uuidv4 } from "uuid";

interface WSMessage {
  type: "welcome" | "heartbeat" | "open-tcp" | "data" | "close";
  sshid?: string;
  streamId?: string;
  host?: string;
  port?: number;
  payload?: string;
}

// Map: streamId -> socket local TCP
const streams = new Map<string, net.Socket>();

export const startWSClient = (sshid: string, gatewayUrl: string = "ws://localhost:8080") => {
  let ws: WebSocket;

  const connect = () => {
    ws = new WebSocket(gatewayUrl);

    ws.on("open", () => {
      console.log("Agent conectado ao Gateway");

      // Envia heartbeat inicial
      ws.send(JSON.stringify({ type: "heartbeat", sshid }));
    });

    ws.on("message", (msg) => {
      const data: WSMessage = JSON.parse(msg.toString());

      if (data.type === "welcome") {
        console.log(`Conexão confirmada pelo gateway: ${data.sshid}`);
      }

      // Gateway solicita abrir TCP local
      if (data.type === "open-tcp" && data.streamId && data.host && data.port) {
        const socket = net.connect({ host: data.host, port: data.port }, () => {
          console.log(`TCP local aberto para stream ${data.streamId}`);
        });

        socket.on("data", (chunk) => {
          ws.send(JSON.stringify({
            type: "data",
            streamId: data.streamId,
            payload: chunk.toString("base64"),
            sshid
          }));
        });

        socket.on("close", () => {
          ws.send(JSON.stringify({ type: "close", streamId: data.streamId, sshid }));
          streams.delete(data.streamId!);
        });

        streams.set(data.streamId, socket);
      }

      // Dados vindos do gateway
      if (data.type === "data" && data.streamId) {
        const socket = streams.get(data.streamId);
        if (socket) {
          socket.write(Buffer.from(data.payload!, "base64"));
        }
      }

      // Fechamento solicitado pelo gateway
      if (data.type === "close" && data.streamId) {
        const socket = streams.get(data.streamId);
        socket?.destroy();
        streams.delete(data.streamId);
      }
    });

    ws.on("close", () => {
      console.log("Conexão WS perdida. Tentando reconectar em 3s...");
      setTimeout(connect, 3000);
    });

    ws.on("error", (err) => {
      console.error("Erro WS:", err.message);
      ws.close();
    });
  };

  connect();
};
