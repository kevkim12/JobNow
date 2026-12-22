// Shapes of what the server sends. Keep in step with server/.
export interface User {
  id: number;
  name: string;
  email: string;
  emailNotifications: boolean;
  emailVerified: boolean;
  isAdmin: boolean;
  bio: string;
  skills: string;
  hasAvatar: boolean;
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
  photos: number[];
  needed_date: string | null;
  expired: boolean;
  /** Only sent to the person who posted the gig. */
  hire_status?: "pending" | "accepted" | null;
  poster_id: number | null;
  poster_rating: number | null;
  poster_reviews: number;
  /** The viewer's message thread about this gig, if they replied. */
  conversation_id: number | null;
  /** The next two are only sent to the person who posted the gig. */
  interest_count?: number;
  hired_user_id?: number | null;
}

export interface GigPage {
  items: Gig[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Reply {
  user_id: number;
  conversation_id: number | null;
  name: string;
  email: string;
  message: string;
  offer: number | null;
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
  job_description: string | null;
  job_posted_at_datetime_utc: string | null;
  job_min_salary: number | null;
  job_max_salary: number | null;
  job_salary_period: string | null;
  job_is_remote: boolean;
}

export type ApplicationStatus =
  | "saved"
  | "applied"
  | "interviewing"
  | "offer"
  | "rejected";

export interface SavedJob extends Job {
  status: ApplicationStatus;
  notes: string;
}

export interface JobPage {
  jobs: Job[];
  page: number;
  hasMore: boolean;
}

export interface Conversation {
  id: number;
  gig_id: number;
  gig_subject: string;
  gig_status: GigStatus;
  other_id: number;
  other_name: string;
  last_message: string | null;
  updated_at: string;
  unread: number;
}

export interface Message {
  id: number;
  mine: boolean;
  body: string;
  created_at: string;
}

export interface Thread extends Conversation {
  can_review: boolean;
  messages: Message[];
  has_more: boolean;
  offer: number | null;
  hire_pending: boolean;
  blocked: boolean;
  blocked_by_me: boolean;
}

export interface Notification {
  id: number;
  kind:
    | "interest"
    | "message"
    | "hired"
    | "accepted"
    | "declined"
    | "review"
    | "match";
  conversation_id: number | null;
  gig_id: number | null;
  created_at: string;
  read: boolean;
  actor_name: string;
  gig_subject: string | null;
}

export interface Notifications {
  items: Notification[];
  unread: number;
  unread_messages: number;
}

export interface Review {
  id: number;
  rating: number;
  comment: string;
  gig_subject: string;
  reviewer_name: string;
  created_at: string;
}

export interface Profile {
  id: number;
  name: string;
  bio: string;
  skills: string;
  has_avatar: boolean;
  completed: number;
  blocked_by_me: boolean;
  rating: number | null;
  review_count: number;
  reviews: Review[];
}

export interface SavedSearch {
  id: number;
  name: string;
  filters: Record<string, string>;
}

export interface Activity {
  conversation_id: number;
  gig_id: number;
  subject: string;
  location: string;
  price: number | null;
  offer: number | null;
  needed_date: string | null;
  stage: "offered" | "hired" | "completed" | "waiting" | "closed";
}

export interface Report {
  id: number;
  reason: string;
  created_at: string;
  gig_id: number | null;
  gig_subject: string | null;
  gig_description: string | null;
  user_id: number | null;
  user_name: string | null;
  reporter_name: string | null;
}
