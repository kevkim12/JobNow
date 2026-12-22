import os
import smtplib
from email.message import EmailMessage

from flask import current_app


def send_password_reset(to, link):
    host = os.getenv("SMTP_HOST")
    if not host:
        if current_app.config["MAIL_TO_LOG"]:
            current_app.logger.warning("Password reset link for %s: %s", to, link)
        else:
            current_app.logger.error("SMTP_HOST is not set; reset email not sent.")
        return

    message = EmailMessage()
    message["Subject"] = "Reset your JobNow password"
    message["From"] = os.getenv("MAIL_FROM", os.getenv("SMTP_USER", ""))
    message["To"] = to
    message.set_content(
        f"Use this link within one hour to choose a new password:\n\n{link}\n\n"
        "If you did not ask for this, you can ignore this email."
    )
    with smtplib.SMTP(host, int(os.getenv("SMTP_PORT", "587")), timeout=10) as smtp:
        smtp.starttls()
        if os.getenv("SMTP_USER"):
            smtp.login(os.environ["SMTP_USER"], os.getenv("SMTP_PASSWORD", ""))
        smtp.send_message(message)
