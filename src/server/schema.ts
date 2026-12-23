import { bigint, boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { Plan, Style, Tag } from "@/lib/types";

const at = (name: string) => timestamp(name, { withTimezone: true });
const created = () => at("created_at").notNull().defaultNow();

// RLS is on for every table with no policies. The app connects as the table owner and is unaffected,
// while Supabase's public REST roles get nothing. User isolation is enforced in the queries.

/* ---------- Better Auth ---------- */
export const user = pgTable("user", {
  id: text("id").primaryKey(), name: text("name").notNull(), email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false), image: text("image"),
  createdAt: created(), updatedAt: at("updated_at").notNull().defaultNow(),
}).enableRLS();
const userId = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });

export const session = pgTable("session", {
  id: text("id").primaryKey(), expiresAt: at("expires_at").notNull(), token: text("token").notNull().unique(),
  createdAt: created(), updatedAt: at("updated_at").notNull().defaultNow(), ipAddress: text("ip_address"), userAgent: text("user_agent"), userId: userId(),
}, (t) => [index("session_user_idx").on(t.userId)]).enableRLS();

export const account = pgTable("account", {
  id: text("id").primaryKey(), accountId: text("account_id").notNull(), providerId: text("provider_id").notNull(), userId: userId(),
  accessToken: text("access_token"), refreshToken: text("refresh_token"), idToken: text("id_token"),
  accessTokenExpiresAt: at("access_token_expires_at"), refreshTokenExpiresAt: at("refresh_token_expires_at"), scope: text("scope"),
  password: text("password"), createdAt: created(), updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index("account_user_idx").on(t.userId)]).enableRLS();

export const verification = pgTable("verification", {
  id: text("id").primaryKey(), identifier: text("identifier").notNull(), value: text("value").notNull(), expiresAt: at("expires_at").notNull(),
  createdAt: created(), updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]).enableRLS();

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(), key: text("key").notNull().unique(), count: integer("count").notNull(), lastRequest: bigint("last_request", { mode: "number" }).notNull(),
}).enableRLS();

/* ---------- Product ---------- */
export interface Preferences { style?: Style; interests?: Tag[]; food?: "any" | "veg"; pace?: "relaxed" | "balanced" | "packed"; homeCity?: string; emailReminders?: boolean }
export const profile = pgTable("profile", { userId: userId().primaryKey(), preferences: jsonb("preferences").$type<Preferences>().notNull().default({}), updatedAt: at("updated_at").notNull().defaultNow() }).enableRLS();

export const trip = pgTable("trip", {
  id: uuid("id").primaryKey().defaultRandom(), userId: userId(), title: text("title").notNull(), destination: text("destination").notNull(),
  startDate: text("start_date").notNull(), endDate: text("end_date").notNull(), // calendar dates, IST
  plan: jsonb("plan").$type<Plan>().notNull(), shareToken: text("share_token").unique(), createdAt: created(), updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index("trip_user_start_idx").on(t.userId, t.startDate)]).enableRLS();

export const booking = pgTable("booking", {
  id: uuid("id").primaryKey().defaultRandom(), tripId: uuid("trip_id").notNull().references(() => trip.id, { onDelete: "cascade" }), userId: userId(),
  type: text("type").$type<"train" | "flight" | "hotel" | "bus" | "cab">().notNull(), provider: text("provider").notNull(),
  reference: text("reference").notNull(), // AES-256-GCM, see crypto.ts
  details: jsonb("details").$type<{ number?: string; from?: string; to?: string; note?: string }>().notNull().default({}),
  startsAt: at("starts_at").notNull(), endsAt: at("ends_at"), status: text("status"), statusCheckedAt: at("status_checked_at"), createdAt: created(),
}, (t) => [index("booking_trip_idx").on(t.tripId), index("booking_user_idx").on(t.userId)]).enableRLS();

export const savedPlace = pgTable("saved_place", {
  userId: userId(), key: text("key").notNull(), kind: text("kind").$type<"destination" | "attraction" | "restaurant" | "hotel">().notNull(),
  name: text("name").notNull(), destination: text("destination").notNull(), url: text("url"), createdAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.key] })]).enableRLS();

export const notification = pgTable("notification", {
  id: uuid("id").primaryKey().defaultRandom(), userId: userId(), tripId: uuid("trip_id").notNull().references(() => trip.id, { onDelete: "cascade" }),
  key: text("key").notNull(), title: text("title").notNull(), body: text("body").notNull(), dueAt: at("due_at").notNull(), readAt: at("read_at"), emailedAt: at("emailed_at"),
}, (t) => [uniqueIndex("notification_trip_key").on(t.tripId, t.key), index("notification_user_due_idx").on(t.userId, t.dueAt), index("notification_due_idx").on(t.dueAt)]).enableRLS();

/* ---------- Provider data ---------- */
export const apiCache = pgTable("api_cache", { key: text("key").primaryKey(), value: jsonb("value").notNull(), fetchedAt: at("fetched_at").notNull(), expiresAt: at("expires_at").notNull() }, (t) => [index("api_cache_expires_idx").on(t.expiresAt)]).enableRLS();
export const priceObservation = pgTable("price_observation", {
  id: uuid("id").primaryKey().defaultRandom(), provider: text("provider").notNull(), item: text("item").notNull(), travelDate: text("travel_date").notNull(), amountInr: integer("amount_inr").notNull(), observedAt: at("observed_at").notNull().defaultNow(),
}, (t) => [index("price_item_idx").on(t.item, t.travelDate)]).enableRLS();
