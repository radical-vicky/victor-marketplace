import { useAuth } from "@clerk/expo";
import { useCallback, useEffect, useState } from "react";
import { marketplaceApi } from "./api";
import type { MyListings } from "./marketplace";

export function useMyListings() {
  const { getToken } = useAuth();
  const [listings, setListings] = useState<MyListings>({ providers: [], products: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await marketplaceApi.myListings(getToken);
      setListings(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your listings");
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { listings, loading, error, refresh, setListings };
}
