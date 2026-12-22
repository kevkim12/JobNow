import { createContext, useContext, useEffect, useState } from "react";
import { SESSION_EXPIRED_EVENT, TOKEN_KEY } from "../api";

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export const AuthProvider = ({ children }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(() =>
    Boolean(window.localStorage.getItem(TOKEN_KEY))
  );

  const login = (token) => {
    window.localStorage.setItem(TOKEN_KEY, token);
    setIsLoggedIn(true);
  };

  const logout = () => {
    window.localStorage.removeItem(TOKEN_KEY);
    setIsLoggedIn(false);
  };

  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED_EVENT, logout);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, logout);
  }, []);

  return (
    <AuthContext.Provider value={{ isLoggedIn, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
