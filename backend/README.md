# Video Sharing Backend

Backend API for video sharing platform with Supabase.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
```bash
cp .env.example .env
```

Edit `.env` and add your Supabase credentials:
- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Your service role key (from Supabase dashboard)
- `SUPABASE_STORAGE_BUCKET`: Storage bucket name (default: `videos`)

3. Set up Supabase:

### Create Storage Bucket
- Go to Storage in Supabase dashboard
- Create a new bucket named `videos`
- Make it **public**

### Create Database Table
Run this SQL in Supabase SQL Editor:

```sql
-- Create videos table
CREATE TABLE videos (
  id text PRIMARY KEY,
  video_url text NOT NULL,
  views integer DEFAULT 0,
  max_completion integer DEFAULT 0,
  created_at timestamp DEFAULT now()
);

-- Function to increment views
CREATE OR REPLACE FUNCTION increment_views(video_id text)
RETURNS void AS $$
BEGIN
  UPDATE videos
  SET views = views + 1
  WHERE id = video_id;
END;
$$ LANGUAGE plpgsql;

-- Function to update max completion
CREATE OR REPLACE FUNCTION update_max_completion(video_id text, new_completion integer)
RETURNS void AS $$
BEGIN
  UPDATE videos
  SET max_completion = GREATEST(max_completion, new_completion)
  WHERE id = video_id;
END;
$$ LANGUAGE plpgsql;
```

## Run

Development:
```bash
npm run dev
```

Production:
```bash
npm run build
npm start
```

## API Endpoints

### POST /api/videos
Upload a video.

**Request:**
- Content-Type: `multipart/form-data`
- Field: `video` (file, .webm or .mp4)

**Response:**
```json
{
  "videoId": "abc123",
  "shareUrl": "http://localhost:4000/share/abc123"
}
```

### GET /api/videos/:id
Get video metadata.

**Response:**
```json
{
  "videoUrl": "https://...",
  "views": 42,
  "maxCompletion": 85
}
```

### POST /api/videos/:id/view
Record a view (increments view count).

**Response:** 204 No Content

### POST /api/videos/:id/progress
Update watch progress.

**Request:**
```json
{
  "completionPercent": 75
}
```

**Response:** 204 No Content
