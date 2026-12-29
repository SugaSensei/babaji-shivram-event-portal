import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();
const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  parentId: z.string().cuid().nullable().optional(),
});

const buildTree = (categories) => {
  const byId = new Map(
    categories.map((category) => [category.id, { ...category, children: [] }]),
  );
  const tree = [];

  for (const category of byId.values()) {
    if (category.parentId && byId.has(category.parentId)) {
      byId.get(category.parentId).children.push(category);
    } else {
      tree.push(category);
    }
  }

  return tree;
};

router.get("/", requireAuth, async (_request, response, next) => {
  try {
    const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
    response.json({ categories: buildTree(categories) });
  } catch (error) {
    next(error);
  }
});

router.post("/", requireAuth, requireAdmin, async (request, response, next) => {
  try {
    const input = categorySchema.parse(request.body);

    if (input.parentId) {
      const parent = await prisma.category.findUnique({
        where: { id: input.parentId },
      });
      if (!parent) {
        return response.status(400).json({ message: "Parent category not found" });
      }
    }

    const category = await prisma.category.create({ data: input });
    response.status(201).json(category);
  } catch (error) {
    next(error);
  }
});

export default router;
