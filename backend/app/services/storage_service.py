"""
Storage Service
───────────────
Abstracts file storage: local disk (default) or AWS S3.
Configured via STORAGE_BACKEND env var.
"""
import os
import shutil
from pathlib import Path
from app.core.config import settings
import structlog

logger = structlog.get_logger()


class StorageService:
    async def save(self, source_path: str, tenant_id: str) -> str:
        """Move a temp file into permanent tenant storage. Returns final path."""
        if settings.STORAGE_BACKEND == "s3":
            return await self._save_s3(source_path, tenant_id)
        return self._save_local(source_path, tenant_id)

    def _save_local(self, source_path: str, tenant_id: str) -> str:
        dest_dir = Path(settings.RESUME_STORAGE_PATH) / tenant_id
        dest_dir.mkdir(parents=True, exist_ok=True)
        filename = Path(source_path).name
        dest = dest_dir / filename
        shutil.move(source_path, dest)
        logger.info("File saved locally", path=str(dest))
        return str(dest)

    async def _save_s3(self, source_path: str, tenant_id: str) -> str:
        import boto3
        s3 = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
        )
        key = f"{tenant_id}/{Path(source_path).name}"
        s3.upload_file(source_path, settings.AWS_BUCKET_NAME, key)
        os.remove(source_path)
        s3_path = f"s3://{settings.AWS_BUCKET_NAME}/{key}"
        logger.info("File saved to S3", path=s3_path)
        return s3_path

    async def get_url(self, file_path: str, expires: int = 3600) -> str:
        """Generate a presigned URL (S3) or local serve URL."""
        if settings.STORAGE_BACKEND == "s3" and file_path.startswith("s3://"):
            import boto3
            s3 = boto3.client("s3", region_name=settings.AWS_REGION)
            parts = file_path[5:].split("/", 1)
            bucket, key = parts[0], parts[1]
            return s3.generate_presigned_url(
                "get_object",
                Params={"Bucket": bucket, "Key": key},
                ExpiresIn=expires,
            )
        # Local — serve via /api/v1/files/{path}
        return f"/api/v1/files/{Path(file_path).name}"

    def delete(self, file_path: str) -> None:
        if file_path.startswith("s3://"):
            import boto3
            s3 = boto3.client("s3", region_name=settings.AWS_REGION)
            parts = file_path[5:].split("/", 1)
            s3.delete_object(Bucket=parts[0], Key=parts[1])
        else:
            try:
                os.remove(file_path)
            except FileNotFoundError:
                pass
