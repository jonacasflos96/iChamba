import { DemoNotice } from "./DemoNotice";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, MessageCircle, Send } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@workspace/replit-auth-web";
import {
  getListConversationsQueryKey,
  getListMessagesQueryKey,
  useListConversations,
  listMessages,
  listDemoMessages,
  getListDemoMessagesQueryKey,
  getListDemoConversationsQueryKey,
  getGetDemoUnreadQueryKey,
  useReadDemoConversation,
  useSendDemoMessage,
  useReadConversation,
  useSendMessage,
  useStartConversation,
  type Conversation,
} from "@workspace/api-client-react";
import "./messages.css";

function useInbox() {
  const { user } = useAuth();
  return useListConversations({
    query: {
      enabled: !!user?.role,
      queryKey: [...getListConversationsQueryKey(), user?.id],
      refetchInterval: 8000,
    },
  });
}

export function InboxLink() {
  const inbox = useInbox();
  const count = inbox.data?.reduce((sum, t) => sum + t.unread, 0) ?? 0;
  return (
    <Link className="nav-link inbox-link" href="/messages">
      Messages
      {count > 0 && (
        <span className="unread" aria-label={`${count} unread messages`}>
          {count}
        </span>
      )}
    </Link>
  );
}

export function MessageButton({ technicianId }: { technicianId: number }) {
  const start = useStartConversation();
  const client = useQueryClient();
  const [, navigate] = useLocation();
  return (
    <>
      <button
        className="booking-button message-start"
        disabled={start.isPending}
        onClick={() =>
          start.mutate(
            { data: { technicianId } },
            {
              onSuccess: ({ id }) => {
                void client.invalidateQueries({
                  queryKey: getListConversationsQueryKey(),
                });
                navigate(`/messages/${id}`);
              },
            },
          )
        }
      >
        <MessageCircle size={16} /> Message
      </button>
      {start.isError && (
        <p className="quote-error" role="alert">
          Could not start this conversation. Try again.
        </p>
      )}
    </>
  );
}

export function BookingLink({ id }: { id: number }) {
  return (
    <Link className="booking-button" href={`/messages/b${id}`}>
      <MessageCircle size={15} />
      Message
    </Link>
  );
}

export function Thread({
  thread,
  onBack,
}: {
  thread: Conversation;
  onBack?: () => void;
}) {
  const { user } = useAuth();
  const id = thread.id;
  const client = useQueryClient();
  const admin = !!onBack;
  const messagesKey = admin
    ? getListDemoMessagesQueryKey(id)
    : getListMessagesQueryKey(id);
  const history = useQuery({
    queryKey: [...messagesKey, user?.id],
    queryFn: ({ signal }) =>
      (admin ? listDemoMessages : listMessages)(id, { signal }),
    refetchInterval: 4000,
  });
  const normalSend = useSendMessage();
  const demoSend = useSendDemoMessage();
  const send = admin ? demoSend : normalSend;
  const normalRead = useReadConversation();
  const demoRead = useReadDemoConversation();
  const { mutate: read } = admin ? demoRead : normalRead;
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const latest = history.data?.at(-1)?.id;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [latest]);
  useEffect(() => {
    if (!latest || !thread.unread) return;
    function acknowledge() {
      if (!document.hidden && latest)
        read(
          { id, data: { through: latest } },
          {
            onSuccess: () => {
              void client.invalidateQueries({
                queryKey: admin
                  ? getListDemoConversationsQueryKey()
                  : getListConversationsQueryKey(),
              });
              if (admin)
                void client.invalidateQueries({
                  queryKey: getGetDemoUnreadQueryKey(),
                });
            },
          },
        );
    }
    acknowledge();
    document.addEventListener("visibilitychange", acknowledge);
    return () => document.removeEventListener("visibilitychange", acknowledge);
  }, [admin, read, id, latest, thread.unread, client, history.dataUpdatedAt]);
  return (
    <section className="thread">
      <div className="thread-head">
        {onBack ? (
          <button
            className="booking-button"
            onClick={onBack}
            aria-label="Back to demo inbox"
          >
            <ArrowLeft size={20} />
          </button>
        ) : (
          <Link href="/messages" aria-label="Back to inbox">
            <ArrowLeft size={20} />
          </Link>
        )}
        <div>
          <strong>{thread.name}</strong>
          <small>
            {admin && `Replying as ${thread.demoTechnician} · `}
            {thread.service} ·{" "}
            {thread.bookingId
              ? `Booking #${thread.bookingId}`
              : "Direct message"}
          </small>
        </div>
        {!admin && thread.bookingId && (
          <Link href={thread.incoming ? "/bookings" : "/my-requests"}>
            View bookings
          </Link>
        )}
      </div>
      <div className="chat-log" role="log" ref={log}>
        {history.isLoading ? (
          <p>Loading messages…</p>
        ) : history.isError ? (
          <button
            className="booking-button"
            onClick={() => void history.refetch()}
          >
            Retry loading messages
          </button>
        ) : !history.data?.length ? (
          <p>Start a conversation with {thread.name}.</p>
        ) : (
          history.data.map((m) => (
            <div key={m.id} className={m.mine ? "bubble mine" : "bubble"}>
              {m.text}
              <time>
                {new Date(m.createdAt).toLocaleString("en-GB", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
            </div>
          ))
        )}
      </div>
      {send.isError && (
        <p className="quote-error" role="alert">
          Message not sent. Try again.
        </p>
      )}
      {!admin && thread.isDemo && <DemoNotice />}
      <form
        className="compose"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim() || send.isPending) return;
          send.mutate(
            { id, data: { text: draft.trim() } },
            {
              onSuccess: () => {
                setDraft("");
                void client.invalidateQueries({
                  queryKey: messagesKey,
                });
                void client.invalidateQueries({
                  queryKey: admin
                    ? getListDemoConversationsQueryKey()
                    : getListConversationsQueryKey(),
                });
              },
            },
          );
        }}
      >
        <input
          aria-label="Message"
          placeholder="Write a message…"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          readOnly={send.isPending}
          maxLength={2000}
        />
        <button
          className="quote-submit"
          aria-label="Send message"
          disabled={!draft.trim() || send.isPending}
        >
          <Send size={18} />
        </button>
      </form>
    </section>
  );
}

export function Messages({ id }: { id?: string }) {
  const inbox = useInbox();
  const active = inbox.data?.find((t) => t.id === id);
  return (
    <main className="directory messages-page">
      <div className="my-requests-heading">
        <div>
          <p className="eyebrow">PRIVATE INBOX</p>
          <h1>Messages</h1>
        </div>
      </div>
      {inbox.isLoading ? (
        <p>Loading conversations…</p>
      ) : inbox.isError ? (
        <button className="booking-button" onClick={() => void inbox.refetch()}>
          Retry loading conversations
        </button>
      ) : !inbox.data?.length ? (
        <div className="my-request-state">
          <MessageCircle />
          <h2>No conversations yet</h2>
          <p>Your bookings and direct messages will appear here.</p>
          <Link href="/" className="nav-cta">
            Find a technician
          </Link>
        </div>
      ) : (
        <div className={`inbox ${active ? "reading" : ""}`}>
          <div className="thread-list">
            {inbox.data.map((t) => (
              <Link
                key={t.id}
                href={`/messages/${t.id}`}
                className={active?.id === t.id ? "selected" : ""}
              >
                <div>
                  <strong>{t.name}</strong>
                  {t.unread > 0 && <span className="unread">{t.unread}</span>}
                </div>
                <small>
                  {t.service} ·{" "}
                  {t.bookingId ? `Booking #${t.bookingId}` : "Direct message"}
                </small>
                <p>{t.latest || "Start a conversation"}</p>
              </Link>
            ))}
          </div>
          {active ? (
            <Thread key={active.id} thread={active} />
          ) : (
            <div className="inbox-empty">
              <MessageCircle size={28} />
              {id && !inbox.isFetching
                ? "Conversation unavailable."
                : "Select a conversation"}
            </div>
          )}
        </div>
      )}
    </main>
  );
}
