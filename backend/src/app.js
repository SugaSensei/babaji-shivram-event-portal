import "dotenv/config";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import path from "node:path";
import authRoutes from "./routes/auth.js";
import categoryRoutes from "./routes/categories.js";
import eventRoutes from "./routes/events.js";

export const createApp = () => {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use("/uploads", express.static(path.resolve("uploads")));

  app.get("/api/health", (_request, response) => response.json({ ok: true }));
  app.use("/api/auth", authRoutes);
  app.use("/api/categories", categoryRoutes);
  app.use("/api/events", eventRoutes);

  app.use((error, _request, response, next) => {
    void next;
    if (error.name === "ZodError") {
      return response.status(400).json({
        message: "Validation failed",
        issues: error.issues,
      });
    }
    if (error.code === "P2002") {
      return response.status(409).json({ message: "Duplicate category name" });
    }
    if (error.code === "LIMIT_FILE_SIZE") {
      return response.status(400).json({ message: "Photos must be 5 MB or smaller" });
    }
    if (error.code === "LIMIT_FILE_COUNT") {
      return response.status(400).json({ message: "A maximum of 10 photos is allowed" });
    }
    console.error(error);
    response.status(500).json({ message: "Internal server error" });
  });

  return app;
};
