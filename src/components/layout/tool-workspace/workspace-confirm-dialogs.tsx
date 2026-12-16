"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { WorkspaceCopy } from "./copy";

interface EnableDraftDialogProps {
  open: boolean;
  copy: WorkspaceCopy;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function EnableDraftDialog({
  open,
  copy,
  onOpenChange,
  onConfirm,
}: EnableDraftDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={copy.close} className="p-5">
        <DialogTitle>{copy.confirmTitle}</DialogTitle>
        <DialogDescription className="mt-2">
          {copy.confirmDescription}
        </DialogDescription>
        <div className="mt-5 flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="outline">{copy.cancel}</Button>
          </DialogClose>
          <Button onClick={onConfirm}>{copy.confirm}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface ReplaceHandoffDialogProps {
  open: boolean;
  copy: WorkspaceCopy;
  isFileHandoff: boolean;
  onOpenChange: (open: boolean) => void;
  onDiscard: () => void;
  onReplace: () => void;
}

export function ReplaceHandoffDialog({
  open,
  copy,
  isFileHandoff,
  onOpenChange,
  onDiscard,
  onReplace,
}: ReplaceHandoffDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={copy.close} className="p-5">
        <DialogTitle>{copy.overwriteTitle}</DialogTitle>
        <DialogDescription className="mt-2">
          {isFileHandoff
            ? copy.overwriteFileDescription
            : copy.overwriteDescription}
        </DialogDescription>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={onDiscard}>
            {copy.discard}
          </Button>
          <Button onClick={onReplace}>{copy.replace}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
