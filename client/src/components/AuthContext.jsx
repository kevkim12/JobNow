import { createContext, useContext, useEffect, useState } from "react";
import api, { SESSION_EXPIRED_EVENT, TOKEN_KEY } from "../api";

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export const AuthProvider = ({ children }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(() =>
    Boolean(window.localStorage.getItem(TOKEN_KEY))
  );
  const [user, setUser] = useState(null);

  const login = (token, account = null) => {
    window.localStorage.setItem(TOKEN_KEY, token);
    setUser(account);
    setIsLoggedIn(true);
  };

  const logout = () => {
    window.localStorage.removeItem(TOKEN_KEY);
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
      .get("/me")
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
