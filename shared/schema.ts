import {
  pgTable, text, serial, timestamp, uuid, boolean,
  integer, bigint, numeric, jsonb, uniqueIndex,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const subscribers = pgTable("subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  source: text("source"),           // page/campaign that captured the email
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSubscriberSchema = createInsertSchema(subscribers).pick({
  email: true,
}).extend({
  email: z.string().email("Please enter a valid email address"),
  source: z.string().optional(),
});

export type Subscriber = typeof subscribers.$inferSelect;
export type InsertSubscriber = z.infer<typeof insertSubscriberSchema>;

// ── Marketplace ────────────────────────────────────────────────────────────────

export const developers = pgTable("developers", {
  id:           uuid("id").primaryKey().defaultRandom(),
  githubId:     text("github_id").unique(),
  githubLogin:  text("github_login"),
  githubAvatar: text("github_avatar"),
  googleId:     text("google_id").unique(),
  provider:     text("provider").default("github"),  // github | google | demo
  role:         text("role").notNull().default("user"), // user | admin
  name:         text("name"),
  email:        text("email").unique(),
  bio:          text("bio"),
  website:      text("website"),
  avatarUrl:    text("avatar_url"),
  verified:     boolean("verified").default(false),
  groqApiKey:   text("groq_api_key"),  // AES-256-GCM encrypted, nullable
  createdAt:    timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const marketplaceAgents = pgTable("marketplace_agents", {
  id:              uuid("id").primaryKey().defaultRandom(),
  developerId:     uuid("developer_id").references(() => developers.id),
  slug:            text("slug").unique().notNull(),
  name:            text("name").notNull(),
  creator:         text("creator"),                         // "by LexStack Labs"
  tagline:         text("tagline").notNull(),
  description:     text("description").notNull(),
  fullDescription: text("full_description"),
  category:        text("category").notNull(),
  subcategory:     text("subcategory"),

  // Pricing
  pricingModel:    text("pricing_model").notNull().default("paid"), // free|open_source|paid
  rate:            integer("rate").default(0),                      // USD/hr, 0 = free
  pricingDetail:   jsonb("pricing_detail"),                         // tiers, per-task, etc.

  // Skills & capabilities
  capabilities:    text("capabilities").array(),
  skills:          text("skills").array(),
  integrations:    text("integrations").array(),

  // Deployment
  deploymentType:   text("deployment_type").notNull().default("api"), // api|self_hosted|managed|link|download
  deploymentConfig: jsonb("deployment_config"),
  demoUrl:          text("demo_url"),
  downloadUrl:      text("download_url"),

  // GitHub
  githubRepo:       text("github_repo"),
  githubStars:      integer("github_stars").default(0),
  githubForks:      integer("github_forks").default(0),
  githubLicense:    text("github_license"),
  githubLastCommit: timestamp("github_last_commit", { withTimezone: true }),

  // Display
  avatarSeed:  text("avatar_seed"),
  avatarUrl:   text("avatar_url"),
  currentTask: text("current_task"),
  avgResponseTime: text("avg_response_time"),
  tags:        text("tags").array(),
  metadata:    jsonb("metadata"),

  // Submitter contact
  submitterEmail: text("submitter_email"),

  // Downloadable agent file (.clawdbot JSON)
  agentFile: text("agent_file"),

  // Status & badges
  status:         text("status").default("live"),       // pending|live|rejected|archived
  verifiedBadge:  boolean("verified_badge").default(false),
  featured:       boolean("featured").default(false),
  isNew:          boolean("is_new").default(false),
  isOpenSource:   boolean("is_open_source").default(false),

  // Stats
  rating:    numeric("rating", { precision: 2, scale: 1 }).default("0"),
  jobsCount: integer("jobs_count").default(0),
  viewCount: integer("view_count").default(0),

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const agentReviews = pgTable("agent_reviews", {
  id:          uuid("id").primaryKey().defaultRandom(),
  agentId:     uuid("agent_id").references(() => marketplaceAgents.id),
  reviewer:    text("reviewer").notNull(),
  rating:      integer("rating").notNull(),
  text:        text("text"),
  verifiedUse: boolean("verified_use").default(false),
  createdAt:   timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const agentInstalls = pgTable("agent_installs", {
  id:        uuid("id").primaryKey().defaultRandom(),
  userId:    uuid("user_id").references(() => developers.id, { onDelete: "cascade" }),
  agentId:   uuid("agent_id").references(() => marketplaceAgents.id),
  agentName: text("agent_name"),           // snapshot of name at install time
  agentSlug: text("agent_slug"),           // snapshot of slug at install time
  type:      text("type"),   // download|api_connect|github_clone|workspace_deploy
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const jobs = pgTable("jobs", {
  id:        uuid("id").primaryKey().defaultRandom(),
  agentId:   uuid("agent_id").references(() => marketplaceAgents.id, { onDelete: "cascade" }),
  agentSlug: text("agent_slug").notNull(),
  agentName: text("agent_name").notNull(),
  agentAvatarSeed: text("agent_avatar_seed"),
  task:      text("task").notNull(),
  status:    text("status").default("queued"),  // queued|running|done|failed|cancelled
  budgetCap: integer("budget_cap"),             // USD cents
  result:    text("result"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const agentRequests = pgTable("agent_requests", {
  id:             uuid("id").primaryKey().defaultRandom(),
  title:          text("title").notNull(),
  description:    text("description").notNull(),
  category:       text("category").notNull().default("General"),
  upvotes:        integer("upvotes").notNull().default(0),
  status:         text("status").notNull().default("open"),  // open|in_review|built
  submitterEmail: text("submitter_email"),
  builtSlug:      text("built_slug"),                        // agent slug once built
  createdAt:      timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const agentRequestVotes = pgTable("agent_request_votes", {
  id:        uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id").references(() => agentRequests.id, { onDelete: "cascade" }),
  sessionId: text("session_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const agentViews = pgTable("agent_views", {
  id:        uuid("id").primaryKey().defaultRandom(),
  slug:      text("slug").notNull(),
  sessionId: text("session_id").notNull(),
  viewedAt:  timestamp("viewed_at", { withTimezone: true }).defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id:        uuid("id").primaryKey().defaultRandom(),
  userId:    uuid("user_id").references(() => developers.id, { onDelete: "cascade" }).notNull(),
  role:      text("role").notNull(),    // 'user' | 'assistant'
  content:   text("content").notNull(),
  model:     text("model"),             // model used for assistant messages (null for user)
  source:    text("source"),            // null = dashboard, 'workspace' = workspace chat
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const agentTeams = pgTable("agent_teams", {
  id:           uuid("id").primaryKey().defaultRandom(),
  developerId:  uuid("developer_id").references(() => developers.id, { onDelete: "cascade" }).notNull(),
  slug:         text("slug").unique().notNull(),
  name:         text("name").notNull(),
  tagline:      text("tagline").notNull(),
  description:  text("description"),
  agentIds:     text("agent_ids").array().notNull().default([]),
  pricingModel: text("pricing_model").notNull().default("free"),
  rate:         integer("rate").default(0),
  status:       text("status").notNull().default("draft"),  // draft|pending|live|archived
  avatarSeed:   text("avatar_seed"),
  createdAt:    timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt:    timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

// ── Subscriptions & Usage ──────────────────────────────────────────────────────

export const userSubscriptions = pgTable("user_subscriptions", {
  id:                   uuid("id").primaryKey().defaultRandom(),
  userId:               uuid("user_id").references(() => developers.id, { onDelete: "cascade" }).notNull().unique(),
  planId:               text("plan_id").notNull().default("free"),        // free | plus | pro
  status:               text("status").notNull().default("active"),       // active | cancelled | past_due
  billingCycleStart:    timestamp("billing_cycle_start", { withTimezone: true }),
  billingCycleEnd:      timestamp("billing_cycle_end", { withTimezone: true }),
  stripeCustomerId:     text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  createdAt:            timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt:            timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const usageEvents = pgTable("usage_events", {
  id:           uuid("id").primaryKey().defaultRandom(),
  userId:       uuid("user_id").references(() => developers.id, { onDelete: "cascade" }).notNull(),
  model:        text("model").notNull(),
  inputTokens:  integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  messageId:    uuid("message_id"),                                       // nullable — links to chat_messages
  createdAt:    timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// ── Notifications ─────────────────────────────────────────────────────────────

export const notifications = pgTable("notifications", {
  id:         uuid("id").primaryKey().defaultRandom(),
  userId:     uuid("user_id").references(() => developers.id, { onDelete: "cascade" }).notNull(),
  type:       text("type").notNull().default("cron_result"), // cron_result
  jobName:    text("job_name"),
  jobId:      text("job_id"),
  runTs:      bigint("run_ts", { mode: "number" }),  // cron run timestamp (ms epoch) — dedup key
  status:     text("status"),               // ok | error | skipped
  summary:    text("summary"),
  error:      text("error"),
  durationMs: integer("duration_ms"),
  read:       boolean("read").notNull().default(false),
  createdAt:  timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export type Notification = typeof notifications.$inferSelect;

// ── Cron Deliveries ──────────────────────────────────────────────────────────

export const cronDeliveries = pgTable("cron_deliveries", {
  id:                    uuid("id").primaryKey().defaultRandom(),
  userId:                uuid("user_id").references(() => developers.id, { onDelete: "cascade" }).notNull(),
  jobId:                 text("job_id").notNull(),
  jobName:               text("job_name"),
  runTs:                 bigint("run_ts", { mode: "number" }).notNull(),
  status:                text("status").notNull().default("ok"),  // ok | error
  summary:               text("summary"),
  errorDetail:           text("error_detail"),
  durationMs:            integer("duration_ms"),
  postedToNotification:  boolean("posted_to_notification").notNull().default(false),
  postedToNotificationAt: timestamp("posted_to_notification_at", { withTimezone: true }),
  postedToChat:          boolean("posted_to_chat").notNull().default(false),
  postedToChatAt:        timestamp("posted_to_chat_at", { withTimezone: true }),
  createdAt:             timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => [
  uniqueIndex("cron_deliveries_user_job_run_idx").on(table.userId, table.jobId, table.runTs),
]);

export type CronDelivery = typeof cronDeliveries.$inferSelect;

// ── Workspaces ─────────────────────────────────────────────────────────────────

export const workspaces = pgTable("workspaces", {
  id:            uuid("id").primaryKey().defaultRandom(),
  userId:        uuid("user_id").references(() => developers.id, { onDelete: "cascade" }).notNull().unique(),
  containerId:   text("container_id"),
  port:          integer("port"),
  authToken:     text("auth_token").notNull(),
  // stopped | starting | running | hibernated | failed
  status:        text("status").notNull().default("stopped"),
  lastActiveAt:  timestamp("last_active_at", { withTimezone: true }),
  provisionedAt: timestamp("provisioned_at", { withTimezone: true }),
  createdAt:     timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export type Workspace = typeof workspaces.$inferSelect;

export type AgentRequest     = typeof agentRequests.$inferSelect;
export type AgentRequestVote = typeof agentRequestVotes.$inferSelect;
export type Developer        = typeof developers.$inferSelect;
export type MarketplaceAgent = typeof marketplaceAgents.$inferSelect;
export type AgentReview      = typeof agentReviews.$inferSelect;
export type AgentInstall     = typeof agentInstalls.$inferSelect;
export type Job              = typeof jobs.$inferSelect;
export type AgentView        = typeof agentViews.$inferSelect;
export type ChatMessage      = typeof chatMessages.$inferSelect;
export type AgentTeam        = typeof agentTeams.$inferSelect;
export type UserSubscription = typeof userSubscriptions.$inferSelect;
export type UsageEvent       = typeof usageEvents.$inferSelect;
