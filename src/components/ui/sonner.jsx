"use client"

import { Toaster as Sonner } from "sonner";
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// This app has no dark-mode/theme-switching anywhere (no next-themes
// provider, no data-theme toggle) — hardcoded to "light" to match, same as
// the ToastContainer this replaces.
const Toaster = ({
  ...props
}) => {
  return (
    <Sonner
      theme="light"
      position="top-center"
      richColors
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--glass-bg-strong)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--glass-border)",
          "--border-radius": "var(--radius-xl)"
        }
      }
      toastOptions={{
        classNames: {
          // Frosted like the other floating layers (redesign 2026-12-26); coloured success/error toasts keep their colours.
          toast: "cn-toast backdrop-blur-xl shadow-lg",
        },
      }}
      {...props} />
  );
}

export { Toaster }
