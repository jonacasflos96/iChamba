import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getListMyJobsQueryKey,
  getListMyQuoteRequestsQueryKey,
  getListTechniciansQueryKey,
  useAcceptProposal,
  useUpdateMyJobStatus,
  useUpdateDemoJobStatus,
  getListDemoJobsQueryKey,
  getGetDemoUnreadQueryKey,
  getGetAdminSummaryQueryKey,
  type TechnicianJobStatusUpdate,
  type QuoteRequest,
} from "@workspace/api-client-react";
import { BookingLink } from "./Messages";

export function BookingActions({
  job,
  incoming = false,
  onDemoChat,
}: {
  job: QuoteRequest;
  incoming?: boolean;
  onDemoChat?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const client = useQueryClient();
  const normal = useUpdateMyJobStatus();
  const demo = useUpdateDemoJobStatus();
  const update = onDemoChat ? demo : normal;
  const accept = useAcceptProposal();
  const { id, status, priceCents, proposedDate, proposedTime } = job;
  const proposal =
    (priceCents || proposedTime) && proposedDate
      ? {
          priceCents: priceCents ?? undefined,
          proposedDate,
          proposedTime: proposedTime ?? undefined,
        }
      : null;
  const pending = update.isPending || accept.isPending;
  const open = status === "New" || status === "Quoted";
  const refresh = async () => {
    setEditing(false);
    await Promise.all(
      [
        ...(onDemoChat
          ? [
              getListDemoJobsQueryKey(),
              getGetDemoUnreadQueryKey(),
              getGetAdminSummaryQueryKey(),
            ]
          : []),
        getListMyJobsQueryKey(),
        getListMyQuoteRequestsQueryKey(),
        getListTechniciansQueryKey(),
      ].map((queryKey) => client.invalidateQueries({ queryKey })),
    );
  };
  const change = (data: TechnicianJobStatusUpdate) =>
    update.mutate({ id, data }, { onSuccess: refresh });
  return (
    <div className="booking-tools">
      {proposal && status !== "Declined" && (
        <div className="proposal">
          <strong>
            {status === "Quoted" ? "Proposed" : "Agreed"} ·{" "}
            {proposal.priceCents &&
              (proposal.priceCents / 100).toLocaleString("en-IE", {
                style: "currency",
                currency: "EUR",
              })}
          </strong>{" "}
          {new Date(proposal.proposedDate + "T12:00").toLocaleDateString(
            "en-GB",
            { day: "numeric", month: "short", year: "numeric" },
          )}{" "}
          {proposal.proposedTime && `at ${proposal.proposedTime}`}
        </div>
      )}
      <div className="booking-buttons">
        {incoming && open && (
          <>
            {!proposal && (
              <button
                className="booking-button primary"
                disabled={pending}
                onClick={() => change({ status: "Accepted" })}
              >
                Accept
              </button>
            )}
            <button
              className="booking-button"
              disabled={pending}
              onClick={() => setEditing(!editing)}
            >
              {editing
                ? "Cancel"
                : proposal
                  ? "Revise proposal"
                  : onDemoChat
                    ? "Propose price or time"
                    : "Propose price & time"}
            </button>
            <button
              className="booking-button decline"
              disabled={pending}
              onClick={() => change({ status: "Declined" })}
            >
              Decline
            </button>
          </>
        )}
        {incoming && status === "Accepted" && (
          <button
            className="booking-button primary"
            disabled={pending}
            onClick={() => change({ status: "Completed" })}
          >
            Mark completed
          </button>
        )}
        {!incoming && status === "Quoted" && proposal && (
          <button
            className="booking-button primary"
            disabled={pending}
            onClick={() =>
              accept.mutate({ id, data: proposal }, { onSuccess: refresh })
            }
          >
            Accept proposal
          </button>
        )}
        {onDemoChat ? (
          <button className="booking-button" onClick={onDemoChat}>
            Message
          </button>
        ) : (
          <BookingLink id={id} />
        )}
      </div>
      {incoming && open && editing && (
        <form
          className="quote-form proposal-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            change({
              status: "Quoted",
              priceCents: form.get("price")
                ? Math.round(Number(form.get("price")) * 100)
                : undefined,
              proposedDate: String(form.get("day")),
              proposedTime: String(form.get("time") || "") || undefined,
            });
          }}
        >
          <label>
            Price (€)
            <input
              name="price"
              required={!onDemoChat}
              type="number"
              step="0.01"
              min="0.01"
              max="1000000"
              defaultValue={priceCents ? priceCents / 100 : undefined}
            />
          </label>
          <label>
            Date
            <input
              name="day"
              required
              type="date"
              defaultValue={
                proposedDate || String(job.preferredDate).slice(0, 10)
              }
            />
          </label>
          <label>
            Time
            <input
              name="time"
              required={!onDemoChat}
              type="time"
              defaultValue={proposedTime || job.preferredTime || ""}
            />
          </label>
          <button className="quote-submit" disabled={pending}>
            Send proposal
          </button>
        </form>
      )}
      {(update.isError || accept.isError) && (
        <p className="quote-error" role="alert">
          Could not update this booking. Check the details and refresh before
          trying again.
        </p>
      )}
    </div>
  );
}
