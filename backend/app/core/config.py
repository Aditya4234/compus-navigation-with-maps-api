from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    APP_NAME: str = "CampusNav"
    APP_ENV: str = "development"
    DEBUG: bool = True
    SECRET_KEY: str = "dev-secret"
    DATABASE_URL: str = "sqlite:///./campusnav.db"
    JWT_SECRET_KEY: str = "dev-jwt-secret-key-change-me-very-long-and-secure"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440
    GOOGLE_MAPS_API_KEY: str = "demo_key"
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:3001"
    # Comma-separated campus domains. Empty = allow any email (tests).
    ALLOWED_EMAIL_DOMAIN: str = "muit.in,muit.ac.in"
    RATE_LIMIT_RPM: int = 120
    # --- Field photo storage (Phase 3) ---
    # Local directory backend; swap the PhotoStorage implementation for object
    # storage later without changing endpoints. Never served as public static.
    PHOTO_STORAGE_DIR: str = "storage/location_photos"
    PHOTO_MAX_BYTES: int = 8 * 1024 * 1024
    PHOTO_ALLOWED_TYPES: str = "image/jpeg,image/png,image/webp"
    OLLAMA_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "phi3:mini"
    LOCAL_LLM_ENABLED: bool = False
    SHOW_RESET_TOKEN: bool = True  # false in production (email only)
    # --- Clerk (Phase 7 auth) ---
    # CLERK_SECRET_KEY:      backend secret from Clerk Dashboard (sk_test_...). Never expose to client.
    # CLERK_PUBLISHABLE_KEY: public key (pk_test_...) used by frontend.
    # CLERK_ISSUER:          https://<your-app>.clerk.accounts.dev
    # CLERK_WEBHOOK_SECRET:  signing secret (whsec_...) from Clerk Dashboard -> Webhooks.
    # When CLERK_ISSUER + CLERK_PUBLISHABLE_KEY are set, bearer tokens are verified against
    # Clerk's JWKS; the local JWT flow remains as a dev fallback when Clerk is not configured.
    CLERK_SECRET_KEY: str = ""
    CLERK_PUBLISHABLE_KEY: str = ""
    CLERK_ISSUER: str = ""
    CLERK_JWKS_URL: str = ""
    CLERK_WEBHOOK_SECRET: str = ""

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() == "production"

    def validate_secrets(self):
        if self.is_production:
            weak = {"dev-jwt-secret-key-change-me-very-long-and-secure", "super-secret-jwt-key-change-in-production-please"}
            if self.JWT_SECRET_KEY in weak:
                raise RuntimeError("Set a strong JWT_SECRET_KEY in production")
            if self.GOOGLE_MAPS_API_KEY in {"demo_key", "your_google_maps_api_key_here"}:
                raise RuntimeError("Set a real GOOGLE_MAPS_API_KEY in production")
            if len(self.JWT_SECRET_KEY) < 32:
                raise RuntimeError("JWT_SECRET_KEY must be at least 32 characters")

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def allowed_email_domains(self) -> List[str]:
        return [d.strip().lower().lstrip("@") for d in self.ALLOWED_EMAIL_DOMAIN.split(",") if d.strip()]

    @property
    def photo_allowed_types(self) -> List[str]:
        return [t.strip().lower() for t in self.PHOTO_ALLOWED_TYPES.split(",") if t.strip()]

    @property
    def clerk_enabled(self) -> bool:
        """Clerk is live when we have an issuer to trust and a publishable key to pair with the frontend."""
        return bool(self.CLERK_ISSUER and self.CLERK_PUBLISHABLE_KEY)

    @property
    def clerk_jwks_url(self) -> str:
        if self.CLERK_JWKS_URL:
            return self.CLERK_JWKS_URL
        return f"{self.CLERK_ISSUER.rstrip('/')}/.well-known/jwks.json"

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
