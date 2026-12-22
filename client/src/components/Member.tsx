import { Popconfirm, Spin, message } from "antd";
import { useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api";
import { avatarUrl, dateTime, errorText } from "../constants";
import usePolling from "../hooks/usePolling";
import type { Profile } from "../types";
import Page, { EmptyState } from "./layout/Page";
import Stars from "./Stars";
import ReportModal from "./ReportModal";
import { useAuth } from "./AuthContext";

export default function Member() {
  const { id } = useParams();
  const { data: member, error, reload } = usePolling<Profile>(`/users/${id}`, 60);
  const { isLoggedIn, user } = useAuth();
  const [reporting, setReporting] = useState(false);
  const isOther = isLoggedIn && member && user && user.id !== member.id;

  const toggleBlock = async () => {
    if (!member) return;
    try {
      await api[member.blocked_by_me ? "delete" : "put"](
        `/users/${member.id}/block`
      );
      await reload();
    } catch (failure) {
      message.error(errorText(failure, "Could not update the block."));
    }
  };

  return (
    <Page eyebrow="Member" title={member?.name ?? "Member profile"}>
      {error && <EmptyState title={error} />}
      {!member && !error && <Spin className="block py-16 text-center" />}
      {member && (
        <div className="surface-card mb-4 flex flex-wrap items-start gap-4 p-4">
          {member.has_avatar && (
            <img
              src={avatarUrl(member.id)}
              alt={`${member.name}`}
              className="h-20 w-20 rounded-full object-cover"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="whitespace-pre-line break-words">
              {member.bio || "No bio yet."}
            </p>
            {member.skills && (
              <p className="mt-1 break-words font-bold">Skills: {member.skills}</p>
            )}
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {member.completed} gigs taken on
            </p>
          </div>
          {isOther && (
            <div className="flex gap-2">
              <Popconfirm
                title={member.blocked_by_me ? "Unblock this member?" : "Block this member?"}
                description={
                  member.blocked_by_me
                    ? undefined
                    : "Neither of you will be able to message the other."
                }
                onConfirm={toggleBlock}
              >
                <button type="button" className="small-action">
                  {member.blocked_by_me ? "Unblock" : "Block"}
                </button>
              </Popconfirm>
              <button type="button" className="small-action" onClick={() => setReporting(true)}>
                Report
              </button>
            </div>
          )}
        </div>
      )}
      <ReportModal
        target={reporting && member ? { kind: "user", id: member.id } : null}
        onClose={() => setReporting(false)}
      />
      {member && member.rating === null && (
        <EmptyState title="No reviews yet." />
      )}
      {member && member.rating !== null && (
        <>
          <p className="mb-4 text-lg font-bold">
            <Stars rating={member.rating} count={member.review_count} />
          </p>
          <ul className="grid gap-3">
            {member.reviews.map((review) => (
              <li key={review.id} className="surface-card p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-bold">{review.reviewer_name}</span>
                  <Stars rating={review.rating} />
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {review.gig_subject} · {dateTime(review.created_at)}
                </p>
                {review.comment && (
                  <p className="mt-2 whitespace-pre-line break-words">
                    {review.comment}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  );
}
