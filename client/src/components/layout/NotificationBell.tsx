import { BellOutlined } from "@ant-design/icons";
import { Badge, Popover } from "antd";
import { useState } from "react";
import { NavLink } from "react-router-dom";
import { dateTime } from "../../constants";
import type { Notification } from "../../types";
import { useNotifications } from "../NotificationsContext";

const link = ({ kind, conversation_id, gig_id }: Notification) => {
  if (kind === "match") return `/gigs/${gig_id}`;
  return conversation_id ? `/messages/${conversation_id}` : "/messages";
};

const describe = ({ kind, actor_name, gig_subject }: Notification) => {
  const gig = gig_subject ? `“${gig_subject}”` : "a gig";
  return {
    interest: `${actor_name} is interested in ${gig}`,
    message: `New message from ${actor_name} about ${gig}`,
    hired: `${actor_name} chose you for ${gig}`,
    accepted: `${actor_name} accepted ${gig}`,
    declined: `${actor_name} turned down ${gig}`,
    review: `${actor_name} left you a review for ${gig}`,
    match: `New gig matching your search: ${gig}`,
  }[kind];
};

export default function NotificationBell() {
  const { items, unread, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);

  const list = (
    <div className="max-h-96 w-56 overflow-y-auto sm:w-72">
      {items.length === 0 ? (
        <p className="py-4 text-center text-slate-500 dark:text-slate-400">
          Nothing yet.
        </p>
      ) : (
        <>
          <button
            type="button"
            className="small-action mb-2 w-full"
            disabled={unread === 0}
            onClick={markAllRead}
          >
            Mark all as read
          </button>
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <NavLink
                  to={link(item)}
                  onClick={() => setOpen(false)}
                  className={`mb-1 block rounded-md p-2 text-sm ${
                    item.read
                      ? "text-slate-500 dark:text-slate-400"
                      : "bg-teal-50 font-bold text-slate-900 dark:bg-teal-950 dark:text-slate-100"
                  }`}
                >
                  {describe(item)}
                  <span className="block text-xs font-normal">
                    {dateTime(item.created_at)}
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );

  return (
    <Popover
      content={list}
      title="Notifications"
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={setOpen}
    >
      <Badge count={unread} size="small">
        <button
          type="button"
          className="icon-button"
          aria-label={`Notifications, ${unread} unread`}
        >
          <BellOutlined />
        </button>
      </Badge>
    </Popover>
  );
}
