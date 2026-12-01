// Minimal Deno globals so `tsc` (Node) can type-check the Edge Function entry.
declare const Deno: {
  env: { get(key: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): unknown;
};
