import { NextResponse, type NextRequest } from "next/server"
import { buildOpenApiDocument } from "@/lib/integrations/catalog"

/**
 * The machine-readable API description. Public on purpose: it documents the
 * interface only and contains no organization data, so tools such as Postman
 * or a code generator can import it by URL.
 */
export function GET(request: NextRequest) {
  return NextResponse.json(buildOpenApiDocument(request.nextUrl.origin), {
    headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" },
  })
}
