import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  redirect(`/leagues/join?code=${encodeURIComponent(code)}`);
}
