import { EditProjectClient } from "@/components/EditProjectClient";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditProjectPage({ params }: PageProps) {
  const { id } = await params;
  return <EditProjectClient projectId={id} />;
}
