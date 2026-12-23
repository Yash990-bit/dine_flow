from fastapi import APIRouter
from app.api.v1.endpoints import analytics, approvals, assistant, auth, extractions, health, internal_mcp, menus, restaurants

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(restaurants.router)
api_router.include_router(menus.router)
api_router.include_router(analytics.router)
api_router.include_router(extractions.router)
api_router.include_router(assistant.router)
api_router.include_router(approvals.router)
api_router.include_router(internal_mcp.router)
