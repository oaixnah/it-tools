"use client";

import { SerwistProvider, useSerwist } from "@serwist/turbopack/react";
import * as React from "react";
import { toast } from "sonner";

import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { pwaServiceWorkerUrl } from "@/lib/pwa/offline-config";

export type PwaStatus =
  | "unsupported"
  | "registering"
  | "ready"
  | "offline"
  | "update-available"
  | "error";

export interface PwaState {
  lifecycle: Exclude<PwaStatus, "offline" | "update-available">;
  online: boolean;
  offlineReady: boolean;
  updateAvailable: boolean;
}

export type PwaAction =
  | { type: "online" }
  | { type: "offline" }
  | { type: "ready" }
  | { type: "update-available" }
  | { type: "unsupported" }
  | { type: "error" };

export const initialPwaState: PwaState = {
  lifecycle: "registering",
  online: true,
  offlineReady: false,
  updateAvailable: false,
};

export function reducePwaState(state: PwaState, action: PwaAction): PwaState {
  switch (action.type) {
    case "online":
      return { ...state, online: true };
    case "offline":
      return { ...state, online: false };
    case "ready":
      return { ...state, lifecycle: "ready", offlineReady: true };
    case "update-available":
      return { ...state, updateAvailable: true };
    case "unsupported":
      return { ...state, lifecycle: "unsupported" };
    case "error":
      return { ...state, lifecycle: "error" };
  }
}

export function selectPwaStatus(state: PwaState): PwaStatus {
  if (!state.online) return "offline";
  if (state.updateAvailable) return "update-available";
  return state.lifecycle;
}

interface PwaContextValue {
  status: PwaStatus;
  isOnline: boolean;
  isOfflineReady: boolean;
  applyUpdate: () => void;
}

const PwaContext = React.createContext<PwaContextValue | null>(null);

function PwaLifecycle({
  children,
  locale,
  dictionary,
  enabled,
}: {
  children: React.ReactNode;
  locale: Locale;
  dictionary: Dictionary;
  enabled: boolean;
}) {
  const { serwist } = useSerwist();
  const [state, dispatch] = React.useReducer(reducePwaState, initialPwaState);
  const updateRequested = React.useRef(false);

  const applyUpdate = React.useCallback(() => {
    if (!serwist) return;
    updateRequested.current = true;
    serwist.messageSkipWaiting();
  }, [serwist]);

  React.useEffect(() => {
    dispatch({ type: navigator.onLine ? "online" : "offline" });

    function handleOffline() {
      dispatch({ type: "offline" });
      toast.warning(dictionary.pwa.offlineDescription, {
        id: "pwa-network-status",
      });
    }

    function handleOnline() {
      dispatch({ type: "online" });
      toast.success(dictionary.pwa.backOnline, {
        id: "pwa-network-status",
      });
    }

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [dictionary.pwa.backOnline, dictionary.pwa.offlineDescription]);

  React.useEffect(() => {
    if (!enabled || !("serviceWorker" in navigator) || !serwist) {
      dispatch({ type: "unsupported" });
      return;
    }

    function handleWaiting() {
      dispatch({ type: "update-available" });
      toast.info(dictionary.pwa.updateAvailable, {
        id: "pwa-update",
        duration: Infinity,
        action: {
          label: dictionary.pwa.updateAction,
          onClick: applyUpdate,
        },
      });
    }

    function handleActivated() {
      dispatch({ type: "ready" });
    }

    function handleControllerChange() {
      dispatch({ type: "ready" });
      toast.dismiss("pwa-update");
      if (updateRequested.current) {
        window.location.reload();
      }
    }

    serwist.addEventListener("waiting", handleWaiting);
    serwist.addEventListener("activated", handleActivated);
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange,
    );

    void serwist
      .register()
      .then((registration) => {
        if (registration?.active) dispatch({ type: "ready" });
      })
      .catch(() => dispatch({ type: "error" }));

    return () => {
      serwist.removeEventListener("waiting", handleWaiting);
      serwist.removeEventListener("activated", handleActivated);
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange,
      );
    };
  }, [applyUpdate, dictionary.pwa, enabled, locale, serwist]);

  const value = React.useMemo<PwaContextValue>(
    () => ({
      status: selectPwaStatus(state),
      isOnline: state.online,
      isOfflineReady: state.offlineReady,
      applyUpdate,
    }),
    [applyUpdate, state],
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function PwaProvider({
  children,
  locale,
  dictionary,
}: {
  children: React.ReactNode;
  locale: Locale;
  dictionary: Dictionary;
}) {
  const enabled = process.env.NODE_ENV === "production";

  return (
    <SerwistProvider
      swUrl={pwaServiceWorkerUrl}
      disable={!enabled}
      register={false}
      cacheOnNavigation={false}
      reloadOnOnline={false}
      options={{ scope: "/", type: "module", updateViaCache: "none" }}
    >
      <PwaLifecycle locale={locale} dictionary={dictionary} enabled={enabled}>
        {children}
      </PwaLifecycle>
    </SerwistProvider>
  );
}

export function usePwa() {
  const context = React.useContext(PwaContext);
  if (!context) {
    throw new Error("usePwa must be used within PwaProvider");
  }
  return context;
}
