"""Photo storage abstraction.

Phase 3 uses a local directory backend that is safe for development: files
are written under ``PHOTO_STORAGE_DIR`` with server-generated names, served
only through an authenticated endpoint (never as public static files).

To move to production object storage (S3 / R2 / GCS), implement the
``PhotoStorage`` protocol with a bucket-backed class and swap the single
``get_storage()`` call site in the API layer. Endpoints, schemas, and the
``LocationPhoto`` table do not change: ``stored_filename`` becomes the
object key.
"""
import os
import uuid
from typing import BinaryIO, Protocol


class PhotoStorage(Protocol):
    def save(self, data: bytes, extension: str) -> str:
        """Persist bytes, return the opaque object key. ..."""
        ...

    def open(self, key: str) -> BinaryIO:
        """Open a stored object for reading. Raises FileNotFoundError. ..."""
        ...

    def delete(self, key: str) -> None:
        """Remove a stored object if present. ..."""
        ...


class LocalPhotoStorage:
    """Filesystem backend rooted at a private directory."""

    def __init__(self, root: str):
        self.root = os.path.abspath(root)
        os.makedirs(self.root, exist_ok=True)

    def _resolve(self, key: str) -> str:
        # Keys are server-generated "<uuid>.<ext>"; reject anything that
        # could escape the storage root (defense in depth).
        if "/" in key or "\\" in key or ".." in key:
            raise ValueError("invalid storage key")
        path = os.path.abspath(os.path.join(self.root, key))
        if not path.startswith(self.root + os.sep):
            raise ValueError("invalid storage key")
        return path

    def save(self, data: bytes, extension: str) -> str:
        key = f"{uuid.uuid4().hex}{extension}"
        with open(self._resolve(key), "wb") as f:
            f.write(data)
        return key

    def open(self, key: str) -> BinaryIO:
        return open(self._resolve(key), "rb")

    def delete(self, key: str) -> None:
        try:
            os.remove(self._resolve(key))
        except FileNotFoundError:
            pass


# Content-type allowlist with the extension we store (derived from the
# *validated* type, never from the client filename).
EXTENSION_BY_TYPE = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


def sniff_image_type(data: bytes) -> str | None:
    """Identify JPEG/PNG/WebP from magic bytes. Returns content-type or None.

    Deliberately dependency-free: the declared ``UploadFile.content_type``
    is client-controlled, so bytes are the ground truth.
    """
    if len(data) < 12:
        return None
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def sanitize_display_filename(name: str | None, limit: int = 120) -> str | None:
    """Keep a safe display-only version of the client filename."""
    if not name:
        return None
    base = os.path.basename(name).strip()
    base = "".join(c for c in base if c.isprintable())
    return base[:limit] or None
