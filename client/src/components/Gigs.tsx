import useGigs from "../hooks/useGigs";
import { useAuth } from "./AuthContext";
import GigFilters from "./gigs/GigFilters";
import GigList from "./gigs/GigList";
import NewGigButton from "./gigs/NewGigButton";
import SavedSearches from "./gigs/SavedSearches";
import Page, { EmptyState } from "./layout/Page";

export default function Gigs() {
  const list = useGigs("all");
  const { isLoggedIn } = useAuth();

  return (
    <Page
      eyebrow="Quick gigs"
      title="Find flexible work nearby."
      intro="Search one-off jobs, local tasks and short projects posted by people who need help now."
      actions={<NewGigButton onSaved={list.reload} />}
    >
      <GigFilters params={list.params} onApply={list.setFilters} />
      {isLoggedIn && (
        <SavedSearches params={list.params} onApply={list.setFilters} />
      )}
      {!list.loading && !list.error && (
        <p className="mb-3 text-sm font-bold text-slate-500 dark:text-slate-400">
          {list.total} {list.total === 1 ? "gig" : "gigs"}
        </p>
      )}
      <GigList
        list={list}
        empty={
          <EmptyState title="No gigs match.">
            Try fewer filters, or post the first one.
          </EmptyState>
        }
      />
    </Page>
  );
}
