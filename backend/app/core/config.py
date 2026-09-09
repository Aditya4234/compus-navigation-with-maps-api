from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    APP_NAME: str = "CampusNav"
    APP_ENV: str = "development"
    DEBUG: bool = True
    SECRET_KEY: str = "dev-secret"
    DATABASE_URL: str = "postgresql://campusnav:campusnav123@localhost:5432/campusnav"
    JWT_SECRET_KEY: str = "dev-jwt-secret-key-change-me-very-long-and-secure"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440
    GOOGLE_MAPS_API_KEY: str = "demo_key"
    CORS_ORIGINS: str = "http://localhost:3000"
    ALLOWED_EMAIL_DOMAIN: str = "muit.in"  # campus-only: only @muit.in allowed for register+login
    RATE_LIMIT_RPM: int = 120

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"

    def validate_secrets(self):
        if self.is_production:
            assert self.JWT_SECRET_KEY != "dev-jwt-secret-key-change-me-very-long-and-secure", "Set strong JWT_SECRET_KEY in production"
            assert self.GOOGLE_MAPS_API_KEY != "demo_key", "Set real GOOGLE_MAPS_API_KEY in production"
            assert len(self.JWT_SECRET_KEY) >= 32, "JWT_SECRET_KEY too short"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
