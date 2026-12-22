import { Modal } from "antd";
import { useEffect, useState, type FormEvent } from "react";
import api from "../../api";
import type { Gig, Reply } from "../../types";

export default function FillModal({
  gig,
  onClose,
  onFill,
}: {
  gig: Gig | null;
  onClose: () => void;
  onFill: (gig: Gig, hiredUserId: number | null) => void;
}) {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [hired, setHired] = useState("");

  useEffect(() => {
    setReplies([]);
    setHired("");
    if (!gig) return;
    let isCurrent = true;
    api
      .get<Reply[]>(`/gigs/${gig.id}/interests`)
      .then(({ data }) => isCurrent && setReplies(data))
      .catch((error) => console.error("Could not load replies:", error));
    return () => {
      isCurrent = false;
    };
  }, [gig]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (gig) onFill(gig, hired ? Number(hired) : null);
    onClose();
  };

  return (
    <Modal
      title={gig ? `Mark “${gig.subject}” as filled` : ""}
      open={Boolean(gig)}
      onCancel={onClose}
      footer={null}
    >
      <form onSubmit={submit} className="grid gap-3 pt-2">
        <label className="field-label">
          Who did you choose?
          <select
            className="field-input"
            value={hired}
            onChange={(event) => setHired(event.target.value)}
          >
            <option value="">Someone else, or skip</option>
            {replies.map((reply) => (
              <option key={reply.user_id} value={reply.user_id}>
                {reply.name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          If you choose someone who replied, you can review each other from your
          messages.
        </p>
        <button type="submit" className="primary-action">
          Mark as filled
        </button>
      </form>
    </Modal>
  );
}
