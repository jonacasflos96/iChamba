import { Router, type IRouter } from "express";
import { and, asc, eq, isNotNull, lte, ne, or, sql } from "drizzle-orm";
import {
  db,
  conversationsTable as chats,
  messagesTable as messages,
  quoteRequestsTable as bookings,
  techniciansTable as tech,
} from "@workspace/db";
import {
  ListConversationsResponse,
  ListMessagesParams,
  ListMessagesResponse,
  ReadConversationBody,
  ReadConversationResponse,
  SendMessageBody,
  SendMessageResponse,
  StartConversationBody,
  StartConversationResponse,
} from "@workspace/api-zod";
import { requesterName } from "../lib/requester";

export function messagesRouter(admin = false): IRouter {
  const router: IRouter = Router();
  router.use("/conversations", (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    if (!req.isAuthenticated()) {
      res.status(401).json({ error: "Please sign in." });
      return;
    }
    next();
  });

  // The same ownership check applies to fetching, sending and acknowledging messages.
  async function threadFor(key: string, userId: string) {
    const parsed = ListMessagesParams.safeParse({ id: key });
    if (!parsed.success) return;
    const id = Number(key.slice(1));
    if (id > 2147483647) return;
    const booking = key.startsWith("b");
    const source = booking ? bookings : chats;
    const [thread] = await db
      .select({ id: source.id, isDemo: tech.isDemo })
      .from(source)
      .innerJoin(tech, eq(source.technicianId, tech.id))
      .where(
        and(
          eq(source.id, id),
          eq(source.isDemo, tech.isDemo),
          isNotNull(source.clientId),
          admin
            ? eq(tech.isDemo, true)
            : or(
                eq(source.clientId, userId),
                and(eq(tech.isDemo, false), eq(tech.ownerId, userId)),
              ),
        ),
      )
      .limit(1);
    if (!thread) return;
    return {
      demo: thread.isDemo,
      mine: thread.isDemo
        ? eq(messages.demoReply, admin)
        : eq(messages.senderId, userId),
      received: thread.isDemo
        ? ne(messages.demoReply, admin)
        : ne(messages.senderId, userId),
      link: booking ? { bookingId: id } : { conversationId: id },
      filter: and(
        eq(booking ? messages.bookingId : messages.conversationId, id),
        eq(messages.isDemo, thread.isDemo),
      ),
    };
  }

  router.get("/conversations", async (req, res): Promise<void> => {
    const uid = req.user!.id;
    const scope = admin
      ? sql`t.is_demo`
      : sql`(x.client_id=${uid} or (not t.is_demo and t.owner_id=${uid}))`;
    const results = await db.execute(sql`
    with threads as (
      select 'b'||b.id as id, b.id as booking, null::int as direct, b.client_id, b.client_first_name as customer,
        b.technician_id, b.service, b.created_at, b.repair_description as description,b.is_demo
      from ${bookings} b where b.client_id is not null
      union all
      select 'd'||d.id, null, d.id, d.client_id, d.client_name,d.technician_id,null,d.created_at,null,d.is_demo
      from ${chats} d
    )
    select x.id, x.booking as "bookingId", t.is_demo as "isDemo", t.first_name as "demoTechnician",
      case when t.is_demo then ${admin}::boolean else t.owner_id=${uid} end as incoming,
      case when not ${admin}::boolean and x.client_id=${uid} then t.first_name else x.customer end as name,
      coalesce(x.service,t.trade) as service, coalesce(last.body,x.description) as latest,
      coalesce(last.created_at,x.created_at) as "updatedAt", totals.unread
    from threads x join ${tech} t on t.id=x.technician_id
    left join lateral (
      select m.body,m.created_at from ${messages} m where (m.booking_id=x.booking or m.conversation_id=x.direct)
        and m.is_demo=t.is_demo order by m.id desc limit 1
    ) last on true
    cross join lateral (
      select count(*)::int as unread from ${messages} m where (m.booking_id=x.booking or m.conversation_id=x.direct)
        and m.is_demo=t.is_demo and not m.is_read and (case when t.is_demo then m.demo_reply<>${admin} else m.sender_id<>${uid} end)
    ) totals
    where x.is_demo=t.is_demo and ${scope}
      and (x.booking is not null or (not ${admin}::boolean and x.client_id=${uid}) or last.body is not null)
    order by "updatedAt" desc, x.id desc`);
    res.json(ListConversationsResponse.parse(results.rows));
  });

  if (!admin)
    router.post("/conversations", async (req, res): Promise<void> => {
      const user = req.user!;
      const body = StartConversationBody.safeParse(req.body);
      if (!body.success) {
        res.status(400).json({ error: "Invalid technician." });
        return;
      }
      const clientName = await requesterName(user.id, user.role);
      if (!clientName) {
        res.status(403).json({ error: "Complete your profile first." });
        return;
      }
      const [target] = await db
        .select({ id: tech.id, owner: tech.ownerId, isDemo: tech.isDemo })
        .from(tech)
        .where(
          and(eq(tech.id, body.data.technicianId), eq(tech.status, "Verified")),
        );
      if (
        !target ||
        (!target.isDemo && !target.owner) ||
        target.owner === user.id
      ) {
        res.status(403).json({ error: "You cannot message this profile." });
        return;
      }
      const [thread] = await db
        .insert(chats)
        .values({
          clientId: user.id,
          technicianId: target.id,
          clientName,
          isDemo: target.isDemo,
        })
        .onConflictDoUpdate({
          target: [chats.clientId, chats.technicianId],
          set: { clientName },
        })
        .returning({ id: chats.id });
      res.json(StartConversationResponse.parse({ id: `d${thread.id}` }));
    });

  router.get("/conversations/:id", async (req, res): Promise<void> => {
    const uid = req.user!.id;
    const thread = await threadFor(req.params.id, uid);
    if (!thread) {
      res.status(404).json({ error: "Conversation unavailable." });
      return;
    }
    const rows = await db
      .select({
        id: messages.id,
        text: messages.text,
        createdAt: messages.createdAt,
        mine: thread.mine,
      })
      .from(messages)
      .where(thread.filter)
      .orderBy(asc(messages.id));
    res.json(ListMessagesResponse.parse(rows));
  });

  router.post("/conversations/:id", async (req, res): Promise<void> => {
    const uid = req.user!.id;
    const thread = await threadFor(req.params.id, uid);
    if (!thread) {
      res.status(404).json({ error: "Conversation unavailable." });
      return;
    }
    const body = SendMessageBody.safeParse(req.body);
    if (!body.success || !body.data.text.trim()) {
      res
        .status(400)
        .json({ error: "Enter a message of up to 2,000 characters." });
      return;
    }
    const [row] = await db
      .insert(messages)
      .values({
        ...thread.link,
        senderId: uid,
        isDemo: thread.demo,
        demoReply: admin,
        text: body.data.text.trim(),
      })
      .returning();
    res.json(SendMessageResponse.parse({ ...row, mine: true }));
  });

  router.post("/conversations/:id/read", async (req, res): Promise<void> => {
    const uid = req.user!.id;
    const thread = await threadFor(req.params.id, uid);
    if (!thread) {
      res.status(404).json({ error: "Conversation unavailable." });
      return;
    }
    const body = ReadConversationBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: "Invalid message." });
      return;
    }
    await db
      .update(messages)
      .set({ read: true })
      .where(
        and(
          thread.filter,
          thread.received,
          eq(messages.read, false),
          lte(messages.id, body.data.through),
        ),
      );
    res.json(ReadConversationResponse.parse({ success: true }));
  });
  return router;
}
export default messagesRouter();
