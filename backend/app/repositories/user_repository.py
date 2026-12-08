from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError
from app.models.user import User


class UserRepository:
    """Repositorio de acceso a datos para usuarios y personal de salud."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, user_id: str) -> Optional[User]:
        stmt = (
            select(User)
            .options(joinedload(User.centro_salud))
            .where(User.id == user_id)
        )
        return self.db.scalars(stmt).first()

    def get_by_email(self, email: str) -> Optional[User]:
        normalized = email.strip().lower()
        stmt = (
            select(User)
            .options(joinedload(User.centro_salud))
            .where(User.email == normalized)
        )
        return self.db.scalars(stmt).first()

    def get_by_username(self, username: str) -> Optional[User]:
        normalized = username.strip().lower()
        stmt = (
            select(User)
            .options(joinedload(User.centro_salud))
            .where(func.lower(User.username) == normalized)
        )
        return self.db.scalars(stmt).first()

    def get_by_identifier(self, identifier: str) -> Optional[User]:
        normalized = identifier.strip().lower()
        if "@" in normalized:
            return self.get_by_email(normalized)

        by_username = self.get_by_username(normalized)
        if by_username:
            return by_username

        # Respaldo determinístico por prefijo único de correo institucional/personal
        stmt = (
            select(User)
            .options(joinedload(User.centro_salud))
            .where(func.lower(User.email).like(f"{normalized}@%"))
        )
        candidates = [
            u for u in self.db.scalars(stmt).all()
            if u.email.split("@")[0].lower() == normalized
        ]
        if len(candidates) == 1:
            return candidates[0]
        return None

    def create(self, user: User) -> User:
        user.email = user.email.strip().lower()
        if user.username:
            user.username = user.username.strip().lower()
        try:
            self.db.add(user)
            self.db.commit()
            self.db.refresh(user)
            return user
        except IntegrityError as exc:
            self.db.rollback()
            raise ConflictError(
                "El correo electrónico o nombre de usuario ya se encuentra registrado en PrediSalud."
            ) from exc

    def touch_last_login(self, user: User) -> None:
        user.ultimo_acceso = datetime.now(timezone.utc)
        try:
            self.db.commit()
            self.db.refresh(user)
        except Exception:
            self.db.rollback()
