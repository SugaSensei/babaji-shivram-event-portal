import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

const router = Router();
const loginSchema = z.object({
  username: z.string().trim().min(3).max(64),
  password: z.string().min(6).max(128),
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

router.post("/login", loginLimiter, async (request, response, next) => {
  try {
    const credentials = loginSchema.parse(request.body);
    const user = await prisma.user.findUnique({
      where: { username: credentials.username },
    });

    if (!user || !(await bcrypt.compare(credentials.password, user.passwordHash))) {
      return response.status(401).json({ message: "Invalid username or password" });
    }

    const previousSessionId = user.activeSessionId;
    const sid = randomUUID();
    await prisma.user.update({
      where: { id: user.id },
      data: { activeSessionId: sid },
    });

    const io = request.app.get("io");
    if (previousSessionId) {
      io.to(`session:${previousSessionId}`).emit("force_logout", {
        message: "You have logged in from another browser.",
      });
      io.in(`session:${previousSessionId}`).disconnectSockets(true);
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role, sid },
      process.env.JWT_SECRET,
      { expiresIn: "8h" },
    );

    response.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
