import type { SupabaseClient } from "@supabase/supabase-js";
import { mapMidtransStatus, type OrderStatus } from "./midtrans.ts";
import { extendPremiumUntil, PREMIUM_DAYS } from "./plan.ts";

const DELETED_ACCOUNT = "23503";
const DAY_MS = 24 * 60 * 60 * 1000;
const REFUND_STATUSES = new Set(["refund", "chargeback"]);

const subscriptionQueues = new Map<string, Promise<unknown>>();

function oneAtATime<T>(userId: string, work: () => Promise<T>): Promise<T> {
  const previous = subscriptionQueues.get(userId) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(work);
  subscriptionQueues.set(userId, next);
  void next.catch(() => {}).finally(() => {
    if (subscriptionQueues.get(userId) === next) subscriptionQueues.delete(userId);
  });
  return next;
}

export type OrderSettlementInput = {
  order_id: string;
  gross_amount: string;
  transaction_status: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_id?: string;
};

export async function recordPendingOrder(
  db: SupabaseClient,
  input: { orderId: string; userId: string; amount: number; snapToken: string },
) {
  const { error } = await db.from("premium_orders").insert({
    order_id: input.orderId,
    user_id: input.userId,
    amount: input.amount,
    status: "pending",
    snap_token: input.snapToken,
  });
  if (error) throw new Error("Could not save payment order");
}

export async function settlePremiumOrder(
  db: SupabaseClient,
  input: OrderSettlementInput,
  now = new Date(),
): Promise<{ status: OrderStatus; userId: string } | null> {
  const { data: order, error: orderErr } = await db
    .from("premium_orders")
    .select("order_id, user_id, amount, status, paid_at")
    .eq("order_id", input.order_id)
    .maybeSingle();

  if (orderErr) throw new Error("Could not load payment order");
  if (!order) return null;

  const expectedAmount = Number(order.amount);
  const receivedAmount = Math.round(Number(input.gross_amount));
  if (!Number.isFinite(receivedAmount) || receivedAmount !== expectedAmount) {
    throw new Error("Order amount mismatch");
  }

  if (REFUND_STATUSES.has(input.transaction_status)) return refundPremiumOrder(db, order, now);

  const nextStatus = mapMidtransStatus(input.transaction_status, input.fraud_status);
  if (order.status === "paid") {
    return { status: "paid", userId: order.user_id };
  }
  if (order.status === "failed" && order.paid_at) {
    return { status: "failed", userId: order.user_id };
  }

  const nowIso = now.toISOString();
  const { data: claimed, error: updateErr } = await db
    .from("premium_orders")
    .update({
      status: nextStatus,
      payment_type: input.payment_type ?? null,
      midtrans_transaction_id: input.transaction_id ?? null,
      paid_at: nextStatus === "paid" ? nowIso : null,
      updated_at: nowIso,
    })
    .eq("order_id", input.order_id)
    .neq("status", "paid")
    .select("order_id");

  if (updateErr) throw new Error("Could not update payment order");

  if (nextStatus === "paid") {
    if (!claimed?.length) return { status: "paid", userId: order.user_id };
    try {
      await activatePremium(db, order.user_id, now);
    } catch (error) {
      await db.from("premium_orders").update({ status: "pending", paid_at: null, updated_at: nowIso }).eq("order_id", input.order_id);
      throw error;
    }
  }

  return { status: nextStatus, userId: order.user_id };
}

async function refundPremiumOrder(
  db: SupabaseClient,
  order: { order_id: string; user_id: string; status: string },
  now: Date,
): Promise<{ status: OrderStatus; userId: string }> {
  if (order.status !== "paid") return { status: order.status as OrderStatus, userId: order.user_id };
  const { data: claimed, error } = await db
    .from("premium_orders")
    .update({ status: "failed", updated_at: now.toISOString() })
    .eq("order_id", order.order_id)
    .eq("status", "paid")
    .select("order_id");
  if (error) throw new Error("Could not update payment order");
  if (claimed?.length) {
    try {
      await shiftPremium(db, order.user_id, now, (until) => (until ? revokedPremiumUntil(until, now) : null));
    } catch (error) {
      await db.from("premium_orders").update({ status: "paid", updated_at: now.toISOString() }).eq("order_id", order.order_id);
      throw error;
    }
  }
  return { status: "failed", userId: order.user_id };
}

export function revokedPremiumUntil(currentUntil: string, now: Date): string {
  const shortened = new Date(currentUntil).getTime() - PREMIUM_DAYS * DAY_MS;
  return new Date(Math.max(shortened, now.getTime())).toISOString();
}

function activatePremium(db: SupabaseClient, userId: string, now: Date) {
  return shiftPremium(db, userId, now, (until) => extendPremiumUntil(until, now));
}

function shiftPremium(db: SupabaseClient, userId: string, now: Date, next: (until: string | null) => string | null) {
  return oneAtATime(userId, async () => {
    const { data: sub, error: subErr } = await db
      .from("premium_subscriptions")
      .select("premium_until")
      .eq("user_id", userId)
      .maybeSingle();
    if (subErr) throw new Error("Could not load subscription");

    const premiumUntil = next(sub?.premium_until ?? null);
    if (!premiumUntil) return;
    const { error: upsertErr } = await db.from("premium_subscriptions").upsert(
      { user_id: userId, premium_until: premiumUntil, updated_at: now.toISOString() },
      { onConflict: "user_id" },
    );
    if (upsertErr && upsertErr.code !== DELETED_ACCOUNT) throw new Error("Could not activate premium");
  });
}
