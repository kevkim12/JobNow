import { CloseOutlined, SaveOutlined } from "@ant-design/icons";
import { Modal, message } from "antd";
import { useEffect, useState, type FormEvent } from "react";
import api from "../../api";
import { errorText } from "../../constants";
import type { SavedSearch } from "../../types";

const KEYS = ["q", "location", "category", "min_price", "max_price"];

export default function SavedSearches({
  params,
  onApply,
}: {
  params: URLSearchParams;
  onApply: (filters: Record<string, string>) => void;
}) {
  const [searches, setSearches] = useState<SavedSearch[]>([]);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const filters = Object.fromEntries(
    KEYS.filter((key) => params.get(key)).map((key) => [key, params.get(key)!])
  );
  const canSave = Object.keys(filters).length > 0;

  useEffect(() => {
    let isCurrent = true;
    api
      .get<SavedSearch[]>("/searches")
      .then(({ data }) => isCurrent && setSearches(data))
      .catch((error) => console.error("Could not load saved searches:", error));
    return () => {
      isCurrent = false;
    };
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const { data } = await api.post<SavedSearch>("/searches", {
        name,
        filters,
      });
      setSearches((current) => [...current, data]);
      setNaming(false);
      message.success("Saved. We will notify you about new matches.");
    } catch (error) {
      message.error(errorText(error, "Could not save the search."));
    }
  };

  const remove = async (id: number) => {
    try {
      await api.delete(`/searches/${id}`);
      setSearches((current) => current.filter((search) => search.id !== id));
    } catch (error) {
      message.error(errorText(error, "Could not remove the search."));
    }
  };

  // Every filter is set, so ones the saved search lacks are cleared.
  const apply = (search: SavedSearch) =>
    onApply(
      Object.fromEntries(KEYS.map((key) => [key, search.filters[key] ?? ""]))
    );

  if (!canSave && searches.length === 0) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      {searches.length > 0 && (
        <span className="text-sm font-bold text-slate-500 dark:text-slate-400">
          Saved searches
        </span>
      )}
      {searches.map((search) => (
        <span key={search.id} className="inline-flex">
          <button
            type="button"
            className="small-action rounded-r-none"
            onClick={() => apply(search)}
          >
            {search.name}
          </button>
          <button
            type="button"
            className="small-action rounded-l-none border-l-0"
            aria-label={`Delete saved search ${search.name}`}
            onClick={() => remove(search.id)}
          >
            <CloseOutlined />
          </button>
        </span>
      ))}
      {canSave && (
        <button
          type="button"
          className="small-action gap-2"
          onClick={() => {
            setName(Object.values(filters).join(", ").slice(0, 40));
            setNaming(true);
          }}
        >
          <SaveOutlined />
          Save this search
        </button>
      )}
      <Modal
        title="Save this search"
        open={naming}
        onCancel={() => setNaming(false)}
        footer={null}
      >
        <form onSubmit={save} className="grid gap-3 pt-2">
          <label className="field-label">
            Name
            <input
              className="field-input"
              required
              maxLength={40}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            You will get a notification when a new gig matches.
          </p>
          <button type="submit" className="primary-action">
            Save search
          </button>
        </form>
      </Modal>
    </div>
  );
}
