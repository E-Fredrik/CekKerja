"use client";

import { useEffect, useState } from "react";

export function useFreePlan(): boolean {
  const [free, setFree] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/pay", { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setFree(data?.plan?.isPremium === false))
      .catch(() => null);
    return () => controller.abort();
  }, []);

  return free;
}
