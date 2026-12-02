"use client";

import { useEffect } from "react";

export function AffiliateRefTracker({
  courseId,
  trackingCode,
}: {
  courseId: string;
  trackingCode: string;
}) {
  useEffect(() => {
    fetch("/api/affiliations/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId, trackingCode }),
    }).catch(() => {});
  }, [courseId, trackingCode]);

  return null;
}
