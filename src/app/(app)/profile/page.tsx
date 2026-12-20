import { Suspense } from "react";
import { LoadingState } from "@/components/loading-state";
import { ProfileContent } from "./content";

export const instant = false;

export default function ProfilePage() {
  return (
    <Suspense fallback={<LoadingState label="Loading profile..." className="min-h-[50vh]" />}>
      <ProfileContent />
    </Suspense>
  );
}
