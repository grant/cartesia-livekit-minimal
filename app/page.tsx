"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track, type RemoteTrack } from "livekit-client";
import styles from "./page.module.css";

const TTS = "cartesia-tts";

async function unpublishTts(room: Room) {
  for (const p of room.localParticipant.trackPublications.values()) {
    if (p.trackName === TTS && p.track) {
      await room.localParticipant.unpublishTrack(p.track);
    }
  }
}

export default function Home() {
  const url = process.env.NEXT_PUBLIC_LIVEKIT_URL ?? "";
  const roomRef = useRef<Room | null>(null);
  const actxRef = useRef<AudioContext | null>(null);
  const ttsRef = useRef<MediaStreamTrack | null>(null);
  const remoteRef = useRef<HTMLDivElement | null>(null);

  const [roomName, setRoomName] = useState("demo-room");
  const [identity, setIdentity] = useState("");
  const [transcript, setTranscript] = useState("Hello from Cartesia via LiveKit.");
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Disconnected.");

  const wireRemote = useCallback((room: Room) => {
    const host = remoteRef.current;
    if (!host) return;
    const play = (t: RemoteTrack) => {
      if (t.kind !== Track.Kind.Audio) return;
      const a = t.attach();
      a.autoplay = true;
      host.appendChild(a);
    };
    const onSub = (t: RemoteTrack) => play(t);
    room.on(RoomEvent.TrackSubscribed, onSub);
    room.remoteParticipants.forEach((p) =>
      p.trackPublications.forEach((pub) => {
        const t = pub.track;
        if (t?.kind === Track.Kind.Audio) play(t);
      }),
    );
    return () => {
      room.off(RoomEvent.TrackSubscribed, onSub);
      host.replaceChildren();
    };
  }, []);

  useEffect(() => {
    const room = roomRef.current;
    if (!room || !connected) return;
    return wireRemote(room);
  }, [connected, wireRemote]);

  useEffect(
    () => () => {
      roomRef.current?.disconnect();
      roomRef.current = null;
    },
    [],
  );

  const connect = async () => {
    if (!url) {
      setStatus("Set NEXT_PUBLIC_LIVEKIT_URL in .env.local");
      return;
    }
    setBusy(true);
    setStatus("Token…");
    try {
      const id = identity.trim() || `user-${crypto.randomUUID().slice(0, 8)}`;
      const res = await fetch("/api/livekit-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room: roomName, identity: id }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setStatus(data.error ?? `HTTP ${res.status}`);
        return;
      }
      const room = new Room();
      setStatus("Connecting…");
      await room.connect(url, data.token);
      await room.startAudio();
      roomRef.current = room;
      setConnected(true);
      setStatus(`Connected as ${id}`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    setBusy(true);
    try {
      const room = roomRef.current;
      if (room) {
        await unpublishTts(room);
        ttsRef.current?.stop();
        ttsRef.current = null;
        room.disconnect();
        roomRef.current = null;
      }
      setConnected(false);
      setStatus("Disconnected.");
    } finally {
      setBusy(false);
    }
  };

  const speak = async () => {
    const room = roomRef.current;
    if (!room || !connected) return;
    setBusy(true);
    setStatus("TTS…");
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as {
          error?: string;
          detail?: string;
        };
        setStatus([j.error, j.detail].filter(Boolean).join(": ") || (await res.text()));
        return;
      }
      const wav = await res.arrayBuffer();
      const ctx = actxRef.current ?? new AudioContext();
      actxRef.current = ctx;
      await ctx.resume();
      const buf = await ctx.decodeAudioData(wav.slice(0));
      const dest = ctx.createMediaStreamDestination();
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(dest);
      const prev = ttsRef.current;
      if (prev) {
        await unpublishTts(room);
        prev.stop();
      }
      const track = dest.stream.getAudioTracks()[0];
      ttsRef.current = track;
      await room.localParticipant.publishTrack(track, {
        name: TTS,
        source: Track.Source.Unknown,
      });
      src.start(0);
      setStatus("Published. Second tab + same room = hear it.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>LiveKit + Cartesia</h1>
      <p className={styles.hint}>JWT + TTS on server; browser publishes WAV.</p>

      {!url ? (
        <p className={styles.status}>Missing NEXT_PUBLIC_LIVEKIT_URL — see README.</p>
      ) : null}

      <div className={styles.row}>
        <label htmlFor="room">Room</label>
        <input
          id="room"
          value={roomName}
          onChange={(e) => setRoomName(e.target.value)}
          disabled={connected || busy}
        />
      </div>

      <div className={styles.row}>
        <label htmlFor="id">Identity</label>
        <input
          id="id"
          placeholder="auto"
          value={identity}
          onChange={(e) => setIdentity(e.target.value)}
          disabled={connected || busy}
        />
      </div>

      <div className={styles.row}>
        <label htmlFor="tx">Transcript</label>
        <textarea
          id="tx"
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          disabled={busy}
        />
      </div>

      <div className={styles.actions}>
        {!connected ? (
          <button type="button" onClick={() => void connect()} disabled={busy || !url}>
            Connect
          </button>
        ) : (
          <button type="button" onClick={() => void disconnect()} disabled={busy}>
            Disconnect
          </button>
        )}
        <button type="button" onClick={() => void speak()} disabled={!connected || busy}>
          TTS
        </button>
      </div>

      <p className={styles.status}>{status}</p>
      <div ref={remoteRef} className={styles.hint} aria-live="polite" />
    </div>
  );
}
