from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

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

    def create(self, user: User) -> User:
        user.email = user.email.strip().lower()
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user
