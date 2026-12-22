import { ArrowLeftOutlined, SendOutlined, StarFilled, StarOutlined } from "@ant-design/icons";
import { Spin, message as toast } from "antd";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { NavLink, useParams } from "react-router-dom";
import api from "../api";
import { dateTime, errorText } from "../constants";
import usePolling from "../hooks/usePolling";
import type { Conversation, Message, Thread } from "../types";
import { useAuth } from "./AuthContext";
import Page, { EmptyState, SignInPrompt } from "./layout/Page";
import { useNotifications } from "./NotificationsContext";

function ReviewForm({ id, name, onDone }: { id: number; name: string; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!rating) {
      toast.error("Choose a star rating.");
      return;
    }
    try {
      await api.post(`/conversations/${id}/review`, { rating, comment });
      toast.success("Review posted.");
      onDone();
    } catch (error) {
      toast.error(errorText(error, "Could not post your review."));
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-2 border-b border-slate-200 p-4 dark:border-slate-700">
      <p className="font-bold">How was working with {name}?</p>
      <div role="radiogroup" aria-label="Rating" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={rating === value}
            aria-label={`${value} star${value > 1 ? "s" : ""}`}
            className="rounded p-1 text-2xl text-amber-500 focus:outline-none focus:ring-2 focus:ring-teal-400"
            onClick={() => setRating(value)}
          >
            {value <= rating ? <StarFilled /> : <StarOutlined />}
          </button>
        ))}
      </div>
      <textarea
        aria-label="Comment"
        placeholder="Comment (optional). Reviews are public."
        maxLength={500}
        className="field-input"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
      />
      <button type="submit" className="primary-action">
        Post review
      </button>
    </form>
  );
}

function ThreadView({ id, onChange }: { id: string; onChange: () => void }) {
  const { data: thread, error, reload } = usePolling<Thread>(`/conversations/${id}`, 5);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const newest = thread?.messages[thread.messages.length - 1]?.id ?? 0;
  const [older, setOlder] = useState<Message[]>([]);
  const [moreOlder, setMoreOlder] = useState<boolean | null>(null);
  // Refreshes only carry the latest page, so keep what has been seen.
  const seen = useRef(new Map<number, Message>());
  thread?.messages.forEach((item) => seen.current.set(item.id, item));
  older.forEach((item) => seen.current.set(item.id, item));
  const messages = [...seen.current.values()].sort((a, b) => a.id - b.id);
  const hasMore = moreOlder ?? thread?.has_more ?? false;

  const loadEarlier = async () => {
    try {
      const { data } = await api.get<{ messages: Message[]; has_more: boolean }>(
        `/conversations/${id}/messages`,
        { params: { before: messages[0].id } }
      );
      setOlder((current) => [...data.messages, ...current]);
      setMoreOlder(data.has_more);
    } catch (failure) {
      toast.error(errorText(failure, "Could not load earlier messages."));
    }
  };

  const answer = async (accept: boolean) => {
    try {
      await api.post(`/conversations/${id}/hire`, { accept });
      toast.success(accept ? "Accepted." : "Declined.");
    } catch (failure) {
      toast.error(errorText(failure, "Could not send your answer."));
    }
    await reload();
  };

  useEffect(() => setDraft(""), [id]);

  // Opening a thread marks it read, so refresh the badges and the list.
  useEffect(() => {
    if (!newest) return;
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
    onChange();
  }, [id, newest]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await api.post(`/conversations/${id}/messages`, { body });
      setDraft("");
      await reload();
    } catch (failure) {
      toast.error(errorText(failure, "Could not send your message."));
    } finally {
      setSending(false);
    }
  };

  if (error) return <EmptyState title={error} />;
  if (!thread) return <Spin className="block py-16 text-center" />;

  return (
    <div className="surface-card flex flex-col">
      <header className="flex items-center gap-3 border-b border-slate-200 p-4 dark:border-slate-700">
        <NavLink to="/messages" aria-label="All messages" className="icon-button md:hidden">
          <ArrowLeftOutlined />
        </NavLink>
        <div className="min-w-0">
          <NavLink to={`/users/${thread.other_id}`} className="font-black hover:underline">
            {thread.other_name}
          </NavLink>
          <p className="truncate text-sm text-slate-500 dark:text-slate-400">
            {thread.offer !== null && `Offered $${thread.offer} · `}
            {thread.gig_subject}
            {thread.gig_status === "filled" && " · Filled"}
          </p>
        </div>
      </header>
      {thread.hire_pending && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-4 dark:border-slate-700">
          <p className="mr-auto font-bold">
            {thread.other_name} chose you for this gig.
          </p>
          <button type="button" className="small-action small-action-main" onClick={() => answer(true)}>
            Accept
          </button>
          <button type="button" className="small-action" onClick={() => answer(false)}>
            Decline
          </button>
        </div>
      )}
      {thread.can_review && (
        <ReviewForm id={thread.id} name={thread.other_name} onDone={reload} />
      )}
      <div ref={scroller} role="log" className="flex h-96 flex-col gap-3 overflow-y-auto p-4">
        {hasMore && (
          <button type="button" className="small-action self-center" onClick={loadEarlier}>
            Load earlier messages
          </button>
        )}
        {messages.length === 0 && (
          <p className="m-auto text-slate-500 dark:text-slate-400">No messages yet. Say hello.</p>
        )}
        {messages.map((item) => (
          <div
            key={item.id}
            className={`max-w-[80%] rounded-lg px-3 py-2 ${
              item.mine
                ? "self-end bg-teal-500 text-slate-950"
                : "self-start bg-slate-100 dark:bg-slate-800"
            }`}
          >
            <p className="whitespace-pre-line break-words">{item.body}</p>
            <p className="mt-1 text-xs opacity-70">{dateTime(item.created_at)}</p>
          </div>
        ))}
      </div>
      {thread.blocked ? (
        <p className="border-t border-slate-200 p-4 text-center font-bold dark:border-slate-700">
          {thread.blocked_by_me
            ? "You blocked this member. Unblock them on their profile to reply."
            : "You cannot message this member."}
        </p>
      ) : (
      <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-3 dark:border-slate-700">
        <input
          aria-label="Message"
          placeholder="Write a message"
          maxLength={1000}
          className="field-input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="submit" className="primary-action" disabled={sending || !draft.trim()} aria-label="Send">
          <SendOutlined />
        </button>
      </form>
      )}
    </div>
  );
}

function Inbox({ id }: { id?: string }) {
  const { data: conversations, error, reload } = usePolling<Conversation[]>("/conversations", 15);
  const notifications = useNotifications();

  const refresh = () => {
    reload();
    notifications.reload();
  };

  if (error) return <EmptyState title={error} />;
  if (!conversations) return <Spin className="block py-16 text-center" />;
  if (conversations.length === 0 && !id) {
    return (
      <EmptyState title="No messages yet.">
        A conversation starts when someone says they are interested in a gig.
        <br />
        <NavLink to="/gigs" className="secondary-action mt-4">
          Browse gigs
        </NavLink>
      </EmptyState>
    );
  }

  return (
    <div className="grid items-start gap-4 md:grid-cols-[18rem_1fr]">
      {/* On a phone, show the list or the open thread, not both. */}
      <ul className={`gap-2 ${id ? "hidden md:grid" : "grid"}`}>
        {conversations.map((conversation) => (
          <li key={conversation.id} className="min-w-0">
            <NavLink
              to={`/messages/${conversation.id}`}
              className={({ isActive }) =>
                `surface-card block p-3 transition hover:border-teal-400 ${
                  isActive ? "!border-teal-500" : ""
                }`
              }
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-black">{conversation.other_name}</span>
                {conversation.unread > 0 && (
                  <span className="tag bg-teal-500 text-slate-950">{conversation.unread} new</span>
                )}
              </div>
              <p className="truncate text-xs font-bold text-teal-700 dark:text-teal-300">
                {conversation.gig_subject}
              </p>
              <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                {conversation.last_message || "No messages yet"}
              </p>
            </NavLink>
          </li>
        ))}
      </ul>
      {id ? (
        <ThreadView key={id} id={id} onChange={refresh} />
      ) : (
        <div className="hidden md:block">
          <EmptyState title="Choose a conversation." />
        </div>
      )}
    </div>
  );
}

export default function Messages() {
  const { isLoggedIn } = useAuth();
  const { id } = useParams();

  return (
    <Page eyebrow="Messages" title="Your conversations.">
      {isLoggedIn ? (
        <Inbox id={id} />
      ) : (
        <SignInPrompt>Log in to read your messages.</SignInPrompt>
      )}
    </Page>
  );
}
