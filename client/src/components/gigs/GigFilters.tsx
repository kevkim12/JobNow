import { SearchOutlined } from "@ant-design/icons";
import { useEffect, useState, type ChangeEvent } from "react";
import { CATEGORIES } from "../../constants";

const FIELDS = ["q", "location", "category", "min_price", "max_price", "sort"] as const;

type Field = (typeof FIELDS)[number];
type Values = Record<Field, string>;

const read = (params: URLSearchParams) =>
  Object.fromEntries(
    FIELDS.map((field) => [field, params.get(field) || ""])
  ) as Values;

export default function GigFilters({
  params,
  onApply,
}: {
  params: URLSearchParams;
  onApply: (values: Values) => void;
}) {
  const [values, setValues] = useState(() => read(params));
  // Small screens show only the keyword box until asked for more.
  const [expanded, setExpanded] = useState(false);
  const extra = expanded ? "" : "hidden sm:block";
  const active = FIELDS.filter((field) => field !== "q" && params.get(field));

  // Keep the inputs right when the browser's back button changes the address.
  useEffect(() => setValues(read(params)), [params]);

  const bind = (field: Field) => ({
    value: values[field],
    onChange: (event: ChangeEvent<HTMLInputElement>) =>
      setValues({ ...values, [field]: event.target.value }),
  });
  // Menus apply at once; typed fields apply on submit.
  const choose = (field: Field) => (event: ChangeEvent<HTMLSelectElement>) => {
    const next = { ...values, [field]: event.target.value };
    setValues(next);
    onApply(next);
  };

  return (
    <form
      role="search"
      className="surface-card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(values);
      }}
    >
      <input
        type="search"
        aria-label="Search gigs"
        placeholder="Search by title, name or keyword"
        className="field-input lg:col-span-4"
        {...bind("q")}
      />
      <button
        type="button"
        className="small-action sm:hidden"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "Hide filters" : "Filters"}
        {active.length > 0 && ` (${active.length})`}
      </button>
      <input
        aria-label="Location"
        placeholder="Location"
        className={`field-input lg:col-span-2 ${extra}`}
        {...bind("location")}
      />
      <select
        aria-label="Category"
        className={`field-input lg:col-span-2 ${extra}`}
        value={values.category}
        onChange={choose("category")}
      >
        <option value="">All categories</option>
        {CATEGORIES.map((category) => (
          <option key={category}>{category}</option>
        ))}
      </select>
      <input
        type="number"
        min="0"
        aria-label="Minimum price"
        placeholder="Min $"
        className={`field-input ${extra}`}
        {...bind("min_price")}
      />
      <input
        type="number"
        min="0"
        aria-label="Maximum price"
        placeholder="Max $"
        className={`field-input ${extra}`}
        {...bind("max_price")}
      />
      <select
        aria-label="Sort by"
        className={`field-input ${extra}`}
        value={values.sort}
        onChange={choose("sort")}
      >
        <option value="">Newest</option>
        <option value="price_asc">Price: low to high</option>
        <option value="price_desc">Price: high to low</option>
      </select>
      <button type="submit" className="primary-action">
        <SearchOutlined />
        Search
      </button>
    </form>
  );
}
