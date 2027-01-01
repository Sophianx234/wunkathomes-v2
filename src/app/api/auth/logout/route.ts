import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/session";

export async function GET(request: Request) {
  await deleteSession();

  const url = new URL(request.url);
  const reason = url.searchParams.get("reason");
  const targetPath = reason === "suspended" ? "/login?suspended=1" : "/login";

  const response = NextResponse.redirect(new URL(targetPath, request.url));
  response.cookies.delete("auth-token");

  return response;
}
