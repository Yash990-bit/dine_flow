"""Repeatable 10,000+ menu-item multi-restaurant analytics benchmark script.

Usage:
    cd services/api
    uv run python -m scripts.benchmark_analytics --items 10000
    uv run python -m scripts.benchmark_analytics --items 10000 --sqlite-memory
"""

from __future__ import annotations

import argparse
import asyncio
from decimal import Decimal
import statistics
import time
import uuid

import fakeredis.aioredis
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.cache.analytics_cache import AnalyticsCache
from app.core.config import get_settings
from app.core.security import hash_password
from app.database.base import Base
from app.models.menu import DietaryLabel, Menu, MenuCategory, MenuItem, MenuStatus
from app.models.restaurant import MembershipRole, Restaurant, RestaurantMembership
from app.models.user import User
from app.services.analytics_service import AnalyticsService


async def seed_synthetic_dataset(
    db: AsyncSession,
    *,
    num_restaurants: int = 5,
    menus_per_restaurant: int = 4,
    categories_per_menu: int = 5,
    total_items: int = 10_000,
) -> tuple[uuid.UUID, uuid.UUID]:
    owner = User(
        email=f"bench-{uuid.uuid4().hex[:8]}@dineflow.test",
        password_hash=hash_password("BenchPass123!"),
        full_name="Benchmark Owner",
    )
    db.add(owner)
    await db.flush()

    target_restaurant_id: uuid.UUID | None = None
    items_per_cat = max(
        1, total_items // (num_restaurants * menus_per_restaurant * categories_per_menu)
    )
    created_items = 0

    for r_idx in range(num_restaurants):
        currency = "USD" if r_idx % 2 == 0 else "INR"
        restaurant = Restaurant(
            name=f"Benchmark Kitchen {r_idx + 1}",
            slug=f"bench-kitchen-{r_idx + 1}-{uuid.uuid4().hex[:6]}",
            currency=currency,
            timezone="UTC",
        )
        db.add(restaurant)
        await db.flush()
        if target_restaurant_id is None:
            target_restaurant_id = restaurant.id

        db.add(
            RestaurantMembership(
                user_id=owner.id,
                restaurant_id=restaurant.id,
                role=MembershipRole.OWNER,
            )
        )

        for m_idx in range(menus_per_restaurant):
            menu = Menu(
                restaurant_id=restaurant.id,
                name=f"Menu {m_idx + 1}",
                currency=currency,
                status=MenuStatus.PUBLISHED if m_idx % 2 == 0 else MenuStatus.DRAFT,
                sort_order=m_idx,
            )
            db.add(menu)
            await db.flush()

            for c_idx in range(categories_per_menu):
                cat = MenuCategory(
                    restaurant_id=restaurant.id,
                    menu_id=menu.id,
                    name=f"Category {c_idx + 1}",
                    display_order=c_idx,
                )
                db.add(cat)
                await db.flush()

                batch: list[MenuItem] = []
                for i_idx in range(items_per_cat):
                    if created_items >= total_items and r_idx == num_restaurants - 1:
                        break
                    price = Decimal(f"{5 + ((i_idx * 7 + c_idx) % 120)}.50")
                    batch.append(
                        MenuItem(
                            restaurant_id=restaurant.id,
                            menu_id=menu.id,
                            category_id=cat.id,
                            name=f"Dish {r_idx}-{m_idx}-{c_idx}-{i_idx}",
                            description="Freshly prepared" if i_idx % 5 != 0 else None,
                            price=price,
                            currency=currency,
                            dietary_label=(
                                DietaryLabel.VEGETARIAN
                                if i_idx % 2 == 0
                                else DietaryLabel.NON_VEGETARIAN
                            ),
                            is_available=(i_idx % 4 != 0),
                            display_order=i_idx,
                        )
                    )
                    created_items += 1
                if batch:
                    db.add_all(batch)

    await db.commit()
    assert target_restaurant_id is not None
    return owner.id, target_restaurant_id


async def run_benchmark(total_items: int, sqlite_memory: bool, iterations: int) -> None:
    settings = get_settings()
    db_url = "sqlite+aiosqlite:///:memory:" if sqlite_memory else settings.database_url
    engine = create_async_engine(db_url, future=True)
    if sqlite_memory:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    fake_redis = fakeredis.aioredis.FakeRedis(decode_responses=True)
    cache = AnalyticsCache()

    async with session_factory() as db:
        t0 = time.perf_counter()
        user_id, restaurant_id = await seed_synthetic_dataset(db, total_items=total_items)
        seed_ms = (time.perf_counter() - t0) * 1000
        print(f"Seeded {total_items} items across 5 restaurants in {seed_ms:.1f} ms")

        service = AnalyticsService(db=db, redis_client=fake_redis, cache=cache)

        uncached_ms: list[float] = []
        for _ in range(iterations):
            t1 = time.perf_counter()
            await service.get_overview(restaurant_id, user_id, bypass_cache=True)
            await service.get_categories_analytics(restaurant_id, bypass_cache=True)
            await service.get_price_distribution(restaurant_id, bypass_cache=True)
            uncached_ms.append((time.perf_counter() - t1) * 1000)

        # Warm cache once
        await service.get_overview(restaurant_id, user_id)
        await service.get_categories_analytics(restaurant_id)
        await service.get_price_distribution(restaurant_id)

        cached_ms: list[float] = []
        for _ in range(iterations):
            t2 = time.perf_counter()
            await service.get_overview(restaurant_id, user_id)
            await service.get_categories_analytics(restaurant_id)
            await service.get_price_distribution(restaurant_id)
            cached_ms.append((time.perf_counter() - t2) * 1000)

        print(
            f"Uncached median: {statistics.median(uncached_ms):.2f} ms | "
            f"Cached median: {statistics.median(cached_ms):.2f} ms | "
            f"Cache metrics: {cache.metrics.to_dict()}"
        )

    await fake_redis.aclose()
    await engine.dispose()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--items", type=int, default=10_000)
    parser.add_argument("--iterations", type=int, default=5)
    parser.add_argument("--sqlite-memory", action="store_true")
    args = parser.parse_args()
    asyncio.run(run_benchmark(args.items, args.sqlite_memory, args.iterations))


if __name__ == "__main__":
    main()
