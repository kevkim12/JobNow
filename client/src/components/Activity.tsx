import { Spin } from "antd";
import { NavLink } from "react-router-dom";
import { dayLabel } from "../constants";
import usePolling from "../hooks/usePolling";
import type { Activity as Item } from "../types";
import { useAuth } from "./AuthContext";
import Page, { EmptyState, SignInPrompt } from "./layout/Page";

const STAGES: [Item["stage"], string][] = [
  ["offered", "Waiting for your answer"],
  ["hired", "Coming up"],
  ["waiting", "Waiting to hear back"],
  ["completed", "Completed"],
  ["closed", "Filled by someone else"],
];

function List() {
  const { data, error } = usePolling<Item[]>("/activity", 30);

  if (error) return <EmptyState title={error} />;
  if (!data) return <Spin className="block py-16 text-center" />;
  if (data.length === 0) {
    return (
      <EmptyState title="Nothing here yet.">
        <NavLink to="/gigs" className="secondary-action mt-4">
          Browse gigs
        </NavLink>
      </EmptyState>
    );
  }

  return (
    <div className="grid gap-6">
      {STAGES.map(([stage, title]) => {
        const items = data.filter((item) => item.stage === stage);
        if (items.length === 0) return null;
        return (
          <section key={stage}>
            <h2 className="mb-2 text-xl font-black">{title}</h2>
            <ul className="grid gap-2">
              {items.map((item) => (
                <li key={item.conversation_id}>
                  <NavLink
                    to={`/messages/${item.conversation_id}`}
                    className="surface-card flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:border-teal-400"
                  >
                    <span className="mr-auto font-bold">{item.subject}</span>
                    <span>{item.location}</span>
                    {item.needed_date && (
                      <span>By {dayLabel(item.needed_date)}</span>
                    )}
                    {(item.offer ?? item.price) !== null && (
                      <span className="font-black">
                        ${item.offer ?? item.price}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export default function Activity() {
  const { isLoggedIn } = useAuth();
  return (
    <Page eyebrow="Activity" title="Gigs you have replied to.">
      {isLoggedIn ? (
        <List />
      ) : (
        <SignInPrompt>Log in to see your activity.</SignInPrompt>
      )}
    </Page>
  );
}
