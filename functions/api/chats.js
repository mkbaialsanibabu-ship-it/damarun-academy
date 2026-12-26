import { getPaymentDb } from "../_lib/payments.js";
import { authenticateAIUser } from "../_lib/guest.js";

function json(data, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function onRequestGet({ request, env }) {
  try {
    const user = await authenticateAIUser(request, env);
    const sql = getPaymentDb(env);
    const rows = await sql`
      SELECT conversation_id AS id, title, messages,
             (extract(epoch from updated_at) * 1000)::bigint AS "updatedAt"
      FROM public.ai_conversations
      WHERE user_id = ${user.id}::uuid
        AND conversation_id <> 'chat_memory_v1'
      ORDER BY updated_at DESC
      LIMIT 30
    `;
    return json({ conversations: rows });
  } catch (error) {
    const message = error?.message || "Could not load your conversations.";
    return json({ error: message }, /sign in|session|verified/i.test(message) ? 401 : 503);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const user = await authenticateAIUser(request, env);
    const body = await request.json().catch(() => null);
    if (!body || !Array.isArray(body.conversations) || body.conversations.length > 30) {
      return json({ error: "Invalid conversation data." }, 400);
    }
    const sql = getPaymentDb(env);
    for (const item of body.conversations) {
      if (!item || typeof item.id !== "string" || !/^chat_[a-zA-Z0-9_-]{1,80}$/.test(item.id)) continue;
      const title = String(item.title || "New conversation").slice(0, 120);
      const messages = Array.isArray(item.messages) ? item.messages.slice(-32) : [];
      let total = 0;
      const safeMessages = [];
      for (const message of messages) {
        if (!message || !["user", "assistant"].includes(message.role) || typeof message.content !== "string") continue;
        const content = message.content.slice(0, 18000);
        total += content.length;
        if (total > 100000) break;
        safeMessages.push({ role: message.role, content });
      }
      await sql`
        INSERT INTO public.ai_conversations (user_id, conversation_id, title, messages, updated_at)
        VALUES (${user.id}::uuid, ${item.id}, ${title}, ${JSON.stringify(safeMessages)}::jsonb, now())
        ON CONFLICT (user_id, conversation_id) DO UPDATE
        SET title = EXCLUDED.title,
            messages = EXCLUDED.messages,
            updated_at = now()
      `;
    }
    await sql`
      DELETE FROM public.ai_conversations
      WHERE user_id = ${user.id}::uuid
        AND conversation_id NOT IN (
          SELECT conversation_id FROM public.ai_conversations
          WHERE user_id = ${user.id}::uuid
          ORDER BY updated_at DESC LIMIT 30
        )
    `;
    return json({ ok: true });
  } catch (error) {
    const message = error?.message || "Could not save your conversations.";
    return json({ error: message }, /sign in|session|verified/i.test(message) ? 401 : 503);
  }
}

export async function onRequestDelete({ request, env }) {
  try {
    const user = await authenticateAIUser(request, env);
    const body = await request.json().catch(() => ({}));
    const id = String(body.id || "");
    if (!/^chat_[a-zA-Z0-9_-]{1,80}$/.test(id)) return json({ error: "Invalid conversation ID." }, 400);
    const sql = getPaymentDb(env);
    await sql`DELETE FROM public.ai_conversations WHERE user_id = ${user.id}::uuid AND conversation_id = ${id}`;
    return json({ ok: true });
  } catch (error) {
    const message = error?.message || "Could not delete your conversation.";
    return json({ error: message }, /sign in|session|verified/i.test(message) ? 401 : 503);
  }
}
