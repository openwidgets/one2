export type LeadStatus = "new" | "contacted" | "closed";

export type LeadRecord = {
  id: string;
  buyer_name: string;
  buyer_contact: string;
  message: string;
  status: LeadStatus;
  created_at: string;
  storefront_slug: string;
};
