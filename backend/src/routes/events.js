import { Router } from "express";
import multer from "multer";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import {
  isValidTimezone,
  publishDateTimeToUtc,
  formatEvent,
} from "../lib/time.js";

const router = Router();
const upload = multer({
  storage: multer.diskStorage({
    destination: (_request, _file, callback) => callback(null, "uploads"),
    filename: (_request, file, callback) =>
      callback(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  fileFilter: (_request, file, callback) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    callback(null, allowed.includes(file.mimetype));
  },
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
});
const eventSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(10).max(5000),
  categoryId: z.string().cuid(),
  publishDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  publishTime: z.string().regex(/^\d{2}:\d{2}$/),
  timezone: z.string().min(1),
});

router.get("/", async (request, response, next) => {
  try {
    const timezone = request.query.timezone || "UTC";
    if (!isValidTimezone(timezone)) {
      return response.status(400).json({ message: "Invalid timezone" });
    }

    const events = await prisma.event.findMany({
      where: { publishAt: { lte: new Date() }, deletedAt: null },
      include: {
        category: true,
        media: true,
      },
      orderBy: { publishAt: "desc" },
    });

    response.json({
      timezone,
      events: events.map((event) => formatEvent(event, timezone)),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/", requireAuth, upload.array("photos", 10), async (request, response, next) => {
  const uploadedFiles = request.files ?? [];

  try {
    const input = eventSchema.parse(request.body);
    if (!isValidTimezone(input.timezone)) {
      return response.status(400).json({ message: "Invalid timezone" });
    }

    const publishAt = publishDateTimeToUtc(input);
    const category = await prisma.category.findUnique({
      where: { id: input.categoryId },
    });
    if (!category) {
      return response.status(400).json({ message: "Category not found" });
    }

    const event = await prisma.event.create({
      data: {
        title: input.title,
        description: input.description,
        categoryId: input.categoryId,
        createdById: request.user.id,
        publishAt,
        timezone: input.timezone,
        media: {
          create: uploadedFiles.map((file) => ({
            filePath: `/uploads/${file.filename}`,
            mimeType: file.mimetype,
            size: file.size,
          })),
        },
      },
      include: { media: true },
    });

    response.status(201).json(event);
  } catch (error) {
    await Promise.all(
      uploadedFiles.map((file) =>
        fs.unlink(file.path).catch(() => undefined),
      ),
    );
    next(error);
  }
});

router.get("/admin", requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const timezone = request.query.timezone || "UTC";
    if (!isValidTimezone(timezone)) {
      return response.status(400).json({ message: "Invalid timezone" });
    }

    const filter = request.query.status;
    const where = {};
    if (filter === "published") {
      where.publishAt = { lte: new Date() };
      where.deletedAt = null;
    } else if (filter === "waiting") {
      where.publishAt = { gt: new Date() };
      where.deletedAt = null;
    } else if (filter === "deleted") {
      where.deletedAt = { not: null };
    }

    const events = await prisma.event.findMany({
      where,
      include: {
        category: true,
        createdBy: { select: { id: true, username: true, role: true } },
        media: true,
      },
      orderBy: { createdAt: "desc" },
    });

    response.json({
      timezone,
      events: events.map((event) => formatEvent(event, timezone)),
    });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const event = await prisma.event.findUnique({
      where: { id: request.params.id },
      include: { media: true },
    });
    if (!event) {
      return response.status(404).json({ message: "Event not found" });
    }

    if (request.query.permanent === "true") {
      await prisma.event.delete({ where: { id: event.id } });
      await Promise.all(
        event.media.map((media) =>
          fs.unlink(path.resolve(media.filePath.replace(/^\/uploads\//, "uploads/")))
            .catch(() => undefined),
        ),
      );
      return response.json({ message: "Event permanently deleted" });
    }

    await prisma.event.update({
      where: { id: event.id },
      data: { deletedAt: new Date() },
    });
    response.json({ message: "Event temporarily deleted" });
  } catch (error) {
    next(error);
  }
});

router.patch("/:id/restore", requireAuth, requireAdmin, async (request, response, next) => {
  try {
    await prisma.event.update({
      where: { id: request.params.id },
      data: { deletedAt: null },
    });
    response.json({ message: "Event restored" });
  } catch (error) {
    next(error);
  }
});

export default router;
