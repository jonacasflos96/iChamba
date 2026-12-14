import { Link } from "wouter";
import { useGetDemoUnread } from "@workspace/api-client-react";

export function DemoNotice() {
  return (
    <small className="demo-notice">
      Demo profile: requests and messages are handled by the iChamba team for
      testing.
    </small>
  );
}

export function useDemoCounts() {
  return useGetDemoUnread({ query: { refetchInterval: 8000, staleTime: 3000 } })
    .data;
}

export function DemoCount({ count }: { count: number }) {
  return count > 0 ? (
    <span className="unread" aria-label={`${count} unread`}>
      {count}
    </span>
  ) : null;
}

export function DemoLink() {
  const counts = useDemoCounts();
  return (
    <Link className="nav-link inbox-link" href="/admin?demo=1">
      Demo inbox{" "}
      <DemoCount count={counts ? counts.bookings + counts.messages : 0} />
    </Link>
  );
}
