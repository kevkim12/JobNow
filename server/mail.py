import os
import smtplib
import threading
from email.message import EmailMessage

from flask import current_app

# Domains reserved for testing never receive mail, so do not try.
RESERVED = (".test", ".example", ".invalid", "@example.com", "@example.org")


def _deliver(to, subject, body):
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = os.getenv("MAIL_FROM") or os.getenv("SMTP_USER", "")
    message["To"] = to
    message.set_content(body)
    port = int(os.getenv("SMTP_PORT") or "587")
    with smtplib.SMTP(os.environ["SMTP_HOST"], port, timeout=10) as smtp:
        smtp.starttls()
        if os.getenv("SMTP_USER"):
            smtp.login(os.environ["SMTP_USER"], os.getenv("SMTP_PASSWORD", ""))
        smtp.send_message(message)


def send_password_reset(to, link):
    if not os.getenv("SMTP_HOST"):
        if current_app.config["MAIL_TO_LOG"]:
            current_app.logger.warning("Password reset link for %s: %s", to, link)
        else:
            current_app.logger.error("SMTP_HOST is not set; reset email not sent.")
        return

    _deliver(
        to,
        "Reset your JobNow password",
        f"Use this link within one hour to choose a new password:\n\n{link}\n\n"
        "If you did not ask for this, you can ignore this email.",
    )


def send_verification(to, link):
    send_later(
        [
            (
                to,
                "Confirm your JobNow email address",
                f"Confirm this address to receive notifications:\n\n{link}\n\n"
                "The link works for two days. If you did not sign up, ignore this.",
            )
        ]
    )
    if not os.getenv("SMTP_HOST") and current_app.config["MAIL_TO_LOG"]:
        current_app.logger.warning("Verification link for %s: %s", to, link)


def send_later(emails):
    """Send (to, subject, body) emails without making the request wait."""
    logger = current_app.logger
    if not os.getenv("SMTP_HOST"):
        if current_app.config["MAIL_TO_LOG"]:
            for to, subject, _body in emails:
                logger.warning("Email not sent (no SMTP) to %s: %s", to, subject)
        return

    def run():
        for to, subject, body in emails:
            try:
                _deliver(to, subject, body)
            except (OSError, ValueError, smtplib.SMTPException):
                logger.exception("Could not send a notification email")

    threading.Thread(target=run, daemon=True).start()
