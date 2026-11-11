import { Router } from "express";
import { storage } from "../storage";

const router = Router();

function requireAuth(req: any, res: any, next: any) {
  if (!req.user) return res.status(401).json({ error: "Not authenticated" });
  next();
}

/** GET /api/notifications — list recent notifications for the user */
router.get("/", requireAuth, async (req: any, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit as string, 10) || 30, 1), 100);
    const items = await storage.getNotifications(req.user.id, limit);
    res.json(items);
  } catch {
    res.status(500).json({ error: "Failed to load notifications" });
  }
});

/** GET /api/notifications/unread-count — count of unread notifications */
router.get("/unread-count", requireAuth, async (req: any, res) => {
  try {
    const count = await storage.getUnreadCount(req.user.id);
    res.json({ count });
  } catch {
    res.status(500).json({ error: "Failed to count notifications" });
  }
});

/** POST /api/notifications/:id/read — mark a single notification as read */
router.post("/:id/read", requireAuth, async (req: any, res) => {
  try {
    await storage.markRead(req.params.id);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to mark notification as read" });
  }
});

/** POST /api/notifications/read-all — mark all notifications as read */
router.post("/read-all", requireAuth, async (req: any, res) => {
  try {
    await storage.markAllRead(req.user.id);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Failed to mark all as read" });
  }
});

export default router;
