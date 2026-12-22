import { NavLink, useSearchParams } from "react-router-dom";
import useGigs from "../hooks/useGigs";
import { useAuth } from "./AuthContext";
import GigList from "./gigs/GigList";
import JobTracker from "./jobs/JobTracker";
import Page, { EmptyState, SignInPrompt } from "./layout/Page";

function SavedGigs() {
  const list = useGigs("saved");
  return (
    <GigList
      list={list}
      empty={
        <EmptyState title="No saved gigs yet.">
          <NavLink to="/gigs" className="secondary-action mt-4">
            Browse gigs
          </NavLink>
        </EmptyState>
      }
    />
  );
}

export default function Saved() {
  const { isLoggedIn } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "jobs" ? "jobs" : "gigs";

  return (
    <Page
      eyebrow="Saved"
      title="Your shortlist."
      intro="Keep the gigs and jobs worth revisiting in one place."
    >
      {isLoggedIn ? (
        <>
          <div role="tablist" className="mb-5 flex gap-2">
            {["gigs", "jobs"].map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={tab === name}
                className={`small-action capitalize ${
                  tab === name ? "small-action-main" : ""
                }`}
                onClick={() => setParams(name === "jobs" ? { tab: name } : {})}
              >
                {name}
              </button>
            ))}
          </div>
          {tab === "gigs" ? <SavedGigs /> : <JobTracker />}
        </>
      ) : (
        <SignInPrompt>
          Log in to see the gigs and jobs you have saved.
        </SignInPrompt>
      )}
    </Page>
  );
}
