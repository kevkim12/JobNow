import { lazy, Suspense } from "react";
import { Spin } from "antd";
import {
  createBrowserRouter,
  Route,
  RouterProvider,
  Routes,
} from "react-router-dom";
import { AuthProvider } from "./components/AuthContext";
import GuestOnly from "./components/GuestOnly";
import Home from "./components/Home";
import { NotificationsProvider } from "./components/NotificationsContext";
import Navbar from "./components/layout/Navbar";
import { ThemeProvider } from "./components/ThemeContext";

// Each page is downloaded when first visited. Home loads with the app.
const Activity = lazy(() => import("./components/Activity"));
const Admin = lazy(() => import("./components/Admin"));
const ForgotPassword = lazy(() => import("./components/ForgotPassword"));
const GigDetail = lazy(() => import("./components/GigDetail"));
const Gigs = lazy(() => import("./components/Gigs"));
const JobList = lazy(() => import("./components/JobList"));
const Login = lazy(() => import("./components/Login"));
const Member = lazy(() => import("./components/Member"));
const Messages = lazy(() => import("./components/Messages"));
const MyGigs = lazy(() => import("./components/MyGigs"));
const NotFound = lazy(() => import("./components/NotFound"));
const Profile = lazy(() => import("./components/Profile"));
const RegistrationSuccessful = lazy(() => import("./components/RegistrationSuccessful"));
const ResetPassword = lazy(() => import("./components/ResetPassword"));
const Saved = lazy(() => import("./components/Saved"));
const Signup = lazy(() => import("./components/Signup"));
const VerifyEmail = lazy(() => import("./components/VerifyEmail"));

function Root() {
  return (
    <>
      <AuthProvider>
        <NotificationsProvider>
          <Navbar />
          <Suspense fallback={<Spin className="block py-24 text-center" />}>
          <Routes>
            <Route path="/" element={<Home />} />
              <Route path="/activity" element={<Activity />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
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
            <Route
              path="/login/*"
              element={
                <GuestOnly>
                  <Login />
                </GuestOnly>
              }
            />
            <Route path="/saved/*" element={<Saved />} />
            <Route
              path="/signup/*"
              element={
                <GuestOnly>
                  <Signup />
                </GuestOnly>
              }
            />
            <Route
              path="/registration-successful/*"
              element={<RegistrationSuccessful />}
            />
          </Routes>
          </Suspense>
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
