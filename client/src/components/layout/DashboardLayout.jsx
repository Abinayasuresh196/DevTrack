import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { NavLink, useLocation } from "react-router-dom";
import Button from "../common/Button.jsx";
import Logo from "../common/Logo.jsx";

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "D";
}

export default function DashboardLayout({
  user,
  onLogout,
  isLoggingOut = false,
  children,
}) {
  const location = useLocation();
  const [drawerState, setDrawerState] = useState({
    pathname: location.pathname,
    open: false,
  });
  const drawerOpen =
    drawerState.pathname === location.pathname && drawerState.open;
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);
  const menuButtonRef = useRef(null);
  const dashboardMainRef = useRef(null);
  const wasDrawerOpenRef = useRef(false);
  const setDrawerOpen = useCallback(
    (open) => {
      if (open) {
        setDrawerState({ pathname: location.pathname, open: true });
        return;
      }

      flushSync(() => {
        setDrawerState({ pathname: location.pathname, open: false });
      });
      menuButtonRef.current?.focus();
    },
    [location.pathname],
  );

  useLayoutEffect(() => {
    const dashboardMain = dashboardMainRef.current;

    if (!drawerOpen) {
      if (dashboardMain) {
        dashboardMain.removeAttribute("inert");
        dashboardMain.removeAttribute("aria-hidden");
      }

      if (wasDrawerOpenRef.current) {
        wasDrawerOpenRef.current = false;
        menuButtonRef.current?.focus();
      }
      return undefined;
    }

    wasDrawerOpenRef.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (dashboardMain) {
      dashboardMain.setAttribute("inert", "");
      dashboardMain.setAttribute("aria-hidden", "true");
    }

    const focusableElements = () =>
      drawerRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? [];

    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusable = [...focusableElements()];
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const drawerContainsFocus = drawerRef.current?.contains(
        document.activeElement,
      );

      if (!drawerContainsFocus) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      if (dashboardMain) {
        dashboardMain.removeAttribute("inert");
        dashboardMain.removeAttribute("aria-hidden");
      }
    };
  }, [drawerOpen, setDrawerOpen]);

  return (
    <div className="dashboard-shell">
      {drawerOpen && (
        <button
          className="dashboard-backdrop"
          type="button"
          aria-label="Close navigation"
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside
        className={`dashboard-sidebar${drawerOpen ? " dashboard-sidebar--open" : ""}`}
        id="dashboard-navigation"
        ref={drawerRef}
        role={drawerOpen ? "dialog" : "navigation"}
        aria-modal={drawerOpen ? "true" : undefined}
        aria-label={drawerOpen ? "Mobile navigation" : "Main navigation"}
      >
        <div className="dashboard-sidebar__top">
          <Logo />
          {drawerOpen && (
            <button
              className="button button--ghost dashboard-sidebar__close"
              ref={closeButtonRef}
              type="button"
              aria-label="Close navigation"
              autoFocus
              onClick={() => setDrawerOpen(false)}
            >
              ×
            </button>
          )}
        </div>

        <nav className="dashboard-nav" aria-label="Dashboard">
          <NavLink
            to="/dashboard"
            end
            className={({ isActive }) =>
              `dashboard-nav__link${isActive ? " dashboard-nav__link--active" : ""}`
            }
            onClick={() => setDrawerOpen(false)}
          >
            <span className="dashboard-nav__icon" aria-hidden="true">⌂</span>
            Dashboard
          </NavLink>
          <NavLink
            to="/applications"
            className={({ isActive }) =>
              `dashboard-nav__link${isActive ? " dashboard-nav__link--active" : ""}`
            }
            onClick={() => setDrawerOpen(false)}
          >
            <span className="dashboard-nav__icon" aria-hidden="true">▤</span>
            <span>Applications</span>
          </NavLink>
          <NavLink
            to="/interview-prep"
            className={({ isActive }) =>
              `dashboard-nav__link${isActive ? " dashboard-nav__link--active" : ""}`
            }
            onClick={() => setDrawerOpen(false)}
          >
            <span className="dashboard-nav__icon" aria-hidden="true">✎</span>
            <span>Interview prep</span>
          </NavLink>
          <NavLink
            to="/mock-interview"
            className={({ isActive }) =>
              `dashboard-nav__link${isActive ? " dashboard-nav__link--active" : ""}`
            }
            onClick={() => setDrawerOpen(false)}
          >
            <span className="dashboard-nav__icon" aria-hidden="true">◉</span>
            <span>Mock interview</span>
          </NavLink>
          <NavLink
            to="/communication-test"
            className={({ isActive }) =>
              `dashboard-nav__link${isActive ? " dashboard-nav__link--active" : ""}`
            }
            onClick={() => setDrawerOpen(false)}
          >
            <span className="dashboard-nav__icon" aria-hidden="true">✉</span>
            <span>Communication test</span>
          </NavLink>
        </nav>

        <div className="dashboard-profile">
          <span className="dashboard-profile__avatar" aria-hidden="true">
            {getInitials(user?.name)}
          </span>
          <div className="dashboard-profile__identity">
            <span className="dashboard-profile__name">{user?.name || "DevTrack member"}</span>
            <span className="dashboard-profile__email">{user?.email || ""}</span>
          </div>
          <Button
            className="dashboard-profile__logout"
            variant="ghost"
            disabled={!onLogout || isLoggingOut}
            loading={isLoggingOut}
            loadingLabel="Signing out"
            onClick={onLogout}
          >
            Sign out
          </Button>
        </div>
      </aside>

      <div className="dashboard-main" ref={dashboardMainRef}>
        <header className="dashboard-topbar">
          <button
            className="button button--secondary dashboard-menu-button"
            ref={menuButtonRef}
            type="button"
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            aria-controls="dashboard-navigation"
            onPointerDown={(event) => event.preventDefault()}
            onClick={(event) => {
              event.preventDefault();
              flushSync(() => setDrawerOpen(true));
              closeButtonRef.current?.focus();
            }}
          >
            <span aria-hidden="true">☰</span>
          </button>
          <div className="dashboard-topbar__heading">
            <p className="eyebrow">DevTrack workspace</p>
            <h1>{location.pathname.startsWith("/applications")
              ? "Applications"
              : location.pathname.startsWith("/interview-prep")
                ? "Interview prep"
                : location.pathname.startsWith("/mock-interview")
                  ? "Mock interview"
                  : location.pathname.startsWith("/communication-test")
                    ? "Communication test"
                    : "Dashboard"}</h1>
          </div>
          <div className="dashboard-topbar__user">
            <span>{user?.name || "Welcome"}</span>
            <span className="dashboard-profile__avatar" aria-hidden="true">
              {getInitials(user?.name)}
            </span>
          </div>
        </header>
        <main className="dashboard-content">{children}</main>
      </div>
    </div>
  );
}
