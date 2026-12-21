"use client";

import { useState } from "react";
import { ApiError, api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Search, ArrowRight, AlertTriangle } from "lucide-react";

interface TransferDialogProps {
  productId: string;
  onTransferComplete: () => void;
}

export function TransferDialog({ productId, onTransferComplete }: TransferDialogProps) {
  const [username, setUsername] = useState("");
  const [recipient, setRecipient] = useState<{ id: string; username: string; role: string } | null>(null);
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupStatus, setLookupStatus] = useState<
    "idle" | "loading" | "found" | "invalid" | "not-found" | "error"
  >("idle");
  const [confirming, setConfirming] = useState(false);

  const handleLookup = async () => {
    const normalizedUsername = username.trim();
    if (!normalizedUsername) {
      setRecipient(null);
      setLookupStatus("invalid");
      return;
    }

    if (lookingUp) return;
    setLookingUp(true);
    setLookupStatus("loading");
    setRecipient(null);
    try {
      const user = await api.lookup(normalizedUsername);
      setRecipient(user);
      setLookupStatus("found");
    } catch (err) {
      setRecipient(null);
      setLookupStatus(
        err instanceof ApiError && err.status === 404
          ? "not-found"
          : "error",
      );
      toast.error(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLookingUp(false);
    }
  };

  const handleConfirm = async () => {
    if (!recipient) return;
    setLoading(true);
    setConfirming(false);
    try {
      // Action is always SHIPPED from this dialog
      await api.transfer({
        product_id: productId,
        action: "SHIPPED",
        to_party_id: recipient.id,
        location: location || undefined,
        notes: notes || undefined,
      });
      toast.success(`Shipped to ${recipient.username}!`);
      onTransferComplete();
      setRecipient(null);
      setUsername("");
      setLocation("");
      setNotes("");
      setLookupStatus("idle");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transfer failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient || loading) return;
    // Require explicit confirmation before shipping — prevents accidental transfers
    setConfirming(true);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border p-4 rounded-lg bg-slate-50">
      <h3 className="font-semibold text-lg">Ship Product</h3>
      
      <div className="space-y-2">
        <Label>Recipient Username</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input 
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setRecipient(null);
              setLookupStatus("idle");
            }}
            placeholder="e.g. dist_123"
            disabled={lookingUp || loading}
            aria-invalid={lookupStatus === "invalid"}
            aria-describedby="recipient-search-status"
          />
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={handleLookup}
            disabled={lookingUp || loading}
          >
            {lookingUp ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                Search
              </>
            )}
          </Button>
        </div>
        <div
          id="recipient-search-status"
          aria-live="polite"
          className="text-sm"
        >
          {lookupStatus === "loading" && (
            <p className="text-muted-foreground">Searching for recipient...</p>
          )}
          {lookupStatus === "invalid" && (
            <p className="text-destructive">Enter a username to search.</p>
          )}
          {lookupStatus === "not-found" && (
            <p className="text-muted-foreground">
              No user found for this username.
            </p>
          )}
          {lookupStatus === "error" && (
            <p className="text-destructive">
              Unable to search right now. Please try again.
            </p>
          )}
        </div>
        {lookupStatus === "found" && recipient && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>Found:</span>
            <Badge variant="secondary">{recipient.username}</Badge>
            <Badge variant="outline" className="capitalize">{recipient.role}</Badge>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label>Location (Optional)</Label>
        <Input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="e.g. Mumbai Warehouse"
          disabled={loading}
        />
      </div>

      <div className="space-y-2">
        <Label>Notes (Optional)</Label>
        <Input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Shipped via FedEx"
          disabled={loading}
        />
      </div>

      {confirming && recipient ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold text-amber-900">Confirm shipment</p>
              <p className="text-sm text-amber-800">
                Ship this product to <strong>{recipient.username}</strong> ({recipient.role})? This cannot be undone.
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirm}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Shipping...
                </>
              ) : (
                <>
                  <ArrowRight className="mr-2 h-4 w-4" /> Confirm Ship
                </>
              )}
            </Button>
          </div>
        </div>
      ) : (
        <Button type="submit" className="w-full" disabled={!recipient || loading}>
          {!recipient ? (
            "Select a Recipient"
          ) : loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Preparing...
            </>
          ) : (
            <>
              <ArrowRight className="mr-2 h-4 w-4" /> Ship to Recipient
            </>
          )}
        </Button>
      )}
    </form>
  );
}