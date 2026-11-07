export const controlSizeClasses = {
  default: "h-10 text-[13px] sm:h-8",
  sm: "h-10 text-xs sm:h-7",
  lg: "h-10 text-[13px] sm:h-9",
} as const;

export type ControlSize = keyof typeof controlSizeClasses;

export const controlFrameClasses =
  "border-input bg-background text-foreground placeholder:text-muted-foreground rounded-md border shadow-xs";

export const controlStateClasses =
  "outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:border-destructive aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50 dark:aria-invalid:ring-destructive/40";

export const compactCheckboxLabelClasses =
  "inline-flex min-h-10 items-center gap-2 text-xs sm:min-h-7";
