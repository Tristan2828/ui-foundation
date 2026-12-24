// The app's toaster.
//
// - Each icon in its tone's `*-text` shade (a green check, a red octagon,
//   an amber triangle, a blue i), through `--toast-icon-*` (styles/
//   core.css: sonner shadows the tokens' own names inside the toaster),
//   which clears 3:1 on the popover surface
//   in every theme and palette, so a success and an error are told apart
//   at a glance. The words stay in the popover's foreground.
// - The description (a toast's second line) in muted-foreground. Sonner
//   paints it a grey of its own, picked by its `theme`, from rules outside
//   every cascade layer: hence the `!`, without which the class loses.
// - Sonner's `theme` is the one on screen: a palette forces light or dark
//   (`forcedTheme`) whatever the device or the stored choice says.
// - Top centre from 48rem up, where the eye already is and clear of the
//   bars at the bottom; at the bottom on a phone, in thumb reach, above
//   whatever is pinned there: `--toast-bottom-offset` (EntityForm's stuck
//   bar sets it on <html>) or else AppShell's bottom bar
//   (`--toast-bottom-base`, styles/core.css), the editor's row of tools on
//   a touch screen (`--keyboard-row-inset`), a field's status line
//   pinned above it (`--pinned-status-top`; components/app/screen-bottom.ts)
//   and an open dialog's or sheet's room or buttons (`--dialog-bottom`;
//   lib/dialog-bottom.ts).
// - Toasts last 4 seconds, Undo too. An error from `notify.failed` stays
//   until it's closed.
//
// What a toast says and when one shows: `notify` (components/app/notify.tsx).
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"
import { useIsMobile } from "@/hooks/use-mobile"

// sonner's own gap from the window's edge is 24px (16px on its narrow
// layout); 16px here, plus whatever is pinned to the bottom.
const EDGE = "16px"
const TOP = `calc(env(safe-area-inset-top, 0px) + ${EDGE})`
const BOTTOM = `calc(max(var(--toast-bottom-offset, var(--toast-bottom-base, 0px)), var(--keyboard-row-inset, 0px), var(--pinned-status-top, 0px), var(--dialog-bottom, 0px)) + ${EDGE})`

const Toaster = ({ toastOptions, ...props }: ToasterProps) => {
  const { theme = "system", forcedTheme } = useTheme()
  const phone = useIsMobile()

  return (
    <Sonner
      theme={(forcedTheme ?? theme) as ToasterProps["theme"]}
      className="toaster group"
      position={phone ? "bottom-center" : "top-center"}
      offset={{ top: TOP, bottom: BOTTOM, left: EDGE, right: EDGE }}
      mobileOffset={{ top: TOP, bottom: BOTTOM, left: EDGE, right: EDGE }}
      duration={4000}
      icons={{
        success: (
          <CircleCheckIcon className="size-4 text-(--toast-icon-success)" />
        ),
        info: (
          <InfoIcon className="size-4 text-(--toast-icon-info)" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4 text-(--toast-icon-warning)" />
        ),
        error: (
          <OctagonXIcon className="size-4 text-(--toast-icon-error)" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        ...toastOptions,
        classNames: {
          toast: "cn-toast",
          description: "text-muted-foreground!",
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
