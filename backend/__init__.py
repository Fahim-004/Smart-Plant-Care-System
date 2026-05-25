"""
Backend package initialization.

This module exposes the SQLAlchemy database instance so models can import it
without creating circular dependencies. Extensions are bound to the Flask
application inside `backend.app.create_app`.
"""
from flask_sqlalchemy import SQLAlchemy

# SQLAlchemy database instance (initialized in create_app)
db = SQLAlchemy()


