"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";

import { usePwa } from "./pwa-provider";

export interface NavigationClick {
  button: number;
  defaultPrevented: boolean;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export function shouldUseDocumentNavigation(
  isOnline: boolean,
  event: NavigationClick,
) {
  return (
    !isOnline &&
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}

export const OfflineLink = React.forwardRef<
  HTMLAnchorElement,
  Omit<React.ComponentProps<typeof Link>, "href"> & { href: Route }
>(function OfflineLink({ href, onClick, prefetch, ...props }, ref) {
  const { isOnline } = usePwa();

  return (
    <Link
      {...props}
      ref={ref}
      href={href}
      prefetch={isOnline ? prefetch : false}
      onClick={(event) => {
        onClick?.(event);
        if (shouldUseDocumentNavigation(isOnline, event)) {
          event.preventDefault();
          window.location.assign(String(href));
        }
      }}
    />
  );
});

export function usePwaNavigation() {
  const router = useRouter();
  const { isOnline } = usePwa();

  return React.useCallback(
    (href: Route) => {
      if (isOnline) {
        router.push(href);
      } else {
        window.location.assign(href);
      }
    },
    [isOnline, router],
  );
}
