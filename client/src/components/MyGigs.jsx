import useGigs from "../hooks/useGigs";
import { useAuth } from "./AuthContext";
import GigList from "./gigs/GigList";
import NewGigButton from "./gigs/NewGigButton";
import Page, { EmptyState, SignInPrompt } from "./layout/Page";

export default function MyGigs() {
  const { isLoggedIn } = useAuth();
  const list = useGigs("mine", isLoggedIn);

  return (
    <Page
      eyebrow="My gigs"
      title="Gigs you have posted."
      intro="Edit them, see who replied, and mark them filled when you have found someone."
      actions={isLoggedIn && <NewGigButton onSaved={list.reload} />}
    >
      {isLoggedIn ? (
        <GigList
          list={list}
          empty={
            <EmptyState title="You have not posted a gig yet.">
              Use “Post a gig” to add your first one.
            </EmptyState>
          }
        />
      ) : (
        <SignInPrompt>Log in to see the gigs you have posted.</SignInPrompt>
      )}
    </Page>
  );
}
