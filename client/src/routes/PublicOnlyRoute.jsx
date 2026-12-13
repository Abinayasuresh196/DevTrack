import { Navigate, Outlet } from "react-router-dom";
import Loader from "../components/common/Loader.jsx";
import useAuth from "../hooks/useAuth.js";

export default function PublicOnlyRoute({ children }) {
  const { status } = useAuth();

  if (status === "checking") {
    return <Loader fullScreen label="Checking your session" />;
  }

  if (status === "authenticated") {
    return <Navigate to="/dashboard" replace />;
  }

  return children ?? <Outlet />;
}
