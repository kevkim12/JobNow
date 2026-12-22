// Keep in step with CATEGORIES in server/schema.py.
export const CATEGORIES = [
  "Moving",
  "Cleaning",
  "Yard work",
  "Pet care",
  "Tutoring",
  "Events",
  "Handyman",
  "Delivery",
  "Other",
];

export const PAGE_SIZE = 10;

export const errorText = (error, fallback) =>
  error?.response?.data?.error || fallback;
