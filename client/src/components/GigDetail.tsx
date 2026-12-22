import { NavLink, useParams } from "react-router-dom";
import usePolling from "../hooks/usePolling";
import type { GigList as GigListState } from "../hooks/useGigs";
import type { Gig } from "../types";
import GigList from "./gigs/GigList";
import Page, { EmptyState } from "./layout/Page";

export default function GigDetail() {
  const { id } = useParams();
  const { data, error, reload } = usePolling<Gig>(`/gigs/${id}`, 60);

  // One gig, shaped as a list so it has the same actions as everywhere else.
  const list: GigListState = {
    items: data ? [data] : [],
    total: data ? 1 : 0,
    params: new URLSearchParams(),
    page: 1,
    loading: !data && !error,
    error: "",
    reload: () => {
      reload();
    },
    setFilters: () => {},
  };

  return (
    <Page
      eyebrow="Gig"
      title={data?.subject ?? "Gig details"}
      actions={
        <NavLink to="/gigs" className="secondary-action">
          All gigs
        </NavLink>
      }
    >
      {error ? (
        <EmptyState title={error} />
      ) : (
        <GigList list={list} empty={null} />
      )}
    </Page>
  );
}
