export type TxStatus = "pending" | "confirmed" | "failed";
export type Role = "manufacturer" | "distributor" | "retailer";

export interface Product {
  id: string;
  product_id_hash: string;
  name: string;
  brand: string;
  attributes: Record<string, string>;
  owner_id: string;
  data_hash: string;
  tx_hash: string | null;
  tx_status: TxStatus;
  created_at: string;
}