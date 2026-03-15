"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { Badge } from "@/components/ui/badge";

interface PickTimerProps {
  deadline: string | null;
  onTimeout: () => Promise<void>;
  isMyTurn: boolean;
}

export function PickTimer({ deadline, onTimeout, isMyTurn }: PickTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const attemptingAutoPick = useRef(false);

  const triggerAutoPick = useCallback(async () => {
    if (attemptingAutoPick.current) return;
    attemptingAutoPick.current = true;

    try {
      await onTimeout();
    } catch {
      // Will retry on next interval tick
    } finally {
      // Allow retry after a short delay
      setTimeout(() => {
        attemptingAutoPick.current = false;
      }, 2000);
    }
  }, [onTimeout]);

  useEffect(() => {
    if (!deadline) {
      setSecondsLeft(null);
      return;
    }

    const update = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(deadline).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);

      if (diff === 0) {
        triggerAutoPick();
      }
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [deadline, triggerAutoPick]);

  if (secondsLeft === null) return null;

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timeString = `${minutes}:${seconds.toString().padStart(2, "0")}`;

  const isUrgent = secondsLeft <= 30;

  return (
    <div className="flex flex-col items-end gap-1">
      <span
        className={`text-3xl font-mono font-bold tabular-nums ${
          isUrgent ? "text-red-500" : "text-foreground"
        }`}
      >
        {timeString}
      </span>
      {isMyTurn && (
        <Badge variant={isUrgent ? "destructive" : "default"}>Your Pick</Badge>
      )}
    </div>
  );
}
