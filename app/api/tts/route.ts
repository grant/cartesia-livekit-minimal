// Use /client so Next does not bundle root re-exports that pull optional `ws`.
import { Cartesia } from "@cartesia/cartesia-js/client";
import { APIError } from "@cartesia/cartesia-js/error";
import { NextResponse } from "next/server";

type Body = {
  transcript?: string;
};

export async function POST(request: Request) {
  const apiKey = process.env.CARTESIA_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Set CARTESIA_API_KEY in .env.local" },
      { status: 500 },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const transcript =
    typeof body.transcript === "string" ? body.transcript.trim() : "";
  if (!transcript) {
    return NextResponse.json({ error: "transcript is required" }, { status: 400 });
  }

  const modelId = process.env.CARTESIA_MODEL_ID ?? "sonic-3";
  const voiceId =
    process.env.CARTESIA_VOICE_ID ?? "694f9389-aac1-45b6-b726-9d9369183238";

  const client = new Cartesia({ apiKey });

  try {
    const upstream = await client.tts.generate({
      model_id: modelId,
      transcript,
      voice: { mode: "id", id: voiceId },
      output_format: {
        container: "wav",
        encoding: "pcm_s16le",
        sample_rate: 24000,
      },
    });

    const audio = await upstream.arrayBuffer();
    return new NextResponse(audio, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof APIError) {
      return NextResponse.json(
        {
          error: "Cartesia request failed",
          detail: e.message,
          status: e.status,
          body: e.error,
        },
        { status: e.status ?? 502 },
      );
    }
    throw e;
  }
}
