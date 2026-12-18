"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Search, ArrowRight } from "lucide-react";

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

  const handleLookup = async () => {
    if (!username) return;
    setLookingUp(true);
    try {
      const user = await api.lookup(username);
      setRecipient(user);
    } catch {
      toast.error("User not found");
      setRecipient(null);
    } finally {
      setLookingUp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient) return;
    setLoading(true);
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
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transfer failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 border p-4 rounded-lg bg-slate-50">
      <h3 className="font-semibold text-lg">Ship Product</h3>
      
      <div className="space-y-2">
        <Label>Recipient Username</Label>
        <div className="flex gap-2">
          <Input 
            value={username} 
            onChange={e => setUsername(e.target.value)} 
            placeholder="e.g. dist_123" 
          />
          <Button type="button" variant="outline" onClick={handleLookup} disabled={lookingUp}>
            {lookingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          </Button>
        </div>
        {recipient && (
          <div className="flex items-center gap-2 text-sm">
            <span>Found:</span>
            <Badge variant="secondary">{recipient.username}</Badge>
            <Badge variant="outline" className="capitalize">{recipient.role}</Badge>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label>Location (Optional)</Label>
        <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="e.g. Mumbai Warehouse" />
      </div>

      <div className="space-y-2">
        <Label>Notes (Optional)</Label>
        <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. Shipped via FedEx" />
      </div>

      <Button type="submit" className="w-full" disabled={!recipient || loading}>
        {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Shipping...</> : <><ArrowRight className="mr-2 h-4 w-4" /> Ship to Recipient</>}
      </Button>
    </form>
  );
}