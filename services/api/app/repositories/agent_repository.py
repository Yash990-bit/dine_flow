import uuid
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.agent import AgentConversation, AgentExecution


class AgentRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_conversation(
        self,
        restaurant_id: uuid.UUID,
        user_id: uuid.UUID,
        conversation_id: uuid.UUID,
    ) -> AgentConversation | None:
        stmt = (
            select(AgentConversation)
            .options(selectinload(AgentConversation.executions))
            .where(
                AgentConversation.id == conversation_id,
                AgentConversation.restaurant_id == restaurant_id,
                AgentConversation.user_id == user_id,
            )
            .execution_options(populate_existing=True)
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def list_conversations(
        self,
        restaurant_id: uuid.UUID,
        user_id: uuid.UUID,
        *,
        offset: int = 0,
        limit: int = 25,
    ) -> tuple[list[AgentConversation], int]:
        base = select(AgentConversation).where(
            AgentConversation.restaurant_id == restaurant_id,
            AgentConversation.user_id == user_id,
        )
        total = int(
            (await self.db.execute(select(func.count()).select_from(base.subquery()))).scalar_one()
        )
        rows = list(
            (
                await self.db.execute(
                    base.order_by(AgentConversation.updated_at.desc())
                    .offset(offset)
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return rows, total

    async def get_execution(
        self,
        restaurant_id: uuid.UUID,
        execution_id: uuid.UUID,
    ) -> AgentExecution | None:
        stmt = select(AgentExecution).where(
            AgentExecution.id == execution_id,
            AgentExecution.restaurant_id == restaurant_id,
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()
