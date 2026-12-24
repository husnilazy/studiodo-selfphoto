import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { loadMemberCardBatch } from "@/lib/memberCard";
import BatchPrint from "./BatchPrint";

export const metadata = { title: "Cetak Kartu Member" };

export default async function BatchCardPage() {
  await requireUser(["owner", "admin"]);
  const d = await loadMemberCardBatch();
  if (!d) notFound();
  return (
    <>
      <div className="no-print">
        <PageHeader back="/member" title="Cetak Kartu Member (A4)" subtitle="Susun otomatis banyak kartu di satu lembar A4. Halaman depan & belakang sudah dicocokkan agar tidak terbalik saat dipotong." />
      </div>
      <BatchPrint members={d.members} brand={d.brand} stamps={d.stamps} host={d.host} />
    </>
  );
}
