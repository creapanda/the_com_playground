import { deleteCurrentSession } from "@/modules/auth/session";

export async function POST(request: Request) {
  await deleteCurrentSession();
  return Response.redirect(new URL("/login", request.url), 303);
}
