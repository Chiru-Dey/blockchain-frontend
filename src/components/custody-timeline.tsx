"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { CustodyEvent } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle2, Clock, AlertCircle } from "lucide-react";

interface CustodyTimelineProps {
  productId: string;
}

export function CustodyTimeline({ productId }: CustodyTimelineProps) {
  const { data: events, isLoading } = useQuery({
    queryKey: ["history", productId],
    queryFn: () => api.history(productId),
    refetchInterval: (q) => (q.state.data?.some((e) => e.tx_status === "pending") ? 3000 : false),
  });

  if (isLoading) return <div className="flex justify-center p-4"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!events || events.length === 0) return <p className="text-muted-foreground text-sm">No custody events yet.</p>;

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-lg">Custody History</h3>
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
            
            <div className="bg-white p-3 rounded-lg border shadow-sm">
              <div className="flex justify-between items-start mb-1">
                <div>
                  <span className="font-bold text-sm">{event.action}</span>
                  <span className="text-xs text-muted-foreground ml-2">by {event.actor_role}</span>
                </div>
                <Badge variant={event.tx_status === "confirmed" ? "default" : "secondary"} className="text-xs">
                  {event.tx_status}
                </Badge>
              </div>
              {event.location && <p className="text-xs text-slate-600">📍 {event.location}</p>}
              {event.notes && <p className="text-xs text-slate-500 italic mt-1">&quot;{event.notes}&quot;</p>}
              <p className="text-[10px] text-slate-400 mt-2">{new Date(event.created_at).toLocaleString()}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}