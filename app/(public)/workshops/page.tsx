import { redirect } from "next/navigation";

export const metadata = {
  title: "Workshops"
};

export default async function WorkshopsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value.trim()) next.set(key, value);
  }
  redirect(`${basePath}/${next.toString() ? `?${next.toString()}` : ""}#workshops`);
}
