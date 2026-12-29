import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

// The invitation measures the screen and draws itself in the browser, so it loads there only.
const Invitation = lazy(() => import("../components/invitation/Invitation").then((module) => ({ default: module.Invitation })));

const title = "Natalija & Aleksandar · Pozivnica";
const description = "Pozivnica za venčanje Natalije i Aleksandra i krštenje Maksima, 07.08.2027. u Kruševcu.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const ground = <div className="invitation-ground fixed inset-0" />;
  return (
    <ClientOnly fallback={ground}>
      <Suspense fallback={ground}>
        <Invitation />
      </Suspense>
    </ClientOnly>
  );
}
