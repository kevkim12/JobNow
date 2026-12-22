import { Pagination, Spin, message } from "antd";
import { useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../api";
import { PAGE_SIZE, errorText } from "../../constants";
import { useAuth } from "../AuthContext";
import GigCard from "../GigCard";
import { EmptyState } from "../layout/Page";
import FillModal from "./FillModal";
import GigFormModal from "./GigFormModal";
import InterestModal from "./InterestModal";
import ReportModal from "../ReportModal";
import RepliesModal from "./RepliesModal";
import type { GigList as GigListState } from "../../hooks/useGigs";
import type { Gig } from "../../types";

/** A page of gigs from useGigs, with everything a user can do to one. */
export default function GigList({
  list,
  empty,
}: {
  list: GigListState;
  empty: ReactNode;
}) {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [editing, setEditing] = useState<Gig | null>(null);
  const [interest, setInterest] = useState<Gig | null>(null);
  const [replies, setReplies] = useState<Gig | null>(null);
  const [filling, setFilling] = useState<Gig | null>(null);
  const [reporting, setReporting] = useState<Gig | null>(null);

  const run = async (
    request: () => Promise<unknown>,
    failure: string
  ) => {
    try {
      await request();
      list.reload();
    } catch (error) {
      message.error(errorText(error, failure));
    }
  };

  const startInterest = (gig: Gig) => {
    if (isLoggedIn) {
      setInterest(gig);
      return;
    }
    message.info("Please log in to contact the poster.");
    navigate("/login", { state: { from: location.pathname } });
  };

  if (list.error) {
    return (
      <EmptyState title={list.error}>
        <button type="button" className="secondary-action mt-4" onClick={list.reload}>
          Try again
        </button>
      </EmptyState>
    );
  }

  return (
    <>
      <Spin spinning={list.loading}>
        {list.items.length > 0 ? (
          <div className="grid gap-4">
            {list.items.map((gig) => (
              <GigCard
                key={gig.id}
                gig={gig}
                isLoggedIn={isLoggedIn}
                onToggleSaved={() =>
                  run(
                    () =>
                      api[gig.saved ? "delete" : "put"](`/gigs/${gig.id}/saved`),
                    "Could not update your saved gigs."
                  )
                }
                onInterest={startInterest}
                onWithdraw={() =>
                  run(
                    () => api.delete(`/gigs/${gig.id}/interest`),
                    "Could not withdraw."
                  )
                }
                onEdit={setEditing}
                onToggleStatus={() =>
                  gig.status === "open"
                    ? setFilling(gig)
                    : run(
                        () => api.patch(`/gigs/${gig.id}`, { status: "open" }),
                        "Could not update the gig."
                      )
                }
                onDelete={() =>
                  run(() => api.delete(`/gigs/${gig.id}`), "Could not delete the gig.")
                }
                onShowReplies={setReplies}
                onReport={setReporting}
              />
            ))}
          </div>
        ) : (
          !list.loading && empty
        )}
      </Spin>
      <Pagination
        current={list.page}
        total={list.total}
        pageSize={PAGE_SIZE}
        onChange={(page) => list.setFilters({ page })}
        hideOnSinglePage
        showSizeChanger={false}
        className="mt-8 justify-center text-center"
      />
      <GigFormModal
        open={Boolean(editing)}
        gig={editing}
        onClose={() => setEditing(null)}
        onSaved={list.reload}
      />
      <InterestModal
        gig={interest}
        onClose={() => setInterest(null)}
        onSent={list.reload}
      />
      <FillModal
        gig={filling}
        onClose={() => setFilling(null)}
        onFill={(gig, hired) =>
          run(
            () =>
              api.patch(`/gigs/${gig.id}`, {
                status: "filled",
                hired_user_id: hired,
              }),
            "Could not update the gig."
          )
        }
      />
      <ReportModal
        target={reporting && { kind: "gig", id: reporting.id }}
        onClose={() => setReporting(null)}
      />
      <RepliesModal gig={replies} onClose={() => setReplies(null)} />
    </>
  );
}
