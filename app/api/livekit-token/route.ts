import { AccessToken } from "livekit-server-sdk";
import { NextResponse } from "next/server";

type Body = { room?: string; identity?: string };

export async function POST(request: Request) {
  const key = process.env.LIVEKIT_API_KEY;
  const secret = process.env.LIVEKIT_API_SECRET;
  if (!key || !secret) {
    return NextResponse.json(
      { error: "Set LIVEKIT_API_KEY and LIVEKIT_API_SECRET in .env.local" },
      { status: 500 },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Expected JSON body" }, { status: 400 });
  }

  const room = body.room?.trim() || "demo-room";
  const identity =
    body.identity?.trim() || `user-${crypto.randomUUID().slice(0, 8)}`;

  const token = new AccessToken(key, secret, { identity });
  token.addGrant({
    room,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
  });

  return NextResponse.json({
    token: await token.toJwt(),
    room,
    identity,
  });
}
