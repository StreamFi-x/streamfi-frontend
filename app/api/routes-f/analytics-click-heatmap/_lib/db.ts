import { sql } from "@vercel/postgres";

export async function ensureClickEventsSchema(): Promise<void> {
  await sql`
    CREATE TABLE IF NOT EXISTS route_f_click_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      channel_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      stream_id UUID REFERENCES stream_sessions(id) ON DELETE SET NULL,
      viewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
      x NUMERIC(6, 5) NOT NULL,
      y NUMERIC(6, 5) NOT NULL,
      clicked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT route_f_click_events_x_check CHECK (x >= 0 AND x <= 1),
      CONSTRAINT route_f_click_events_y_check CHECK (y >= 0 AND y <= 1)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_route_f_click_events_channel_time
      ON route_f_click_events (channel_id, clicked_at DESC)
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_route_f_click_events_channel_stream_time
      ON route_f_click_events (channel_id, stream_id, clicked_at DESC)
  `;
}
