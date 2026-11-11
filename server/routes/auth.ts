import { Router } from "express";
import passport from "passport";
import { Strategy as GitHubStrategy } from "passport-github2";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { db } from "../db";
import { developers } from "@shared/schema";
import { eq, or } from "drizzle-orm";
import { authRateLimit, oauthRateLimit } from "../lib/rate-limit";
import { securityLog, requestIp } from "../lib/security-log";

const router = Router();

export type AuthUser = {
  id: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  role: string;
  provider: string | null;
  githubLogin: string | null;
  isDemoUser: boolean;
};

// ── Passport serialization ────────────────────────────────────────────────────

passport.serializeUser((user: any, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id: string, done) => {
  try {
    const [user] = await db
      .select()
      .from(developers)
      .where(eq(developers.id, id))
      .limit(1);
    done(null, user ?? null);
  } catch (err) {
    done(err);
  }
});

// ── GitHub Strategy ───────────────────────────────────────────────────────────

const GITHUB_ID     = process.env.GITHUB_CLIENT_ID;
const GITHUB_SECRET = process.env.GITHUB_CLIENT_SECRET;
const BASE_URL      = process.env.APP_BASE_URL ?? "https://clawdbhai.com";

if (GITHUB_ID && GITHUB_SECRET) {
  passport.use(
    new GitHubStrategy(
      {
        clientID: GITHUB_ID,
        clientSecret: GITHUB_SECRET,
        callbackURL: `${BASE_URL}/auth/github/callback`,
        scope: ["user:email"],
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value ?? null;
          const avatarUrl = profile.photos?.[0]?.value ?? null;

          // Find by githubId first, then email
          const existing = await db
            .select()
            .from(developers)
            .where(
              email
                ? or(eq(developers.githubId, profile.id), eq(developers.email, email))
                : eq(developers.githubId, profile.id)
            )
            .limit(1);

          if (existing[0]) {
            const [updated] = await db
              .update(developers)
              .set({
                githubId: profile.id,
                githubLogin: profile.username ?? null,
                githubAvatar: avatarUrl,
                avatarUrl: avatarUrl ?? existing[0].avatarUrl,
                name: existing[0].name ?? profile.displayName ?? profile.username ?? null,
                provider: existing[0].provider ?? "github",
              })
              .where(eq(developers.id, existing[0].id))
              .returning();
            return done(null, updated);
          }

          const [created] = await db
            .insert(developers)
            .values({
              githubId: profile.id,
              githubLogin: profile.username ?? null,
              githubAvatar: avatarUrl,
              avatarUrl,
              name: profile.displayName ?? profile.username ?? null,
              email,
              provider: "github",
              role: "user",
            })
            .returning();
          done(null, created);
        } catch (err) {
          done(err as Error);
        }
      }
    )
  );
}

// ── Google Strategy ───────────────────────────────────────────────────────────

const GOOGLE_ID     = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_SECRET = process.env.GOOGLE_CLIENT_SECRET;

if (GOOGLE_ID && GOOGLE_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_ID,
        clientSecret: GOOGLE_SECRET,
        callbackURL: `${BASE_URL}/auth/google/callback`,
        scope: ["profile", "email"],
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value ?? null;
          const avatarUrl = profile.photos?.[0]?.value ?? null;

          const existing = await db
            .select()
            .from(developers)
            .where(
              email
                ? or(eq(developers.googleId, profile.id), eq(developers.email, email))
                : eq(developers.googleId, profile.id)
            )
            .limit(1);

          if (existing[0]) {
            const [updated] = await db
              .update(developers)
              .set({
                googleId: profile.id,
                avatarUrl: avatarUrl ?? existing[0].avatarUrl,
                name: existing[0].name ?? profile.displayName ?? null,
                provider: existing[0].provider ?? "google",
              })
              .where(eq(developers.id, existing[0].id))
              .returning();
            return done(null, updated);
          }

          const [created] = await db
            .insert(developers)
            .values({
              googleId: profile.id,
              avatarUrl,
              name: profile.displayName ?? null,
              email,
              provider: "google",
              role: "user",
            })
            .returning();
          done(null, created);
        } catch (err) {
          done(err as Error);
        }
      }
    )
  );
}

// ── Redirect safety ───────────────────────────────────────────────────────────

function safeReturnTo(url: unknown): string {
  if (typeof url !== "string") return "/dashboard";
  if (url.startsWith("//")) return "/dashboard";
  if (url.includes("://")) return "/dashboard";
  if (!url.startsWith("/")) return "/dashboard";
  return url;
}

// ── Routes ────────────────────────────────────────────────────────────────────

// GET /auth/me — current session user
router.get("/me", (req, res) => {
  if (!req.user) return res.json(null);
  const u = req.user as any;
  const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@clawdbhai.com";
  res.json({
    id: u.id,
    name: u.name,
    email: u.email,
    avatarUrl: u.avatarUrl ?? u.githubAvatar,
    role: u.role,
    provider: u.provider,
    githubLogin: u.githubLogin,
    isDemoUser: typeof u.email === "string" && u.email.toLowerCase() === DEMO_EMAIL.toLowerCase(),
  } satisfies AuthUser);
});

// POST /auth/demo — login as demo account, requires email + password
// Rate-limited: 10 attempts per IP per 15 minutes
router.post("/demo", authRateLimit, async (req, res) => {
  const DEMO_EMAIL    = process.env.DEMO_EMAIL    ?? "demo@clawdbhai.com";
  const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "";

  if (!DEMO_PASSWORD) {
    return res.status(503).json({ error: "Demo login is not configured on this server." });
  }

  const { email, password } = req.body as { email?: string; password?: string };

  if (!email || !password || typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ error: "Email and password are required." });
  }

  securityLog("auth.demo_attempt", { ip: requestIp(req), email: email.trim().toLowerCase() });

  if (email.trim().toLowerCase() !== DEMO_EMAIL.toLowerCase()) {
    securityLog("auth.demo_fail", { ip: requestIp(req), reason: "email_mismatch" });
    return res.status(401).json({ error: "Invalid demo credentials." });
  }
  if (password !== DEMO_PASSWORD) {
    securityLog("auth.demo_fail", { ip: requestIp(req), reason: "password_mismatch" });
    return res.status(401).json({ error: "Invalid demo credentials." });
  }

  try {
    const [user] = await db
      .select()
      .from(developers)
      .where(eq(developers.email, DEMO_EMAIL))
      .limit(1);
    if (!user) return res.status(404).json({ error: "Demo user not found." });

    req.login(user, (err) => {
      if (err) return res.status(500).json({ error: "Login failed" });
      securityLog("auth.demo_success", { ip: requestIp(req), userId: user.id });
      res.json({
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        role: user.role,
        provider: user.provider,
        githubLogin: user.githubLogin,
        isDemoUser: true,
      } satisfies AuthUser);
    });
  } catch {
    res.status(500).json({ error: "Login failed" });
  }
});

// POST /auth/logout
router.post("/logout", (req, res) => {
  req.logout(() => {
    req.session.destroy(() => {
      res.clearCookie("connect.sid");
      res.json({ ok: true });
    });
  });
});

// ── GitHub OAuth flow ─────────────────────────────────────────────────────────

router.get(
  "/github",
  oauthRateLimit,
  (req, res, next) => {
    if (!GITHUB_ID) return res.redirect("/login?error=github_not_configured");
    securityLog("auth.oauth_start", { provider: "github", ip: requestIp(req) });
    next();
  },
  passport.authenticate("github", { scope: ["user:email"] })
);

router.get(
  "/github/callback",
  passport.authenticate("github", { failureRedirect: "/login?error=github_failed" }),
  (req, res) => {
    res.redirect(safeReturnTo((req.session as any).returnTo));
  }
);

// ── Google OAuth flow ─────────────────────────────────────────────────────────

router.get(
  "/google",
  (req, res, next) => {
    if (!GOOGLE_ID) return res.redirect("/login?error=google_not_configured");
    next();
  },
  passport.authenticate("google", { scope: ["profile", "email"] })
);

router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: "/login?error=google_failed" }),
  (req, res) => {
    res.redirect(safeReturnTo((req.session as any).returnTo));
  }
);

export { passport };
export default router;
