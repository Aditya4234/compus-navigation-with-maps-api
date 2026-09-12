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
    OLLAMA_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "phi3:mini"
    LOCAL_LLM_ENABLED: bool = False
    SHOW_RESET_TOKEN: bool = True  # false in production (email only)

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

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
