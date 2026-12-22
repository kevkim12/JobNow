import { Modal } from "antd";
import { useEffect, useState } from "react";
import api from "../../api";
import { errorText } from "../../constants";

export default function RepliesModal({ gig, onClose }) {
  const [replies, setReplies] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setReplies(null);
    setError("");
    if (!gig) return;
    let isCurrent = true;
    api
      .get(`/gigs/${gig.id}/interests`)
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
      {!error && !replies && <p className="text-slate-500">Loading…</p>}
      {replies?.length === 0 && (
        <p className="text-slate-600">Nobody has replied yet.</p>
      )}
      <ul className="grid gap-3">
        {replies?.map((reply) => (
          <li key={reply.email} className="rounded-md bg-slate-50 p-3">
            <p className="font-bold text-slate-950">{reply.name}</p>
            <a className="text-teal-700" href={`mailto:${reply.email}`}>
              {reply.email}
            </a>
            {reply.message && (
              <p className="mt-2 whitespace-pre-line break-words text-slate-700">
                {reply.message}
              </p>
            )}
          </li>
        ))}
      </ul>
    </Modal>
  );
}
