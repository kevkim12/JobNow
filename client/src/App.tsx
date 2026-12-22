import {
  createBrowserRouter,
  Route,
  RouterProvider,
  Routes,
} from "react-router-dom";
import { AuthProvider } from "./components/AuthContext";
import Gigs from "./components/Gigs";
import Home from "./components/Home";
import ForgotPassword from "./components/ForgotPassword";
import GigDetail from "./components/GigDetail";
import JobList from "./components/JobList";
import Member from "./components/Member";
import Messages from "./components/Messages";
import MyGigs from "./components/MyGigs";
import NotFound from "./components/NotFound";
import { NotificationsProvider } from "./components/NotificationsContext";
import Profile from "./components/Profile";
import ResetPassword from "./components/ResetPassword";
import Navbar from "./components/layout/Navbar";
import Login from "./components/Login";
import RegistrationSuccessful from "./components/RegistrationSuccessful";
import Saved from "./components/Saved";
import Signup from "./components/Signup";
import { ThemeProvider } from "./components/ThemeContext";

function Root() {
  return (
    <>
      <AuthProvider>
        <NotificationsProvider>
          <Navbar />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/my-gigs" element={<MyGigs />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/messages/:id" element={<Messages />} />
            <Route path="/users/:id" element={<Member />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="*" element={<NotFound />} />
            <Route path="/gigs" element={<Gigs />} />
            <Route path="/gigs/:id" element={<GigDetail />} />
            <Route path="/jobs/*" element={<JobList />} />
            <Route path="/login/*" element={<Login />} />
            <Route path="/saved/*" element={<Saved />} />
            <Route path="/signup/*" element={<Signup />} />
            <Route
              path="/registration-successful/*"
              element={<RegistrationSuccessful />}
            />
          </Routes>
        </NotificationsProvider>
      </AuthProvider>
    </>
  );
}

const router = createBrowserRouter([{ path: "*", Component: Root }]);

function App() {
  return (
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  );
}

export default App;
