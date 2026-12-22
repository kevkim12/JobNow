import { expect, test } from "@playwright/test";
import { deleteAccount, signUp, unique } from "./helpers";

test("post, reply, message, hire and review", async ({ browser }) => {
  const poster = await (await browser.newContext()).newPage();
  const worker = await (await browser.newContext()).newPage();
  const posterName = unique("Poster");
  const workerName = unique("Worker");
  const title = `Paint a fence ${posterName}`;

  await signUp(poster, posterName);
  await signUp(worker, workerName);

  await poster.goto("/my-gigs");
  await poster.getByRole("button", { name: "Post a gig" }).click();
  const form = poster.getByRole("dialog");
  await form.getByLabel("Title").fill(title);
  await form.getByLabel("Location").fill("Austin, TX");
  await form.getByLabel("Price ($)").fill("80");
  await form.getByLabel("Description").fill("One side, about ten metres.");
  await form.getByRole("button", { name: "Post gig" }).click();
  await expect(poster.getByRole("link", { name: title })).toBeVisible();

  await worker.goto(`/gigs?q=${encodeURIComponent(title)}`);
  await worker.getByRole("button", { name: "I'm interested" }).click();
  await worker.getByLabel(/Your price/).fill("90");
  await worker.getByLabel("Message (optional)").fill("I can do Saturday.");
  await worker.getByRole("button", { name: "Send interest" }).click();
  await expect(worker.getByText("Interest sent")).toBeVisible();

  await poster.reload();
  await poster.getByRole("button", { name: "Replies (1)" }).click();
  await poster.getByRole("link", { name: "Message", exact: true }).click();
  await expect(poster.getByRole("log")).toContainText("I can do Saturday.");
  await poster.getByLabel("Message", { exact: true }).fill("Saturday works.");
  await poster.getByRole("button", { name: "Send" }).click();
  await expect(poster.getByRole("log")).toContainText("Saturday works.");

  await poster.goto("/my-gigs");
  await poster.getByRole("button", { name: "Mark as filled" }).click();
  await poster.getByLabel("Who did you choose?").selectOption({ label: workerName });
  await poster.getByRole("dialog").getByRole("button", { name: "Mark as filled" }).click();
  await expect(poster.getByText("Waiting for their answer")).toBeVisible();

  await worker.goto("/activity");
  await worker.getByRole("link", { name: new RegExp(title) }).click();
  await worker.getByRole("button", { name: "Accept" }).click();
  await worker.getByRole("radio", { name: "5 stars" }).click();
  await worker.getByRole("button", { name: "Post review" }).click();
  await expect(worker.getByText("Review posted.")).toBeVisible();

  await worker.getByRole("link", { name: posterName, exact: true }).click();
  await expect(worker.getByLabel("Rated 5 out of 5").first()).toBeVisible();

  await deleteAccount(worker);
  await deleteAccount(poster);
});
