import { Modal } from "antd";
import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import api from "../../api";
import { errorText } from "../../constants";
import type { Gig, Reply } from "../../types";

export default function RepliesModal({
  gig,
  onClose,
}: {
  gig: Gig | null;
  onClose: () => void;
}) {
  const [replies, setReplies] = useState<Reply[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setReplies(null);
    setError("");
    if (!gig) return;
    let isCurrent = true;
    api
      .get<Reply[]>(`/gigs/${gig.id}/interests`)
      .then(({ data }) => isCurrent && setReplies(data))
      .catch(
        (failure) =>
          isCurrent && setError(errorText(failure, "Could not load replies."))
      );
    return () => {
      isCurrent = false;
    };
  }, [gig]);

  return (
    <Modal
      title={gig ? `Interested in “${gig.subject}”` : ""}
      open={Boolean(gig)}
      onCancel={onClose}
      footer={null}
    >
      {error && <p className="form-error">{error}</p>}
      {!error && !replies && <p className="text-slate-500 dark:text-slate-400">Loading…</p>}
      {replies?.length === 0 && (
        <p className="text-slate-600 dark:text-slate-300">Nobody has replied yet.</p>
      )}
      <ul className="grid gap-3">
        {replies?.map((reply) => (
          <li key={reply.email} className="rounded-md bg-slate-50 p-3 dark:bg-slate-800">
            <p className="font-bold text-slate-950 dark:text-slate-100">{reply.name}</p>
            <a className="text-teal-700 dark:text-teal-300" href={`mailto:${reply.email}`}>
              {reply.email}
            </a>
            {reply.offer !== null && (
              <p className="mt-1 font-bold">Offers ${reply.offer}</p>
            )}
            {reply.message && (
              <p className="mt-2 whitespace-pre-line break-words text-slate-700 dark:text-slate-300">
                {reply.message}
              </p>
            )}
            {reply.conversation_id && (
              <NavLink
                to={`/messages/${reply.conversation_id}`}
                className="small-action mt-2"
              >
                Message
              </NavLink>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}
