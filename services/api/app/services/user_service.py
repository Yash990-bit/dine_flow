import uuid
from app.core.exceptions import NotFoundError
from app.repositories.membership_repository import MembershipRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import AuthMeResponse, MembershipSummary, UserResponse


class UserService:
    def __init__(
        self,
        user_repo: UserRepository,
        membership_repo: MembershipRepository,
    ) -> None:
        self.user_repo = user_repo
        self.membership_repo = membership_repo

    async def get_profile_with_memberships(self, user_id: uuid.UUID) -> AuthMeResponse:
        user = await self.user_repo.get_by_id(user_id)
        if not user or not user.is_active:
            raise NotFoundError("User account not found.")

        memberships = await self.membership_repo.get_user_memberships(user_id)
        summaries = [
            MembershipSummary(
                restaurant_id=m.restaurant_id,
                restaurant_name=m.restaurant.name,
                restaurant_slug=m.restaurant.slug,
                role=m.role,
            )
            for m in memberships
        ]
        return AuthMeResponse(
            user=UserResponse.model_validate(user),
            memberships=summaries,
        )
