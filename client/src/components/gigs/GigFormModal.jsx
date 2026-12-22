import { Modal, message } from "antd";
import { useEffect, useState } from "react";
import api from "../../api";
import { CATEGORIES, errorText } from "../../constants";

const EMPTY = {
  subject: "",
  location: "",
  price: "",
  category: "Other",
  description: "",
};

export default function GigFormModal({ open, gig, onClose, onSaved }) {
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setValues(
      gig
        ? Object.fromEntries(
            Object.keys(EMPTY).map((key) => [key, gig[key] ?? ""])
          )
        : EMPTY
    );
  }, [open, gig]);

  const bind = (field) => ({
    value: values[field],
    required: true,
    onChange: (event) =>
      setValues({ ...values, [field]: event.target.value }),
  });

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (gig) {
        await api.patch(`/gigs/${gig.id}`, values);
      } else {
        await api.post("/gigs", values);
      }
      message.success(gig ? "Gig updated." : "Gig posted.");
      onSaved();
      onClose();
    } catch (failure) {
      setError(errorText(failure, "Could not save the gig."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={gig ? "Edit gig" : "Post a gig"}
      open={open}
      onCancel={onClose}
      footer={null}
    >
      <form onSubmit={submit} className="grid gap-3 pt-2">
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <label className="field-label">
          Title
          <input className="field-input" maxLength={100} {...bind("subject")} />
        </label>
        <label className="field-label">
          Location
          <input className="field-input" maxLength={100} {...bind("location")} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field-label">
            Price ($)
            <input
              type="number"
              min="0"
              step="0.01"
              className="field-input"
              {...bind("price")}
            />
          </label>
          <label className="field-label">
            Category
            <select className="field-input" {...bind("category")}>
              {CATEGORIES.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="field-label">
          Description
          <textarea
            className="field-input min-h-32"
            maxLength={2000}
            {...bind("description")}
          />
        </label>
        <button type="submit" disabled={saving} className="primary-action">
          {gig ? "Save changes" : "Post gig"}
        </button>
      </form>
    </Modal>
  );
}
