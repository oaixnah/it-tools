import * as React from "react";

import {
  controlFrameClasses,
  controlStateClasses,
} from "@/components/ui/control-size";
import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full px-3 py-2 text-[13px]",
        controlFrameClasses,
        controlStateClasses,
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
