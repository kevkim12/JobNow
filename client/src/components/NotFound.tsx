import { NavLink } from "react-router-dom";
import Page, { EmptyState } from "./layout/Page";

export default function NotFound() {
  return (
    <Page eyebrow="404" title="Page not found.">
      <EmptyState title="There is nothing at this address.">
        <NavLink to="/" className="primary-action mt-4">
          Go home
        </NavLink>
      </EmptyState>
    </Page>
  );
}
