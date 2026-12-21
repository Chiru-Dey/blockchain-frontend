"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle,
  RotateCcw,
} from "lucide-react";
import { CustodyEvent } from "@/lib/types";

interface CustodyTimelineProps {
  events: CustodyEvent[];
  isFetching?: boolean;
  onRetry?: (eventId: string) => void;
  retrying?: Set<string>;
}

export function CustodyTimeline({
  events,
  isFetching,
  onRetry,
  retrying = new Set<string>(),
}: CustodyTimelineProps) {
  const hasPending = events.some((e) => e.tx_status === "pending");

  if (events.length === 0) {
    return <p className="text-muted-foreground text-sm">No custody events yet.</p>;
  }

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-lg">Custody History</h3>
      {isFetching && hasPending && (
        <div className="text-xs text-slate-400 flex items-center gap-1">
          <Loader2 className="h-3 w-3 animate-spin" /> Updating...
        </div>
      )}
      <div className="relative border-l-2 border-slate-200 ml-3 space-y-6 pl-6 py-2">
        {events.map((event) => (
          <div key={event.id} className="relative">
            {/* Timeline Dot */}
            <div className="absolute -left-[31px] top-1">
              {event.tx_status === "confirmed" ? (
                <CheckCircle2 className="h-5 w-5 text-green-600 bg-white rounded-full" />
              ) : event.tx_status === "failed" ? (
                <AlertCircle className="h-5 w-5 text-red-600 bg-white rounded-full" />
              ) : (
                <Clock className="h-5 w-5 text-yellow-600 bg-white rounded-full animate-pulse" />
              )}
            </div>
            <div className="bg-white p-3 rounded-lg border shadow-sm min-w-0">
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-start mb-1">
                <div className="min-w-0">
                  <span className="font-bold text-sm">{event.action}</span>
                  <span className="text-xs text-muted-foreground ml-2">
                    by {event.actor_role}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={event.tx_status === "confirmed" ? "default" : "secondary"}
                    className="text-xs"
                  >
                    {event.tx_status}
                  </Badge>
                  {event.tx_status === "failed" && onRetry && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => onRetry(event.id)}
                      disabled={retrying.has(event.id)}
                    >
                      {retrying.has(event.id) ? (
                        <RotateCcw className="h-3 w-3 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3 w-3" />
                      )}
                    </Button>
                  )}
                </div>
              </div>
              {event.location && (
                <p className="text-xs text-slate-600 break-words">
                  📍 {event.location}
                </p>
              )}
              {event.notes && (
                <p className="text-xs text-slate-500 italic mt-1 break-words">
                  &quot;{event.notes}&quot;
                </p>
              )}
              <p className="text-[10px] text-slate-400 mt-2">
                {new Date(event.created_at).toLocaleString()}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}