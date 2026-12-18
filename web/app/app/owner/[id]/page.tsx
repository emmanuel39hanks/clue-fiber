import { Suspense } from "react";
import { Loading } from "@/components/app/AppShell";
import { OwnerView } from "@/components/app/OwnerView";

async function Owner({ params }: { params: PageProps<"/app/owner/[id]">["params"] }) {
  const { id } = await params;
  return <OwnerView ownerId={decodeURIComponent(id)} />;
}

export default function OwnerPage({ params }: PageProps<"/app/owner/[id]">) {
  return (
    <Suspense fallback={<Loading label="Opening the owner's view" />}>
      <Owner params={params} />
    </Suspense>
  );
}
