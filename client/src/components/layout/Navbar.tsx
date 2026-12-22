import {
  CloseOutlined,
  MenuOutlined,
  MoonOutlined,
  SunOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useNotifications } from "../NotificationsContext";
import { useTheme } from "../ThemeContext";
import BrandLogo from "./BrandLogo";
import NotificationBell from "./NotificationBell";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `whitespace-nowrap rounded-md px-3 py-2 text-sm font-bold transition lg:px-2 ${
    isActive
      ? "bg-slate-950 text-white shadow-sm dark:bg-slate-100 dark:text-slate-900"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
  }`;

const mainButton =
  "rounded-md bg-teal-500 px-4 py-2 text-center text-sm font-black text-slate-950 shadow-sm transition hover:bg-teal-400";

export default function Navbar() {
  const { isLoggedIn, user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { unread_messages } = useNotifications();
  const themeLabel = theme === "dark" ? "Use light mode" : "Use dark mode";
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => setOpen(false), [pathname]);

  const links = [
    ["/", "Home"],
    ["/gigs", "Gigs"],
    ["/jobs", "Jobs"],
    ...(isLoggedIn
      ? [
          ["/my-gigs", "My gigs"],
          ["/activity", "Activity"],
          ["/saved", "Saved"],
          [
            "/messages",
            unread_messages ? `Messages (${unread_messages})` : "Messages",
          ],
          ...(user?.isAdmin ? [["/admin", "Admin"]] : []),
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-1000 border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <nav className="content-wrap relative flex min-h-20 flex-wrap items-center justify-between gap-3 py-3">
        <NavLink
          aria-label="JobNow home"
          to="/"
          className="w-fit rounded-md focus:outline-none focus:ring-4 focus:ring-teal-100"
        >
          <BrandLogo />
        </NavLink>
        <div className="order-none ml-auto flex items-center gap-2 lg:order-last lg:ml-0">
          {user && (
            <NavLink
              to="/profile"
              title="Your profile"
              className="small-action gap-2"
            >
              <UserOutlined />
              <span className="max-w-24 truncate sm:max-w-40">{user.name}</span>
            </NavLink>
          )}
          {isLoggedIn && <NotificationBell />}
          <button
            type="button"
            className="icon-button"
            aria-label={themeLabel}
            title={themeLabel}
            onClick={toggle}
          >
            {theme === "dark" ? <SunOutlined /> : <MoonOutlined />}
          </button>
        <button
          type="button"
          className="icon-button lg:hidden"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <CloseOutlined /> : <MenuOutlined />}
        </button>
        </div>
        <div
          className={`${
            open ? "flex" : "hidden"
          } w-full flex-col gap-1 lg:flex lg:w-auto lg:flex-row lg:items-center ${
            // With only a few links there is room to center them on the page,
            // regardless of how wide the logo and buttons either side are.
            isLoggedIn
              ? ""
              : "lg:absolute lg:left-1/2 lg:-translate-x-1/2 lg:gap-8"
          }`}
        >
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === "/"} className={(state) =>
                `${navLinkClass(state)} ${to === "/" ? "lg:hidden" : ""} ${
                  isLoggedIn ? "" : "lg:!px-4"
                }`
              }
            >
              {label}
            </NavLink>
          ))}
          {isLoggedIn ? (
            <button
              type="button"
              className={`${mainButton} lg:ml-2`}
              onClick={() => {
                logout();
                navigate("/login");
              }}
            >
              Log out
            </button>
          ) : (
            <NavLink to="/login" className={`${mainButton} lg:!px-6`}>
              Log in
            </NavLink>
          )}
        </div>
      </nav>
    </header>
  );
}
