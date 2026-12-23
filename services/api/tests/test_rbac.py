import uuid
import pytest
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth.dependencies import require_restaurant_role
from app.core.exceptions import ForbiddenError
from app.core.security import hash_password
from app.models.restaurant import MembershipRole, Restaurant, RestaurantMembership
from app.models.user import User


@pytest.mark.asyncio
async def test_rbac_dependency_enforces_roles_and_isolation(db_session: AsyncSession) -> None:
    user = User(
        email="staff@dineflow.ai",
        full_name="Staff Member",
        password_hash=hash_password("StrongPassword123!"),
    )
    restaurant_a = Restaurant(name="Bistro A", slug="bistro-a")
    restaurant_b = Restaurant(name="Bistro B", slug="bistro-b")
    db_session.add_all([user, restaurant_a, restaurant_b])
    await db_session.flush()

    membership = RestaurantMembership(
        user_id=user.id,
        restaurant_id=restaurant_a.id,
        role=MembershipRole.STAFF,
    )
    db_session.add(membership)
    await db_session.commit()

    owner_only = require_restaurant_role({MembershipRole.OWNER})
    staff_allowed = require_restaurant_role({MembershipRole.OWNER, MembershipRole.STAFF})

    # STAFF allowed on restaurant A for staff_allowed
    granted = await staff_allowed(restaurant_id=restaurant_a.id, current_user=user, db=db_session)
    assert granted.role == MembershipRole.STAFF

    # STAFF denied on restaurant A for owner_only
    with pytest.raises(ForbiddenError):
        await owner_only(restaurant_id=restaurant_a.id, current_user=user, db=db_session)

    # STAFF denied on restaurant B (cross-tenant isolation)
    with pytest.raises(ForbiddenError):
        await staff_allowed(restaurant_id=restaurant_b.id, current_user=user, db=db_session)

    # Non-existent restaurant -> ForbiddenError
    with pytest.raises(ForbiddenError):
        await staff_allowed(restaurant_id=uuid.uuid4(), current_user=user, db=db_session)
