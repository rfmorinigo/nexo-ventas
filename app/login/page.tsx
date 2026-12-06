import Login from "../../src/ui/pages/Login";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ setup?: string }>;
}) {
  return <Login setup={(await searchParams).setup === "1"} />;
}
