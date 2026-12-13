import { Link } from "react-router-dom";
import Loader from "../components/common/Loader.jsx";
import Logo from "../components/common/Logo.jsx";
import useAuth from "../hooks/useAuth.js";

export default function NotFound() {
  const { status } = useAuth();

  if (status === "checking") {
    return <Loader fullScreen label="Checking your session" />;
  }

  const destination = status === "authenticated" ? "/dashboard" : "/login";
  const destinationLabel =
    status === "authenticated" ? "Return to your dashboard" : "Go to sign in";

  return (
    <main className="not-found-page">
      <Logo />
      <p className="eyebrow">404 · Page not found</p>
      <h1>This page isn't here.</h1>
      <p>Let's get you back to your DevTrack workspace.</p>
      <Link className="button button--primary" to={destination}>
        {destinationLabel}
      </Link>
    </main>
  );
}
