"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Database } from "@/lib/database.types";

type Team = Database["public"]["Tables"]["teams"]["Row"];

interface PickConfirmationDialogProps {
  team: Team | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isSubmitting: boolean;
}

export function PickConfirmationDialog({
  team,
  isOpen,
  onClose,
  onConfirm,
  isSubmitting,
}: PickConfirmationDialogProps) {
  if (!team) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm Pick</DialogTitle>
          <DialogDescription>
            Are you sure you want to draft this team?
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-4 rounded-lg border p-4">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold">
            {team.seed}
          </span>
          <div>
            <p className="font-semibold">{team.name}</p>
            <p className="text-sm text-muted-foreground">
              {team.region} Region &middot; #{team.seed} Seed
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={isSubmitting}>
            {isSubmitting ? "Picking..." : "Confirm Pick"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
