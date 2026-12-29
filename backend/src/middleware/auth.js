import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";

export const requireAuth = async (request, response, next) => {
  try {
    const authorization = request.headers.authorization;
    const token = authorization?.startsWith("Bearer ")
      ? authorization.slice(7)
      : null;

    if (!token) {
      return response.status(401).json({ message: "Authentication required" });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: payload.userId } });

    if (!user || user.activeSessionId !== payload.sid) {
      return response
        .status(401)
        .json({ message: "Your session has ended because another browser logged in" });
    }

    request.user = user;
    next();
  } catch {
    response.status(401).json({ message: "Invalid or expired session" });
  }
};

export const requireAdmin = (request, response, next) => {
  if (request.user.role !== "ADMIN") {
    return response.status(403).json({ message: "Administrator access required" });
  }
  next();
};
