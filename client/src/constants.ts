import { isAxiosError } from "axios";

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

export const errorText = (error: unknown, fallback: string): string =>
  (isAxiosError<{ error?: string }>(error) && error.response?.data?.error) ||
  fallback;

export const dateTime = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
