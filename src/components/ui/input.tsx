import * as React from "react";

import {
  type ControlSize,
  controlFrameClasses,
  controlSizeClasses,
  controlStateClasses,
} from "@/components/ui/control-size";
import { cn } from "@/lib/utils";

export function Input({
  className,
  controlSize = "default",
  type = "text",
  ...props
}: React.ComponentProps<"input"> & { controlSize?: ControlSize }) {
  return (
    <input
      data-slot="input"
      data-control-size={controlSize}
      type={type}
      className={cn(
        "w-full min-w-0 px-2.5",
        controlFrameClasses,
        controlStateClasses,
        controlSizeClasses[controlSize],
        className,
      )}
      {...props}
    />
  );
}
