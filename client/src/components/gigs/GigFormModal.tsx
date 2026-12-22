import { Modal, message } from "antd";
import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import api from "../../api";
import {
  CATEGORIES,
  MAX_PHOTOS,
  MAX_PHOTO_BYTES,
  errorText,
  photoUrl,
} from "../../constants";
import type { Gig } from "../../types";

const EMPTY = {
  subject: "",
  location: "",
  price: "",
  category: "Other",
  description: "",
  needed_date: "",
};

type Field = keyof typeof EMPTY;

interface GigFormModalProps {
  open: boolean;
  gig?: Gig | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function GigFormModal({
  open,
  gig,
  onClose,
  onSaved,
}: GigFormModalProps) {
  const [values, setValues] = useState(EMPTY);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [kept, setKept] = useState<number[]>([]);

  useEffect(() => {
    if (!open) return;
    setError("");
    setFiles([]);
    setKept(gig?.photos ?? []);
    setValues(
      gig
        ? Object.fromEntries(
            (Object.keys(EMPTY) as Field[]).map((key) => [
              key,
              String(gig[key] ?? ""),
            ])
          ) as typeof EMPTY
        : EMPTY
    );
  }, [open, gig]);

  const bind = (field: Field) => ({
    value: values[field],
    required: true,
    onChange: (
      event: ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >
    ) =>
      setValues({ ...values, [field]: event.target.value }),
  });

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []);
    const room = MAX_PHOTOS - kept.length;
    if (chosen.length > room) {
      setError(`A gig can have up to ${MAX_PHOTOS} photos.`);
    } else if (chosen.some((file) => file.size > MAX_PHOTO_BYTES)) {
      setError("Each photo must be 5 MB or smaller.");
    } else {
      setError("");
      setFiles(chosen);
      return;
    }
    event.target.value = "";
    setFiles([]);
  };

  // Photos are saved after the gig, which must exist first.
  const savePhotos = async (id: number) => {
    const removed = (gig?.photos ?? []).filter((photo) => !kept.includes(photo));
    for (const photo of removed) {
      await api.delete(`/gigs/${id}/photos/${photo}`);
    }
    for (const file of files) {
      const form = new FormData();
      form.append("photo", file);
      await api.post(`/gigs/${id}/photos`, form);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = gig
        ? await api.patch<Gig>(`/gigs/${gig.id}`, values)
        : await api.post<Gig>("/gigs", values);
      try {
        await savePhotos(data.id);
        message.success(gig ? "Gig updated." : "Gig posted.");
      } catch (failure) {
        // The gig is saved; closing avoids posting it twice on a retry.
        message.warning(
          errorText(failure, "The gig was saved, but a photo was not.")
        );
      }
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
          Date needed (optional)
          <input
            type="date"
            className="field-input"
            {...bind("needed_date")}
            required={false}
          />
        </label>
        <label className="field-label">
          Description
          <textarea
            className="field-input min-h-32"
            maxLength={2000}
            {...bind("description")}
          />
        </label>
        {kept.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {kept.map((id) => (
              <li key={id} className="grid gap-1">
                <img
                  src={photoUrl(id)}
                  alt=""
                  className="h-20 w-20 rounded-md object-cover"
                />
                <button
                  type="button"
                  className="small-action"
                  onClick={() => setKept(kept.filter((photo) => photo !== id))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        {kept.length < MAX_PHOTOS && (
          <label className="field-label">
            Photos (up to {MAX_PHOTOS})
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="field-input"
              onChange={choose}
            />
          </label>
        )}
        <button type="submit" disabled={saving} className="primary-action">
          {gig ? "Save changes" : "Post gig"}
        </button>
      </form>
    </Modal>
  );
}
