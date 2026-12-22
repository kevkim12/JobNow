import { Popconfirm, Spin, message } from "antd";
import { NavLink } from "react-router-dom";
import api from "../api";
import { dateTime, errorText } from "../constants";
import usePolling from "../hooks/usePolling";
import type { Report } from "../types";
import { useAuth } from "./AuthContext";
import Page, { EmptyState } from "./layout/Page";

function Reports() {
  const { data, error, reload } = usePolling<Report[]>("/admin/reports", 30);

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      await reload();
    } catch (failure) {
      message.error(errorText(failure, "That did not work."));
    }
  };

  if (error) return <EmptyState title={error} />;
  if (!data) return <Spin className="block py-16 text-center" />;
  if (data.length === 0) return <EmptyState title="No open reports." />;

  return (
    <ul className="grid gap-4">
      {data.map((report) => (
        <li key={report.id} className="surface-card grid gap-2 p-4">
          <p className="font-black">
            {report.gig_id ? `Gig: ${report.gig_subject}` : "Member"}
            {" · "}
            <NavLink to={`/users/${report.user_id}`} className="underline">
              {report.user_name ?? "No owner"}
            </NavLink>
          </p>
          {report.gig_description && (
            <p className="whitespace-pre-line break-words">
              {report.gig_description}
            </p>
          )}
          <p className="break-words">
            <strong>Reason:</strong> {report.reason}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            From {report.reporter_name ?? "a deleted account"} ·{" "}
            {dateTime(report.created_at)}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="small-action"
              onClick={() =>
                run(() => api.post(`/admin/reports/${report.id}/resolve`))
              }
            >
              Dismiss
            </button>
            {report.gig_id && (
              <Popconfirm
                title="Remove this gig?"
                onConfirm={() =>
                  run(() => api.delete(`/admin/gigs/${report.gig_id}`))
                }
              >
                <button type="button" className="small-action">
                  Remove gig
                </button>
              </Popconfirm>
            )}
            {report.user_id && (
              <Popconfirm
                title="Delete this account and everything in it?"
                onConfirm={() =>
                  run(() => api.delete(`/admin/users/${report.user_id}`))
                }
              >
                <button type="button" className="small-action">
                  Delete account
                </button>
              </Popconfirm>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Admin() {
  const { user } = useAuth();
  return (
    <Page eyebrow="Admin" title="Reports.">
      {user?.isAdmin ? (
        <Reports />
      ) : (
        <EmptyState title="Administrators only." />
      )}
    </Page>
  );
}
