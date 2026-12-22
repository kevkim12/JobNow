import { Modal, message } from "antd";
import { useEffect, useState, type FormEvent } from "react";
import api from "../api";
import { errorText } from "../constants";

export default function ReportModal({
  target,
  onClose,
}: {
  target: { kind: "gig" | "user"; id: number } | null;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const open = Boolean(target);

  useEffect(() => setReason(""), [open]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!target) return;
    try {
      await api.post("/reports", { ...target, reason });
      message.success("Thank you. An administrator will look at it.");
      onClose();
    } catch (error) {
      message.error(errorText(error, "Could not send the report."));
    }
  };

  return (
    <Modal
      title={target?.kind === "user" ? "Report this member" : "Report this gig"}
      open={open}
      onCancel={onClose}
      footer={null}
    >
      <form onSubmit={submit} className="grid gap-3 pt-2">
        <label className="field-label">
          What is wrong?
          <textarea
            required
            maxLength={500}
            className="field-input min-h-28"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <button type="submit" className="primary-action">
          Send report
        </button>
      </form>
    </Modal>
  );
}
