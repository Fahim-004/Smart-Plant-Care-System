"""
Application configuration module.

Loads environment variables and provides configuration objects for the Flask
application. In production, prefer a dedicated settings manager or secrets
store instead of relying solely on environment variables.
"""
import os
from datetime import timedelta

from dotenv import load_dotenv

load_dotenv()


class Config:
    """Base configuration shared by all environments."""

    SQLALCHEMY_DATABASE_URI = os.getenv(
        "DATABASE_URL", "postgresql://postgres:password@localhost:5432/smartplantdb"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "unsafe-development-key")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        seconds=int(os.getenv("JWT_ACCESS_EXPIRES", "900"))
    )  # 15 minutes default
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(
        seconds=int(os.getenv("JWT_REFRESH_EXPIRES", "2592000"))
    )  # 30 days default

    # Claim token configuration for device onboarding
    CLAIM_TOKEN_SECRET = os.getenv("CLAIM_TOKEN_SECRET", "")
    CLAIM_TOKEN_EXPIRY_SECONDS = int(os.getenv("CLAIM_TOKEN_EXPIRY_SECONDS", "600"))  # 10 minutes default

    # Device token hashing
    DEVICE_TOKEN_HASH_SALT = os.getenv("DEVICE_TOKEN_HASH_SALT", "")
    DEVICE_TOKEN_PEPPER = os.getenv("DEVICE_TOKEN_PEPPER", "")

    # Development flags
    DEV_ALLOW_OPEN_REGISTER = os.getenv("DEV_ALLOW_OPEN_REGISTER", "false").lower() == "true"

    OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY", "")
    ADMIN_SECRET = os.getenv("ADMIN_SECRET", "")


class DevelopmentConfig(Config):
    """Configuration for local development."""

    DEBUG = True


class ProductionConfig(Config):
    """Configuration for production deployments."""

    DEBUG = False


config_by_name = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
}


