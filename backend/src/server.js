import "dotenv/config";
import http from "node:http";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { createApp } from "./app.js";
import { prisma } from "./lib/prisma.js";

const app = createApp();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  },
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: payload.userId } });

    if (!user || user.activeSessionId !== payload.sid) {
      return next(new Error("Session is no longer active"));
    }

    socket.data.user = user;
    socket.data.sid = payload.sid;
    next();
  } catch {
    next(new Error("Authentication failed"));
  }
});

io.on("connection", (socket) => {
  socket.join(`session:${socket.data.sid}`);
});

app.set("io", io);

const port = Number(process.env.PORT || 4000);
server.listen(port, () => {
  console.log(`Event portal API listening on http://localhost:${port}`);
});

const shutdown = async () => {
  await io.close();
  await prisma.$disconnect();
  server.close(() => process.exit(0));
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
