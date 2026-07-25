-- Alter video_events table to support relative spatial coordinates (x,y percentage pairs)
ALTER TABLE video_events ADD COLUMN IF NOT EXISTS zone_coords TEXT;
