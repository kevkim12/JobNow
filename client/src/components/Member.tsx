import { Spin } from "antd";
import { useParams } from "react-router-dom";
import { dateTime } from "../constants";
import usePolling from "../hooks/usePolling";
import type { Profile } from "../types";
import Page, { EmptyState } from "./layout/Page";
import Stars from "./Stars";

export default function Member() {
  const { id } = useParams();
  const { data: member, error } = usePolling<Profile>(`/users/${id}`, 60);

  return (
    <Page eyebrow="Member" title={member?.name ?? "Member profile"}>
      {error && <EmptyState title={error} />}
      {!member && !error && <Spin className="block py-16 text-center" />}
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
