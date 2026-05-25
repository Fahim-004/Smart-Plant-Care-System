"""
Authentication endpoints.

Routes in this blueprint manage user registration, login, and token refresh.
"""
from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask_jwt_extended import (
    create_access_token,
    create_refresh_token,
    get_jwt_identity,
    jwt_required,
)

from backend import db
from backend.models import User

auth_bp = Blueprint("auth", __name__)


@auth_bp.post("/register")
def register_user():
    """
    Register a new user.

    Request JSON schema::
        {
            "username": "string",
            "email": "string",
            "password": "string"
        }
    """
    payload = request.get_json(silent=True) or {}
    username = (payload.get("username") or "").strip()
    email = (payload.get("email") or "").strip().lower()
    password = payload.get("password")

    if not all([username, email, password]):
        return jsonify({"error": "username, email, and password are required."}), 400

    if User.query.filter((User.username == username) | (User.email == email)).first():
        return jsonify({"error": "Username or email already registered."}), 409

    user = User(username=username, email=email)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    return jsonify({"message": "User registered successfully.", "user": user.to_dict()}), 201


@auth_bp.post("/login")
def login_user():
    """
    Authenticate a user and issue JWTs.

    Request JSON schema::
        {
            "username": "string",  # optional if email provided
            "email": "string",     # optional if username provided
            "password": "string"
        }
    """
    payload = request.get_json(silent=True) or {}
    username = (payload.get("username") or "").strip()
    email = (payload.get("email") or "").strip().lower()
    password = payload.get("password")

    if not password or (not username and not email):
        return jsonify({"error": "Provide username or email along with password."}), 400

    user = None
    if email:
        user = User.query.filter_by(email=email).first()
    if not user and username:
        user = User.query.filter_by(username=username).first()

    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid credentials."}), 401

    identity = user.id
    access_token = create_access_token(identity=str(identity))
    refresh_token = create_refresh_token(identity=str(identity))

    return (
        jsonify(
            {
                "access_token": access_token,
                "refresh_token": refresh_token,
                "user": user.to_dict(),
            }
        ),
        200,
    )


@auth_bp.get("/refresh")
@jwt_required(refresh=True)
def refresh_access_token():
    """
    Refresh the access token using a valid refresh token.

    Response JSON schema::
        { "access_token": "string" }
    """
    identity = get_jwt_identity()
    access_token = create_access_token(identity=str(identity))
    return jsonify({"access_token": access_token}), 200


@auth_bp.patch("/me")
@jwt_required()
def update_user_profile():
    """
    Update the current user's profile.

    Request JSON schema::
        {
            "username": "string",  # optional
            "email": "string"      # optional
        }

    Response JSON schema::
        { "user": {...} }  # Updated user object
    """
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    payload = request.get_json(silent=True) or {}
    username = payload.get("username")
    email = payload.get("email")

    # Update username if provided
    if username is not None:
        username = username.strip()
        if username:
            # Check uniqueness
            existing = User.query.filter(User.username == username, User.id != user.id).first()
            if existing:
                return jsonify({"error": "Username already taken."}), 409
            user.username = username

    # Update email if provided
    if email is not None:
        email = email.strip().lower()
        if email:
            # Check uniqueness
            existing = User.query.filter(User.email == email, User.id != user.id).first()
            if existing:
                return jsonify({"error": "Email already taken."}), 409
            user.email = email

    try:
        db.session.add(user)
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": "Failed to update profile."}), 500

    return jsonify({"user": user.to_dict()}), 200


