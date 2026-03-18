"""
Email Ingestion Service
───────────────────────
Reads resumes from:
  - Microsoft 365 / Outlook (via Microsoft Graph API, OAuth 2.0 + MSAL)
  - Gmail (via Google API, oauth2)

Security:
  - Read-only scopes only (Mail.Read, gmail.readonly)
  - Tokens stored encrypted in DB per user
  - Only processes emails with PDF/DOCX attachments
  - No email content stored — only resume files
"""
from __future__ import annotations
import os
import base64
import tempfile
from typing import List, Optional
import httpx
import msal
import structlog
from app.core.config import settings

logger = structlog.get_logger()

SUPPORTED_MIME = {
    "application/pdf": ".pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/msword": ".doc",
}


class MSGraphIngestion:
    """
    Read-only mailbox access via Microsoft Graph.
    Requires Mail.Read scope — admin consent for org-wide.
    """

    GRAPH_BASE = "https://graph.microsoft.com/v1.0"

    def __init__(self, access_token: str):
        self.token = access_token
        self.headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }

    @classmethod
    def get_auth_url(cls, state: str) -> str:
        """Step 1: Redirect user to Microsoft login."""
        app = msal.PublicClientApplication(
            client_id=settings.AZURE_CLIENT_ID,
            authority=f"https://login.microsoftonline.com/{settings.AZURE_TENANT_ID}",
        )
        result = app.get_authorization_request_url(
            scopes=settings.ms_graph_scopes_list,
            redirect_uri=settings.AZURE_REDIRECT_URI,
            state=state,
        )
        return result

    @classmethod
    async def exchange_code(cls, code: str) -> dict:
        """Step 2: Exchange auth code for tokens."""
        app = msal.ConfidentialClientApplication(
            client_id=settings.AZURE_CLIENT_ID,
            client_credential=settings.AZURE_CLIENT_SECRET,
            authority=f"https://login.microsoftonline.com/{settings.AZURE_TENANT_ID}",
        )
        result = app.acquire_token_by_authorization_code(
            code=code,
            scopes=settings.ms_graph_scopes_list,
            redirect_uri=settings.AZURE_REDIRECT_URI,
        )
        if "error" in result:
            raise ValueError(f"MS auth failed: {result.get('error_description')}")
        return result

    async def list_emails_with_attachments(
        self,
        folder: str = "inbox",
        subject_filter: Optional[str] = None,
        limit: int = 50,
    ) -> list:
        """Fetch emails that have PDF/DOCX attachments."""
        filter_clause = "hasAttachments eq true"
        if subject_filter:
            filter_clause += f" and contains(subject, '{subject_filter}')"

        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"{self.GRAPH_BASE}/me/mailFolders/{folder}/messages",
                headers=self.headers,
                params={
                    "$filter": filter_clause,
                    "$top": limit,
                    "$select": "id,subject,from,receivedDateTime,hasAttachments",
                },
            )
            resp.raise_for_status()
            return resp.json().get("value", [])

    async def download_resume_attachments(self, message_id: str) -> List[dict]:
        """Download PDF/DOCX attachments from a message. Returns list of {filename, content, ext}."""
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"{self.GRAPH_BASE}/me/messages/{message_id}/attachments",
                headers=self.headers,
            )
            resp.raise_for_status()
            attachments = resp.json().get("value", [])

        results = []
        for att in attachments:
            content_type = att.get("contentType", "")
            if content_type in SUPPORTED_MIME:
                content = base64.b64decode(att.get("contentBytes", ""))
                results.append({
                    "filename": att.get("name", "resume"),
                    "content": content,
                    "ext": SUPPORTED_MIME[content_type],
                })
        return results

    async def ingest_to_temp_files(
        self,
        folder: str = "inbox",
        subject_filter: str = "resume",
    ) -> List[str]:
        """Full pipeline: scan inbox → download attachments → save to temp files."""
        emails = await self.list_emails_with_attachments(folder, subject_filter)
        temp_paths = []

        for email in emails:
            attachments = await self.download_resume_attachments(email["id"])
            for att in attachments:
                tmp = tempfile.NamedTemporaryFile(
                    delete=False,
                    suffix=att["ext"],
                    prefix=f"mr_email_",
                )
                tmp.write(att["content"])
                tmp.close()
                temp_paths.append(tmp.name)
                logger.info("Downloaded resume from email",
                            subject=email.get("subject"), filename=att["filename"])

        return temp_paths


class GmailIngestion:
    """Read resumes from Gmail using gmail.readonly scope."""

    def __init__(self, access_token: str):
        self.token = access_token

    @classmethod
    def get_auth_url(cls) -> str:
        from google_auth_oauthlib.flow import Flow
        flow = Flow.from_client_config(
            {
                "web": {
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "redirect_uris": [settings.GOOGLE_REDIRECT_URI],
                    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                    "token_uri": "https://oauth2.googleapis.com/token",
                }
            },
            scopes=["https://www.googleapis.com/auth/gmail.readonly"],
        )
        flow.redirect_uri = settings.GOOGLE_REDIRECT_URI
        url, _ = flow.authorization_url(access_type="offline", include_granted_scopes="true")
        return url

    async def search_resume_emails(self, query: str = "has:attachment filename:pdf resume") -> List[str]:
        """Returns list of message IDs matching the query."""
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                "https://gmail.googleapis.com/gmail/v1/users/me/messages",
                headers={"Authorization": f"Bearer {self.token}"},
                params={"q": query, "maxResults": 50},
            )
            resp.raise_for_status()
            return [m["id"] for m in resp.json().get("messages", [])]

    async def download_attachment(self, message_id: str) -> List[dict]:
        """Download PDF/DOCX attachments from a Gmail message."""
        async with httpx.AsyncClient() as client:
            msg_resp = await client.get(
                f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{message_id}",
                headers={"Authorization": f"Bearer {self.token}"},
                params={"format": "full"},
            )
            msg_resp.raise_for_status()
            msg = msg_resp.json()

        results = []
        parts = msg.get("payload", {}).get("parts", [])
        for part in parts:
            mime = part.get("mimeType", "")
            if mime in SUPPORTED_MIME:
                att_id = part.get("body", {}).get("attachmentId")
                if att_id:
                    async with httpx.AsyncClient() as client:
                        att_resp = await client.get(
                            f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{message_id}/attachments/{att_id}",
                            headers={"Authorization": f"Bearer {self.token}"},
                        )
                        att_resp.raise_for_status()
                        data = att_resp.json().get("data", "")
                        content = base64.urlsafe_b64decode(data + "==")
                        results.append({
                            "filename": part.get("filename", "resume"),
                            "content": content,
                            "ext": SUPPORTED_MIME[mime],
                        })
        return results
