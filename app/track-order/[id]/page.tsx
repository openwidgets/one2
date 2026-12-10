import Link from "next/link";
import { BuyerOrderTracking } from "@/components/storefront/order-tracking";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Track your one2 order",
  referrer: "no-referrer",
  robots: { index: false, follow: false, noarchive: true },
};

export default async function BuyerOrderTrackingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <main className="mx-auto max-w-2xl px-6 py-10">
    <Link href="/" className="text-sm font-semibold">one2</Link>
    <p className="mt-8 text-xs uppercase tracking-wide text-zinc-500">Private order tracking</p>
    <h1 className="mt-2 text-2xl font-semibold">Your order</h1>
    <p className="mt-2 mb-6 text-sm text-zinc-500">This private link shows seller-confirmed order and delivery updates.</p>
    <BuyerOrderTracking orderId={id} />
  </main>;
}
