import {
  BookFilled,
  BookOutlined,
  CalendarOutlined,
  EnvironmentOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Image, Popconfirm } from "antd";
import { NavLink } from "react-router-dom";
import { dayLabel, photoUrl } from "../constants";
import type { Gig } from "../types";
import Stars from "./Stars";

function getInitials(name = "") {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return "JN";
  }

  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function getPriceLabel(price: number | null | undefined) {
  if (price === undefined || price === null) {
    return "Open rate";
  }
  return `$${Number(price).toLocaleString("en-US")}`;
}

function getDateLabel(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

type GigAction = (gig: Gig) => void;

interface GigCardProps {
  gig: Gig;
  isLoggedIn?: boolean;
  onToggleSaved?: GigAction;
  onInterest?: GigAction;
  onWithdraw?: GigAction;
  onEdit?: GigAction;
  onToggleStatus?: GigAction;
  onDelete?: GigAction;
  onShowReplies?: GigAction;
  onReport?: GigAction;
}

export default function GigCard({
  gig,
  isLoggedIn,
  onToggleSaved,
  onInterest,
  onWithdraw,
  onEdit,
  onToggleStatus,
  onDelete,
  onShowReplies,
  onReport,
}: GigCardProps) {
  const name = gig.name || "JobNow member";
  const filled = gig.status === "filled";

  return (
    <article className="surface-card flex gap-4 p-5 transition hover:shadow-md">
      <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-md bg-slate-950 font-black text-teal-300 sm:flex">
        {getInitials(name)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="tag bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                {gig.category}
              </span>
              {filled && (
                <span className="tag bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300">Filled</span>
              )}
              {gig.expired && !filled && (
                <span className="tag bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                  Expired
                </span>
              )}
              {gig.hire_status === "pending" && (
                <span className="tag bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300">
                  Waiting for their answer
                </span>
              )}
              {gig.owned && (
                <span className="tag bg-slate-950 text-white dark:bg-slate-100 dark:text-slate-900">Your gig</span>
              )}
            </div>
            <h2 className="mt-2 break-words text-xl font-black text-slate-950 dark:text-slate-100">
              <NavLink to={`/gigs/${gig.id}`} className="hover:underline">
                {gig.subject}
              </NavLink>
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-md bg-orange-100 px-3 py-2 text-sm font-black text-orange-700 dark:bg-orange-950 dark:text-orange-300">
              {getPriceLabel(gig.price)}
            </span>
            {isLoggedIn && onToggleSaved && (
              <button
                type="button"
                aria-label={gig.saved ? "Remove saved gig" : "Save gig"}
                className={`icon-button ${gig.saved ? "icon-button-on" : ""}`}
                onClick={() => onToggleSaved(gig)}
              >
                {gig.saved ? <BookFilled /> : <BookOutlined />}
              </button>
            )}
          </div>
        </div>

        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
          <span>
            <UserOutlined />{" "}
            {gig.poster_id ? (
              <NavLink to={`/users/${gig.poster_id}`} className="hover:underline">
                {name}
              </NavLink>
            ) : (
              name
            )}
          </span>
          {gig.poster_rating !== null && (
            <Stars rating={gig.poster_rating} count={gig.poster_reviews} />
          )}
          <span>
            <EnvironmentOutlined /> {gig.location}
          </span>
          {gig.created_at && (
            <span>
              <CalendarOutlined /> {getDateLabel(gig.created_at)}
            </span>
          )}
        </p>
        {gig.needed_date && (
          <p className="mt-2 text-sm font-bold text-teal-700 dark:text-teal-300">
            Needed by {dayLabel(gig.needed_date)}
          </p>
        )}
        <p className="mt-3 whitespace-pre-line break-words leading-7 text-slate-700 dark:text-slate-300">
          {gig.description}
        </p>

        {gig.photos.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Image.PreviewGroup>
              {gig.photos.map((id, index) => (
                <Image
                  key={id}
                  src={photoUrl(id)}
                  alt={`Photo ${index + 1} of ${gig.subject}`}
                  width={96}
                  height={96}
                  className="rounded-md object-cover"
                />
              ))}
            </Image.PreviewGroup>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {gig.owned ? (
            <>
              <button
                type="button"
                className="small-action"
                onClick={() => onShowReplies?.(gig)}
              >
                Replies ({gig.interest_count})
              </button>
              <button
                type="button"
                className="small-action"
                onClick={() => onEdit?.(gig)}
              >
                Edit
              </button>
              <button
                type="button"
                className="small-action"
                onClick={() => onToggleStatus?.(gig)}
              >
                {filled ? "Reopen" : "Mark as filled"}
              </button>
              <Popconfirm
                title="Delete this gig?"
                description="This cannot be undone."
                okText="Delete"
                okButtonProps={{ danger: true }}
                onConfirm={() => onDelete?.(gig)}
              >
                <button type="button" className="small-action text-red-700 dark:text-red-300">
                  Delete
                </button>
              </Popconfirm>
            </>
          ) : gig.interested ? (
            <>
              <span className="tag bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200">
                Interest sent
              </span>
              {gig.conversation_id && (
                <NavLink
                  to={`/messages/${gig.conversation_id}`}
                  className="small-action"
                >
                  Message
                </NavLink>
              )}
              <button
                type="button"
                className="small-action"
                onClick={() => onWithdraw?.(gig)}
              >
                Withdraw
              </button>
            </>
          ) : (
            !filled &&
            !gig.expired &&
            gig.poster_id !== null && (
              <button
                type="button"
                className="small-action small-action-main"
                onClick={() => onInterest?.(gig)}
              >
                I&apos;m interested
              </button>
            )
          )}
          {!gig.owned && isLoggedIn && onReport && (
            <button
              type="button"
              className="ml-auto text-sm font-bold text-slate-500 underline dark:text-slate-400"
              onClick={() => onReport(gig)}
            >
              Report
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
