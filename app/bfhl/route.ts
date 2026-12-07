import { processBfhl } from "@/lib/bfhl/index"

export const runtime = "edge";

export async function GET() {
  return Response.json({ operation_code: 1 })
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { data?: string[] } | null

    if (!body || !body.data || !Array.isArray(body.data)) {
      return Response.json(
        { error: "data field must be an array" },
        { status: 400 }
      )
    }

    const result = processBfhl(body.data)
    return Response.json(result)
  } catch {
    return Response.json(
      { error: "invalid json" },
      { status: 400 }
    )
  }
}
