import net from "net";
import WebSocket from "ws";

export function handleTcp(ws: WebSocket, msg: any) {
  if (msg.type === "open-tcp") {
    const socket = net.createConnection(
      { host: msg.host, port: msg.port },
      () => console.log(`TCP stream ${msg.streamId} opened`)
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
    });

    // WS → Device
    ws.on("message", (raw) => {
      const parsed = JSON.parse(raw.toString());
      if (parsed.streamId === msg.streamId && parsed.type === "data") {
        socket.write(Buffer.from(parsed.payload, "base64"));
      } else if (parsed.streamId === msg.streamId && parsed.type === "close") {
        socket.end();
      }
    });
  }
}
