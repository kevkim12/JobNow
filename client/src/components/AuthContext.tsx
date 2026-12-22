import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import api, { SESSION_EXPIRED_EVENT, TOKEN_KEY } from "../api";
import { clearJobHistory } from "../jobSearch";
import type { User } from "../types";

interface Auth {
  isLoggedIn: boolean;
  user: User | null;
  setUser: (user: User) => void;
  login: (token: string, account?: User | null) => void;
  logout: () => void;
}

const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return auth;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(() =>
    Boolean(window.localStorage.getItem(TOKEN_KEY))
  );
  const [user, setUser] = useState<User | null>(null);

  const login: Auth["login"] = (token, account = null) => {
    window.localStorage.setItem(TOKEN_KEY, token);
    setUser(account);
    setIsLoggedIn(true);
  };

  const logout = () => {
    window.localStorage.removeItem(TOKEN_KEY);
    // The next person at this browser should not see these searches.
    clearJobHistory();
    setUser(null);
    setIsLoggedIn(false);
  };

  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED_EVENT, logout);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, logout);
  }, []);

  // After a reload only the token is stored, so fetch who it belongs to.
  useEffect(() => {
    if (!isLoggedIn || user) {
      return;
    }
    let isCurrent = true;
    api
      .get<User>("/me")
      .then(({ data }) => isCurrent && setUser(data))
      .catch((error) => console.error("Could not load the account:", error));
    return () => {
      isCurrent = false;
    };
  }, [isLoggedIn, user]);

  return (
    <AuthContext.Provider
      value={{ isLoggedIn, user, setUser, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};
