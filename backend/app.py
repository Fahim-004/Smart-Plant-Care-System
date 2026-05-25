"""
Flask application factory for the Smart Plant Care Dashboard backend.

The factory pattern keeps the application modular and testable. Blueprints
are registered here and extensions are initialized.
"""
from __future__ import annotations

import logging
import os
from logging.handlers import RotatingFileHandler
from typing import Optional

from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from backend import db
from backend.config import Config, config_by_name

load_dotenv()


jwt = JWTManager()
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["5000 per day", "500 per hour"],
    storage_uri="memory://",
)


def create_app(config_name: Optional[str] = None) -> Flask:
    """
    Application factory.

    Args:
        config_name: Optional name of the configuration profile to use.
            Defaults to the value of the FLASK_ENV environment variable.

    Returns:
        A configured Flask application instance.
    """
    app = Flask(__name__)

    env_config = config_name or os.getenv("FLASK_ENV", "development")
    app_config = config_by_name.get(env_config, Config)
    app.config.from_object(app_config)

    # Initialize extensions
    db.init_app(app)
    jwt.init_app(app)
    limiter.init_app(app)
    CORS(
        app,
        resources={r"/api/*": {"origins": "*"}},
        supports_credentials=True,
        methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    # Setup logging
    if not app.debug:
        # Create logs directory if it doesn't exist
        log_dir = os.path.join(os.path.dirname(__file__), "logs")
        os.makedirs(log_dir, exist_ok=True)

        file_handler = RotatingFileHandler(
            os.path.join(log_dir, "app.log"),
            maxBytes=10240000,  # 10MB
            backupCount=10,
        )
        file_handler.setFormatter(
            logging.Formatter(
                "%(asctime)s %(levelname)s: %(message)s [in %(pathname)s:%(lineno)d]"
            )
        )
        file_handler.setLevel(logging.INFO)
        app.logger.addHandler(file_handler)
        app.logger.setLevel(logging.INFO)
        app.logger.info("Application startup")

    # Register blueprints lazily to avoid circular imports
    from backend.routes.auth_routes import auth_bp
    from backend.routes.device_routes import devices_bp
    from backend.routes.plant_routes import plants_bp
    from backend.routes.data_routes import alerts_bp, data_bp
    from backend.routes.weather_routes import weather_bp
    from backend.routes.admin_routes import admin_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    # Initialize limiter in device routes before registering blueprint
    from backend.routes.device_routes import init_limiter

    init_limiter(limiter)

    app.register_blueprint(devices_bp, url_prefix="/api/devices")
    app.register_blueprint(plants_bp, url_prefix="/api/plants")
    app.register_blueprint(data_bp, url_prefix="/api/data")
    app.register_blueprint(alerts_bp, url_prefix="/api/alerts")
    app.register_blueprint(weather_bp, url_prefix="/api/weather")
    app.register_blueprint(admin_bp, url_prefix="/api/admin")

    @app.shell_context_processor
    def _make_shell_context():
        """Expose helpful objects within `flask shell` for debugging."""
        from backend import models  # pylint: disable=import-outside-toplevel

        return {"db": db, "models": models}

    @app.cli.command("init-db")
    def init_db_command():
        """
        Initialize the database by creating all tables.

        Uses SQLAlchemy's `create_all` for development convenience. For
        production deployments, Alembic migrations are strongly recommended to
        manage schema changes safely.
        """
        with app.app_context():
            db.create_all()
        print("Database tables created.")

    @app.cli.command("drop-db")
    def drop_db_command():
        """
        Drop all database tables.

        WARNING: This is a destructive operation that will delete all data.
        Only use this in development or when you have backups.
        """
        response = input(
            "WARNING: This will delete all database tables and data. "
            "Type 'yes' to confirm: "
        )
        if response.lower() != "yes":
            print("Operation cancelled.")
            return

        with app.app_context():
            db.drop_all()
        print("All database tables dropped.")

    @app.cli.command("rebuild-db")
    def rebuild_db_command():
        """
        Drop and recreate all database tables.

        WARNING: This is a destructive operation that will delete all data.
        Only use this in development or when you have backups.
        """
        response = input(
            "WARNING: This will delete all database tables and data, "
            "then recreate them. Type 'yes' to confirm: "
        )
        if response.lower() != "yes":
            print("Operation cancelled.")
            return

        with app.app_context():
            db.drop_all()
            db.create_all()
        print("Database rebuilt successfully.")

    return app


if __name__ == "__main__":
    # Running the app directly is convenient for development. In production,
    # use a WSGI server such as gunicorn instead.
    flask_env = os.getenv("FLASK_ENV", "development")
    application = create_app(flask_env)
    application.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=True)


