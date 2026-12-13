import { Navigate, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Dashboard.jsx";
import ApplicationDetail from "./pages/ApplicationDetail.jsx";
import ApplicationFormPage from "./pages/ApplicationFormPage.jsx";
import Applications from "./pages/Applications.jsx";
import Login from "./pages/Login.jsx";
import NotFound from "./pages/NotFound.jsx";
import Register from "./pages/Register.jsx";
import ProtectedRoute from "./routes/ProtectedRoute.jsx";
import PublicOnlyRoute from "./routes/PublicOnlyRoute.jsx";
import "./App.css";
import "./styles/applications.css";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <Register />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/applications"
        element={<ProtectedRoute><Applications /></ProtectedRoute>}
      />
      <Route
        path="/applications/new"
        element={<ProtectedRoute><ApplicationFormPage /></ProtectedRoute>}
      />
      <Route
        path="/applications/:id/edit"
        element={<ProtectedRoute><ApplicationFormPage /></ProtectedRoute>}
      />
      <Route
        path="/applications/:id"
        element={<ProtectedRoute><ApplicationDetail /></ProtectedRoute>}
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
