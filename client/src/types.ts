// Shapes of what the server sends. Keep in step with server/.
export interface User {
  id: number;
  name: string;
  email: string;
}

export type GigStatus = "open" | "filled";

export interface Gig {
  id: number;
  name: string;
  subject: string;
  location: string;
  description: string;
  price: number | null;
  category: string;
  status: GigStatus;
  created_at: string;
  owned: boolean;
  saved: boolean;
  interested: boolean;
  /** Only sent to the person who posted the gig. */
  interest_count?: number;
}

export interface GigPage {
  items: Gig[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Reply {
  name: string;
  email: string;
  message: string;
  created_at: string;
}

export interface Job {
  job_id: string;
  employer_name: string | null;
  employer_logo: string | null;
  job_apply_link: string | null;
  job_employment_type: string | null;
  job_title: string | null;
  job_city: string | null;
  job_state: string | null;
  job_country: string | null;
}
