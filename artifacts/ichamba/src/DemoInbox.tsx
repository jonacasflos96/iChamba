import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarDays, MessageCircle } from "lucide-react";
import {
  getGetDemoUnreadQueryKey,
  getListDemoJobsQueryKey,
  useListDemoJobs,
  useListDemoConversations,
  useReadDemoJobs,
} from "@workspace/api-client-react";
import { BookingActions } from "./BookingActions";
import { Thread } from "./Messages";
import { DemoCount, useDemoCounts } from "./DemoNotice";
import "./demo-inbox.css";

function DemoBookings({ open }: { open: (key: string) => void }) {
  const jobs = useListDemoJobs({ query: { refetchInterval: 8000 } });
  const { mutate: markRead } = useReadDemoJobs();
  const client = useQueryClient();
  const through = jobs.data?.reduce(
    (max, job) => (job.demoRead ? max : Math.max(max, job.id)),
    0,
  );
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = list.current;
    if (!through || !node) return;
    const acknowledge = () => {
      const rect = node.getBoundingClientRect();
      if (document.hidden || rect.top >= window.innerHeight || rect.bottom <= 0)
        return;
      markRead(
        { data: { through } },
        {
          onSuccess: () => {
            void client.invalidateQueries({
              queryKey: getGetDemoUnreadQueryKey(),
            });
            void client.invalidateQueries({
              queryKey: getListDemoJobsQueryKey(),
            });
          },
        },
      );
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) acknowledge();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", acknowledge);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", acknowledge);
    };
  }, [through, client, markRead, jobs.dataUpdatedAt]);
  if (jobs.isLoading) return <p role="status">Loading demo bookings…</p>;
  if (jobs.isError)
    return (
      <button className="booking-button" onClick={() => void jobs.refetch()}>
        Retry loading demo bookings
      </button>
    );
  if (!jobs.data?.length)
    return (
      <div className="my-request-state">
        <CalendarDays />
        <h2>No demo bookings yet</h2>
        <p>Requests sent to demo profiles will appear here.</p>
      </div>
    );
  return (
    <div className="my-request-list" ref={list}>
      {jobs.data.map((job) => (
        <article key={job.id} className="my-request-card">
          <div className="my-request-top">
            <div>
              <p className="eyebrow">
                Booking #{job.id} · {job.service}
              </p>
              <h2>
                {job.clientFirstName} → {job.demoTechnician}
              </h2>
            </div>
            <span className={`status-pill status-${job.status.toLowerCase()}`}>
              {job.status}
            </span>
          </div>
          <p className="my-request-description">{job.repairDescription}</p>
          <div className="my-request-details">
            <span>{job.zone}</span>
            <span>
              <CalendarDays size={14} />
              {new Date(job.preferredDate).toLocaleDateString("en-GB", {
                dateStyle: "medium",
                timeZone: "UTC",
              })}{" "}
              · {job.preferredTime || "Flexible time"}
            </span>
          </div>
          <BookingActions
            job={job}
            incoming
            onDemoChat={() => open(`b${job.id}`)}
          />
        </article>
      ))}
    </div>
  );
}

function DemoMessages({
  selected,
  select,
}: {
  selected: string;
  select: (id: string) => void;
}) {
  const inbox = useListDemoConversations({ query: { refetchInterval: 6000 } });
  const thread = inbox.data?.find((t) => t.id === selected);
  if (inbox.isLoading) return <p role="status">Loading demo messages…</p>;
  if (inbox.isError)
    return (
      <button className="booking-button" onClick={() => void inbox.refetch()}>
        Retry loading demo messages
      </button>
    );
  if (!inbox.data?.length)
    return (
      <div className="my-request-state">
        <MessageCircle />
        <h2>No demo messages yet</h2>
        <p>Conversations with demo technicians will appear here.</p>
      </div>
    );
  return (
    <div className={`inbox ${thread ? "reading" : ""}`}>
      <div className="thread-list">
        {inbox.data.map((t) => (
          <button
            key={t.id}
            type="button"
            className={t.id === selected ? "selected" : ""}
            onClick={() => select(t.id)}
          >
            <strong>
              {t.name} → {t.demoTechnician}
            </strong>{" "}
            <DemoCount count={t.unread} />
            <small>
              {t.service} ·{" "}
              {t.bookingId ? `Booking #${t.bookingId}` : "Direct message"}
            </small>
            <p>{t.latest}</p>
          </button>
        ))}
      </div>
      {thread ? (
        <Thread key={thread.id} thread={thread} onBack={() => select("")} />
      ) : (
        <div className="inbox-empty">
          <MessageCircle />
          Select a conversation to reply
        </div>
      )}
    </div>
  );
}

export default function DemoInbox() {
  const counts = useDemoCounts();
  const [tab, setTab] = useState<"bookings" | "messages">(() =>
    counts?.messages && !counts.bookings ? "messages" : "bookings",
  );
  const [selected, select] = useState("");
  const heading = useRef<HTMLElement>(null);
  useEffect(() => {
    heading.current?.scrollIntoView({ block: "start" });
  }, []);
  return (
    <section id="demo-inbox" ref={heading}>
      <h2>Demo inbox</h2>
      <div
        className="demo-switch"
        role="group"
        aria-label="Demo inbox sections"
      >
        <button
          aria-pressed={tab === "bookings"}
          onClick={() => setTab("bookings")}
        >
          <CalendarDays size={16} />
          Bookings <DemoCount count={counts?.bookings ?? 0} />
        </button>
        <button
          aria-pressed={tab === "messages"}
          onClick={() => setTab("messages")}
        >
          <MessageCircle size={16} />
          Messages <DemoCount count={counts?.messages ?? 0} />
        </button>
      </div>
      {tab === "bookings" ? (
        <DemoBookings
          open={(id) => {
            select(id);
            setTab("messages");
            heading.current?.scrollIntoView();
          }}
        />
      ) : (
        <DemoMessages selected={selected} select={select} />
      )}
    </section>
  );
}
