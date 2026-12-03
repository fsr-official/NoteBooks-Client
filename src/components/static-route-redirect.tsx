"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function StaticRouteRedirect({ to }: { to: string }) {
  const router = useRouter();

  useEffect(() => {
    router.replace(to);
  }, [router, to]);

  return (
    <main className="next-reader-error">
      <p>This collection has moved.</p>
      <Link href={to}>Continue to the collection</Link>
    </main>
  );
}
