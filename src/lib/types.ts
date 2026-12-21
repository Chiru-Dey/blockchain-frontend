export type TxStatus = "pending" | "confirmed" | "failed";
export type Role = "manufacturer" | "distributor" | "wholesaler" | "retailer" | "customer";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };


export interface Product {
  id: string;
  product_id_hash: string;
  name: string;
  brand: string;
  attributes: Record<string, JsonValue>;
  owner_id: string;
  data_hash: string;
  tx_hash: string | null;
  tx_status: TxStatus;
  created_at: string;
  last_action?: string | null;
  last_tx_status?: string | null;
}

export interface CustodyEvent {
  id: string;
  product_id: string;
  action: string;
  actor_id: string;
  actor_role: string;
  location: string | null;
  notes: string | null;
  event_hash: string;
  tx_hash: string | null;
  tx_status: string;
  created_at: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface VerifyResult {
  status: "GENUINE" | "TAMPERED" | "SUSPICIOUS" | "UNKNOWN";
  flags: string[];
  chain_verified: boolean;
  scan_count_last_hour: number;
  history: CustodyEvent[];
  pagination?: {
    page: number;
    page_size: number;
    has_more: boolean;
  };
  product: {
    id: string;
    name: string;
    brand: string;
    attributes: Record<string, JsonValue>;
    data_hash: string;
    on_chain_hash?: string;
  };
}
