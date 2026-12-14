import { useEffect, useRef, useState } from "react";

const GOOGLE_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let googleScriptPromise = null;
// Google warns if initialize() runs more than once, so it runs once per client ID and always
// calls the handlers of the most recently mounted button.
let initializedClientId = null;
let activeHandlers = null;

function loadGoogleScript() {
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }

  if (!googleScriptPromise) {
    googleScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = GOOGLE_SCRIPT_SRC;
      script.async = true;
      script.onload = resolve;
      script.onerror = () => {
        googleScriptPromise = null;
        reject(new Error("Google sign-in could not be loaded. Check your connection and try again."));
      };
      document.head.appendChild(script);
    });
  }

  return googleScriptPromise;
}

// Renders Google's official button. The credential (ID token) is passed to
// onCredential and is never stored by the client.
export default function GoogleSignInButton({ onCredential, onError, text = "continue_with" }) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const containerRef = useRef(null);
  const handlersRef = useRef({ onCredential, onError });
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    handlersRef.current = { onCredential, onError };
  }, [onCredential, onError]);

  useEffect(() => {
    if (!clientId) {
      return undefined;
    }

    let cancelled = false;

    loadGoogleScript()
      .then(() => {
        if (cancelled || !containerRef.current) {
          return;
        }

        if (initializedClientId !== clientId) {
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: (response) => {
              if (response?.credential) {
                activeHandlers?.current.onCredential(response.credential);
              } else {
                activeHandlers?.current.onError("Google sign-in was cancelled.");
              }
            },
          });
          initializedClientId = clientId;
        }
        activeHandlers = handlersRef;

        containerRef.current.replaceChildren();
        window.google.accounts.id.renderButton(containerRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          width: Math.min(containerRef.current.offsetWidth || 320, 400),
        });
      })
      .catch((error) => {
        if (!cancelled) {
          setLoadError(error.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, text]);

  if (!clientId) {
    return null;
  }

  return (
    <div className="google-sign-in">
      <div className="google-sign-in__button" ref={containerRef} />
      {loadError && (
        <p className="google-sign-in__error" role="alert">
          {loadError}
        </p>
      )}
    </div>
  );
}
