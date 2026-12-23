"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { listRestaurants } from "@/lib/restaurant/api";
import type { Restaurant } from "@/types/restaurant";

const STORAGE_KEY = "dineflow_active_restaurant_id";

interface ActiveRestaurantContextValue {
  restaurants: Restaurant[];
  activeRestaurant: Restaurant | null;
  isLoading: boolean;
  error: string | null;
  selectRestaurant: (restaurantId: string) => void;
  refreshRestaurants: () => Promise<void>;
}

const ActiveRestaurantContext =
  createContext<ActiveRestaurantContextValue | null>(null);

export function ActiveRestaurantProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshRestaurants = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await listRestaurants(1, 50);
      setRestaurants(data.items);
      setError(null);

      const storedId =
        typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
      const validStored = data.items.find((r) => r.id === storedId);
      const nextId = validStored?.id ?? data.items[0]?.id ?? null;
      setActiveId(nextId);
      if (nextId && typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY, nextId);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load restaurants.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshRestaurants();
  }, [refreshRestaurants]);

  const selectRestaurant = useCallback(
    (restaurantId: string) => {
      const exists = restaurants.some((r) => r.id === restaurantId);
      if (!exists) return;
      setActiveId(restaurantId);
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEY, restaurantId);
      }
    },
    [restaurants],
  );

  const activeRestaurant =
    restaurants.find((r) => r.id === activeId) ?? restaurants[0] ?? null;

  return (
    <ActiveRestaurantContext.Provider
      value={{
        restaurants,
        activeRestaurant,
        isLoading,
        error,
        selectRestaurant,
        refreshRestaurants,
      }}
    >
      {children}
    </ActiveRestaurantContext.Provider>
  );
}

export function useActiveRestaurant() {
  const ctx = useContext(ActiveRestaurantContext);
  if (!ctx) {
    throw new Error(
      "useActiveRestaurant must be used inside ActiveRestaurantProvider",
    );
  }
  return ctx;
}
