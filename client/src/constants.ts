import { isAxiosError } from "axios";
import API_URL from "./config";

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

// Keep in step with server/photos.py.
export const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const photoUrl = (id: number) => `${API_URL}/photos/${id}`;

export const avatarUrl = (userId: number, version = 0) =>
  `${API_URL}/users/${userId}/avatar?v=${version}`;

/** A calendar day, which the reader's time zone must not shift. */
export const dayLabel = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
