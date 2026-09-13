"""Clerk integration (Phase 7).

Identity chain enforced here:
    Clerk (verifies session token / webhook signature)
        -> PostgreSQL users.clerk_user_id
            -> CampusAgent User

Session tokens are verified *locally* against Clerk's published JWKS, so we never
trust a client-supplied user id/email header. The webhook keeps the PostgreSQL row
in sync with Clerk's source of truth (name/email/avatar/role).
"""
import base64
import hashlib
import hmac
import logging
import re
import time
from typing import Dict, List, Optional

import httpx
from jose import JWTError, jwt, jwk
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.user import User, UserRole

logger = logging.getLogger("campusnav.clerk")

# Clerk recommends caching the JWKS; keys rotate rarely.
JWKS_TTL_SECONDS = 6 * 60 * 60
_jwks_cache: Dict[str, object] = {"fetched_at": 0.0, "keys": []}


# --------------------------------------------------------------------------- #
# Session token verification (JWKS)
# --------------------------------------------------------------------------- #
def _fetch_jwks(force: bool = False) -> List[dict]:
    now = time.time()
    if not force and _jwks_cache["keys"] and now - float(_jwks_cache["fetched_at"]) < JWKS_TTL_SECONDS:
        return _jwks_cache["keys"]
    if not settings.clerk_enabled:
        return []
    try:
        resp = httpx.get(settings.clerk_jwks_url, timeout=8)
        resp.raise_for_status()
        _jwks_cache["keys"] = (resp.json() or {}).get("keys", [])
        _jwks_cache["fetched_at"] = now
    except Exception as exc:  # noqa: BLE001
        logger.warning("clerk JWKS fetch failed: %s", exc)
    return _jwks_cache["keys"]


def _unverified_header(token: str) -> Optional[dict]:
    try:
        return jwt.get_unverified_header(token)
    except Exception:  # noqa: BLE001
        return None


def verify_clerk_token(token: str) -> Optional[dict]:
    """Verify a Clerk session JWT against the instance JWKS.

    Returns the decoded claims (including ``sub`` = Clerk user id) or None.
    Returns None immediately when Clerk is not configured.
    """
    if not settings.clerk_enabled:
        return None

    keys = _fetch_jwks()
    if not keys:
        return None

    header = _unverified_header(token)
    kid = (header or {}).get("kid")

    def _try_keys(key_list: List[dict]):
        used_refresh = force_refresh
        for key in key_list:
            if kid and key.get("kid") != kid:
                continue
            public_key = _build_public_key(key)
            if public_key is None:
                continue
            try:
                claims = jwt.decode(
                    token,
                    public_key,
                    algorithms=[key.get("alg", "RS256")],
                    issuer=settings.CLERK_ISSUER,
                    options={
                        "verify_aud": False,
                        "verify_exp": True,
                        "verify_iat": True,
                        "verify_nbf": True,
                        "verify_sub": True,
                    },
                )
                if claims.get("sub"):
                    return claims
            except Exception:  # noqa: BLE001
                continue
        return None

    claims = _try_keys(keys)
    if claims is None and kid:
        # Key rotation: force one refresh then retry the kid.
        claims = _try_keys(_fetch_jwks(force=True))
    return claims or None


def _build_public_key(jwk_dict: dict):
    try:
        return jwk.construct(jwk_dict)
    except Exception as exc:  # noqa: BLE001
        logger.debug("clerk JWK construct failed: %s", exc)
        return None


# --------------------------------------------------------------------------- #
# Webhook verification (Svix signature scheme)
# --------------------------------------------------------------------------- #
def verify_clerk_webhook(raw_body: bytes, headers) -> bool:
    """Verify the Svix ``svix-*`` signature on a Clerk webhook payload."""
    secret = settings.CLERK_WEBHOOK_SECRET
    if not secret:
        if settings.is_production:
            raise PermissionError("CLERK_WEBHOOK_SECRET is required in production")
        logger.warning("clerk webhook: no CLERK_WEBHOOK_SECRET configured - accepting in dev mode")
        return True

    svix_id = headers.get("svix-id")
    svix_ts = headers.get("svix-timestamp")
    signatures = headers.get("svix-signature", "")
    if not (svix_id and svix_ts and signatures):
        return False
    try:
        if abs(time.time() - int(svix_ts)) > 5 * 60:
            return False
    except ValueError:
        return False

    msg = f"{svix_id}.{svix_ts}.".encode("utf-8") + raw_body
    expected = base64.b64encode(hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).digest()).decode()
    for candidate in signatures.split(" "):
        if candidate.startswith("v1,") and hmac.compare_digest(candidate[3:], expected):
            return True
    return False


# --------------------------------------------------------------------------- #
# PostgreSQL synchronization
# --------------------------------------------------------------------------- #
_ROLE_MAP = {role.value: role for role in UserRole}


def map_role(value) -> UserRole:
    if isinstance(value, str) and value.upper() in _ROLE_MAP:
        return _ROLE_MAP[value.upper()]
    return UserRole.STUDENT


def _metadata_role(claims: dict):
    metadata = claims.get("public_metadata")
    if isinstance(metadata, dict):
        return metadata.get("role")
    if isinstance(metadata, str):
        return metadata
    return claims.get("role")


def _unique_username(db: Session, base: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9._-]", "", base)[:80] or "user"
    candidate = cleaned
    n = 1
    while db.query(User).filter(func.lower(User.username) == candidate.lower()).first():
        n += 1
        candidate = f"{cleaned}{n}"
    return candidate


def get_or_create_clerk_user(db: Session, claims: dict) -> Optional[User]:
    """Resolve the local User row for a verified Clerk identity.

    Postgres is the source of truth for *campus* identity (student_id, role, ...),
    so the row is created here only when the Clerk webhook has not run yet
    (e.g. local development without webhooks). Fields are taken from the token
    claims when present, otherwise sensible placeholders.
    """
    clerk_id = claims.get("sub")
    if not clerk_id:
        return None
    if not settings.clerk_enabled:
        return None

    user = db.query(User).filter(User.clerk_user_id == clerk_id).first()

    email = claims.get("email") or claims.get("email_address")
    if user is None and email:
        user = db.query(User).filter(func.lower(User.email) == email.lower()).first()

    if user is None:
        first = claims.get("first_name") or ""
        last = claims.get("last_name") or ""
        name = claims.get("name") or f"{first} {last}".strip() or "Campus User"
        email_value = (email or f"{clerk_id}@campusnav.local").lower()
        user = User(
            clerk_user_id=clerk_id,
            name=name.strip()[:100],
            username=_unique_username(db, claims.get("username") or email_value.split("@")[0]),
            email=email_value,
            password_hash="",  # no local password; authentication is delegated to Clerk
            role=map_role(_metadata_role(claims)),
            avatar_url=claims.get("avatar_url") or claims.get("image_url"),
            student_id=claims.get("student_id"),
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        logger.info("clerk: auto-created User id=%s clerk=%s email=%s", user.id, clerk_id, email_value)
    else:
        changed = False
        if not user.clerk_user_id:
            user.clerk_user_id = clerk_id
            changed = True
        avatar = claims.get("avatar_url") or claims.get("image_url")
        if avatar and user.avatar_url != avatar:
            user.avatar_url = avatar
            changed = True
        if changed:
            db.commit()
            db.refresh(user)
    return user


def sync_user_from_webhook(db: Session, data: dict) -> Optional[User]:
    """Upsert a User row from a Clerk ``user.created`` / ``user.updated`` event."""
    clerk_id = data.get("id")
    if not clerk_id:
        return None

    emails = data.get("email_addresses") or []
    email = next((e.get("email_address") for e in emails if e.get("email_address")), None)
    image_url = data.get("image_url")
    student_id = None
    role = None

    metadata = data.get("public_metadata") or {}
    if isinstance(metadata, dict):
        role = metadata.get("role")
        student_id = metadata.get("student_id")

    user = db.query(User).filter(User.clerk_user_id == clerk_id).first()
    if user is None and email:
        user = db.query(User).filter(func.lower(User.email) == email.lower()).first()

    if user is None:
        name = data.get("first_name") or data.get("last_name") or "Campus User"
        email_value = (email or f"{clerk_id}@campusnav.local").lower()
        user = User(
            clerk_user_id=clerk_id,
            name=f"{data.get('first_name') or ''} {data.get('last_name') or ''}".strip()[:100] or "Campus User",
            username=_unique_username(db, (data.get("username") or email_value.split("@")[0])),
            email=email_value,
            password_hash="",
            role=map_role(role),
            student_id=student_id,
            avatar_url=image_url,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        logger.info("clerk webhook: created User id=%s clerk=%s", user.id, clerk_id)
    else:
        user.clerk_user_id = clerk_id
        if email:
            user.email = email.lower()
        if data.get("first_name") or data.get("last_name"):
            user.name = f"{data.get('first_name') or ''} {data.get('last_name') or ''}".strip()[:100]
        if image_url:
            user.avatar_url = image_url
        if role:
            user.role = map_role(role)
        if student_id:
            user.student_id = student_id
        db.commit()
        db.refresh(user)
        logger.info("clerk webhook: updated User id=%s clerk=%s", user.id, clerk_id)
    return user


def deactivate_user(db: Session, data: dict) -> None:
    clerk_id = data.get("id")
    if not clerk_id:
        return
    user = db.query(User).filter(User.clerk_user_id == clerk_id).first()
    if user:
        user.is_active = False
        db.commit()
        logger.info("clerk webhook: deactivated User id=%s clerk=%s", user.id, clerk_id)