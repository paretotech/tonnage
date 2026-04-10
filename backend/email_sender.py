import os
import requests


MAILGUN_API_KEY = os.getenv("MAILGUN_API_KEY", "")
MAILGUN_DOMAIN = os.getenv("MAILGUN_DOMAIN", "")
FROM_EMAIL = os.getenv("FROM_EMAIL", "noreply@yourdomain.com")


def send_email(
    to: str,
    subject: str,
    body: str,
    pdf_bytes: bytes,
    photos: list[tuple[str, bytes]],
) -> requests.Response:
    files = [("attachment", ("daily-log.pdf", pdf_bytes, "application/pdf"))]
    for i, (filename, photo_data) in enumerate(photos):
        files.append(("attachment", (f"photo-{i+1}.jpg", photo_data, "image/jpeg")))

    return requests.post(
        f"https://api.mailgun.net/v3/{MAILGUN_DOMAIN}/messages",
        auth=("api", MAILGUN_API_KEY),
        data={
            "from": FROM_EMAIL,
            "to": to,
            "subject": subject,
            "text": body,
        },
        files=files,
    )
