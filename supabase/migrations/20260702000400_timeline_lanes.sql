-- Add timeline lane properties to tag_buttons
ALTER TABLE tag_buttons ADD COLUMN IF NOT EXISTS show_as_timeline_lane BOOLEAN DEFAULT false;
ALTER TABLE tag_buttons ADD COLUMN IF NOT EXISTS timeline_lane_name TEXT;
ALTER TABLE tag_buttons ADD COLUMN IF NOT EXISTS timeline_lane_order INTEGER DEFAULT 0;
ALTER TABLE tag_buttons ADD COLUMN IF NOT EXISTS timeline_marker_style TEXT DEFAULT 'standard';
