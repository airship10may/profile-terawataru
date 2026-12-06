export default { async fetch(request: Request): Promise<Response> {
  if (new URL(request.url).pathname === "/api/health") {
    return Response.json({ status: "ok", source: "worker-probe" }, { headers: { "Cache-Control": "no-store" } });
  }
  return new Response("not-found-probe", { status: 404 });
} };
