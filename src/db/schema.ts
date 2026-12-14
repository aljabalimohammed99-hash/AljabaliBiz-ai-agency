import {
  integer,
  boolean,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/** عملاء CRM */
export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  company: text("company"),
  phone: text("phone"),
  email: text("email"),
  country: text("country"),
  city: text("city"),
  category: text("category"),
  site: text("site"),
  source: text("source").notNull().default("manual"),
  score: integer("score").notNull().default(0),
  weaknesses: jsonb("weaknesses").$type<string[]>().notNull().default([]),
  suggestedServices: jsonb("suggested_services").$type<string[]>().notNull().default([]),
  status: text("status").notNull().default("new"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** مهام كاتب المحتوى */
export const tasks = pgTable("tasks", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").references(() => clients.id, { onDelete: "cascade" }),
  type: text("type").notNull().default("content_writer"),
  title: text("title").notNull(),
  brief: text("brief"),
  status: text("status").notNull().default("pending"),
  draft: text("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** بوابة الموافقات على الرسائل */
export const approvals = pgTable("approvals", {
  id: serial("id").primaryKey(),
  clientId: integer("client_id").references(() => clients.id, { onDelete: "set null" }),
  channel: text("channel").notNull().default("email"),
  subject: text("subject"),
  body: text("body").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
});

/** الويب هوك (وارد/صادر) */
export const webhooks = pgTable("webhooks", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  direction: text("direction").notNull().default("inbound"),
  url: text("url"),
  secret: text("secret").notNull(),
  active: boolean("active").notNull().default(true),
  events: jsonb("events").$type<string[]>().notNull().default(["*"]),
  lastDelivery: jsonb("last_delivery").$type<{ at: string; status?: number; ms?: number } | null>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** روبوتات المحادثة */
export const bots = pgTable("bots", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  platform: text("platform").notNull().default("web"),
  status: text("status").notNull().default("draft"),
  greeting: text("greeting"),
  conversations: integer("conversations").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** إعدادات المنصة (مفتاح واحد يحوي كائن JSON كامل — المفاتيح مشفّرة) */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** سجل النشاط */
export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  textAr: text("text_ar").notNull(),
  textEn: text("text_en").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export type Client = typeof clients.$inferSelect;
export type NewClient = typeof clients.$inferInsert;
export type Task = typeof tasks.$inferSelect;
export type Approval = typeof approvals.$inferSelect;
export type Webhook = typeof webhooks.$inferSelect;
export type Bot = typeof bots.$inferSelect;
export type Activity = typeof activities.$inferSelect;
