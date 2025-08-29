// gateway/src/index.ts

import { WebSocketServer, WebSocket } from "ws";
import { v4 as uuid } from "uuid";
import { PrismaClient } from "@prisma/client";
import { startTcpProxy } from "./proxy";

const prisma = new PrismaClient();

interface Device {
  id: string;
  ws: WebSocket;
}

const devices = new Map<string, Device>();
const wss = new WebSocketServer({ port: 8080 });

wss.on("connection", async (ws) => {
  const sshid = uuid();

  // cria registro no banco
  const dbDevice = await prisma.device.upsert({
    where: { sshid },
    update: { status: "online" },
    create: {
      sshid,
      tenant: "default",
      status: "online",
    },
  });

  const device: Device = { id: dbDevice.sshid, ws };
  devices.set(dbDevice.sshid, device);

  console.log(`Device connected: ${dbDevice.sshid}`);

  // Inicia TCP Proxy para este device
  startTcpProxy(ws, dbDevice.sshid);

  ws.on("message", async (msg) => {
    console.log(`Received from ${dbDevice.sshid}: ${msg}`);
    await prisma.device.update({
      where: { sshid: dbDevice.sshid },
      data: { status: "online" },
    });
  });

  ws.on("close", async () => {
    console.log(`Device disconnected: ${dbDevice.sshid}`);
    devices.delete(dbDevice.sshid);
    await prisma.device.update({
      where: { sshid: dbDevice.sshid },
      data: { status: "offline" },
    });
  });

  // Confirma conexão para o agente
  ws.send(JSON.stringify({ type: "welcome", id: dbDevice.sshid }));
});

console.log("Gateway WS listening on ws://localhost:8080");
