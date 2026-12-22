import { Modal, message } from "antd";
import { useEffect, useState, type FormEvent } from "react";
import api from "../../api";
import { errorText } from "../../constants";
import type { Gig } from "../../types";

export default function InterestModal({
  gig,
  onClose,
  onSent,
}: {
  gig: Gig | null;
  onClose: () => void;
  onSent: () => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [offer, setOffer] = useState("");

  useEffect(() => {
    setText("");
    setOffer("");
  }, [gig]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!gig) return;
    setSending(true);
    try {
      await api.put(`/gigs/${gig.id}/interest`, { message: text, offer });
      message.success("Sent. The poster can now contact you.");
      onSent();
      onClose();
    } catch (error) {
      message.error(errorText(error, "Could not send your interest."));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      title={gig ? `Interested in “${gig.subject}”?` : ""}
      open={Boolean(gig)}
      onCancel={onClose}
      footer={null}
    >
      <form onSubmit={send} className="grid gap-3 pt-2">
        <p className="text-slate-600 dark:text-slate-300">
          The poster will see your name, email address and message.
        </p>
        <label className="field-label">
          Your price in $ (optional, if you want to suggest a different one)
          <input
            type="number"
            min="0"
            step="0.01"
            className="field-input"
            value={offer}
            onChange={(event) => setOffer(event.target.value)}
          />
        </label>
        <label className="field-label">
          Message (optional)
          <textarea
            className="field-input min-h-28"
            maxLength={500}
            placeholder="When are you available?"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <button type="submit" disabled={sending} className="primary-action">
          Send interest
        </button>
      </form>
    </Modal>
  );
}
