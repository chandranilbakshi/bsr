# BSR - Browser Screen Recorder

A full-stack video recording, trimming, and sharing application with analytics.

## Tech Stack

**Frontend:**
- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS
- FFmpeg.wasm (client-side video processing)

**Backend:**
- Node.js + Express
- TypeScript
- Supabase (Storage + Database)

## Prerequisites

- Node.js 18+ or Bun
- Supabase account (free tier works)

## Setup Instructions

### 1. Clone the Repository

```bash
git clone https://github.com/chandranilbakshi/bsr.git
cd bsr
```

### 2. Backend Setup

```bash
cd backend
```

#### Install Dependencies

```bash
npm install
# or
bun install
```

#### Configure Environment Variables

```bash
cp .env.example src/.env
```

Edit `src/.env` and add your credentials:

```env
PORT=4000
FRONTEND_URL=http://localhost:3000
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
SUPABASE_STORAGE_BUCKET=videos
```

#### Set Up Supabase

1. **Create Storage Bucket:**
   - Go to Storage in Supabase dashboard
   - Create a new bucket named `videos`
   - Make it **public**

2. **Create Database Table:**
   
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

#### Start Backend Server

```bash
npm run dev
# or
bun dev
```

Backend will run on `http://localhost:4000`

### 3. Frontend Setup

Open a new terminal:

```bash
cd frontend
```

#### Install Dependencies

```bash
npm install
# or
bun install
```

#### Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` and add your configuration:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api
```

#### Start Frontend Server

```bash
npm run dev
# or
bun dev
```

Frontend will run on `http://localhost:3000`

## Usage

1. **Record Video:**
   - Open `http://localhost:3000`
   - Click "Start Recording"
   - Select screen/window to record
   - Click "Stop Recording" when done

2. **Trim Video:**
   - Use the dual-slider on the video player to set trim boundaries
   - The amber rectangular thumbs control start/end trim points
   - The red circular thumb controls playback position
   - Or manually enter trim times in the input fields
   - Click "Trim" to process

3. **Upload & Share:**
   - Click "Upload" to save to Supabase
   - Copy the share URL
   - Share with others!

4. **View Analytics:**
   - Open the share URL
   - View count increments automatically
   - Max watch completion percentage is tracked

## Project Structure

```
bsr/
├── backend/
│   ├── src/
│   │   ├── config/       # Environment configuration
│   │   ├── routes/       # API endpoints
│   │   ├── services/     # Supabase client
│   │   └── index.ts      # Express app
│   └── package.json
├── frontend/
│   ├── app/
│   │   ├── page.tsx      # Recording page
│   │   └── share/        # Video share page
│   ├── components/
│   │   └── VideoPlayer.tsx  # Custom video player
│   ├── lib/
│   │   ├── hooks/        # Recording & FFmpeg hooks
│   │   └── utils/        # API utilities
│   └── package.json
└── README.md
```

## API Endpoints

- `POST /api/videos` - Upload video
- `GET /api/videos/:id` - Get video metadata
- `POST /api/videos/:id/view` - Record view
- `POST /api/videos/:id/progress` - Update watch progress

## Architecture Decisions

### Frontend Architecture

**Client-Side Video Processing:**
- FFmpeg.wasm is used for video trimming directly in the browser
- Eliminates the need for server-side video processing infrastructure
- Reduces server costs and backend complexity
- Provides instant feedback to users without upload/download cycles

**Custom Video Player:**
- Built with MUI Slider for precise trim control
- Three-thumb slider system:
  - Two amber rectangular thumbs for trim boundaries
  - One red circular thumb for playback seeking
- Replaces native video controls for enhanced UX

**State Management:**
- React hooks for local state (useState, useRef, useEffect)
- No external state management library needed for current scope

### Backend Architecture

**Supabase Storage:**
- Direct file upload to cloud storage
- Basic CDN for fast video delivery in free tier
- Public bucket for shareable links

**PostgreSQL Functions:**
- Atomic operations for view counting and progress tracking
- Server-side logic prevents race conditions
- Reduces API roundtrips

**Express.js API:**
- Lightweight REST API
- Multer for handling multipart uploads
- Memory storage (buffer) before Supabase upload

### Trade-offs

**Pros:**
- Fast user feedback with client-side trimming
- Zero server-side video processing costs
- Scalable storage with Supabase
- Simple deployment (no ffmpeg server needed)
- FFmpeg.wasm loads only when user clicks Trim for the first time. Saves initial load time.

**Cons:**
- Client device limitations (CPU, memory)
- Large videos may crash browser tabs

## Production Improvements

### High Priority

**1. Upload Progress Indicator**
- Show real-time upload progress bar
- Better UX for large video files
- Use `XMLHttpRequest` or Fetch with progress events

**2. Exponential Backoff Retry for Failed Uploads**
- Network failures are common for large uploads
- Implement retry logic with exponential backoff
- Maximum 3-5 retry attempts before failing

**3. Web Worker for FFmpeg Processing**
- Move FFmpeg processing to Web Worker
- Prevents blocking main thread during video trimming
- Keep UI responsive during intensive operations

**4. Service Worker Caching for FFmpeg WASM**
- Cache FFmpeg core (~30MB) in Service Worker
- Dramatically improves load time on repeat visits
- Persist across sessions on same device

**5. SWR Caching for Video Metadata**
- Use `useSWR` hook for client-side caching
- Implement stale-while-revalidate pattern
- Reduce unnecessary API calls

**6. HTTP Caching Headers**
- Add proper Cache-Control headers on video responses
- CDN caching for frequently accessed videos

**7. Redis Caching for Video Metadata**
- Cache frequently accessed video metadata in Redis
- Reduce database load by 80-90%
- Auto-expire cache entries after 1 hour
- Popular videos stay in cache automatically

### Medium Priority

**8. Video Compression Before Upload**
- Use ffmpeg to compress videos before upload
- Reduce upload time and storage costs
- Balance between quality and file size

**9. Chunked Upload for Large Videos**
- Split large videos into chunks (5-10MB each)
- Upload chunks in parallel
- Resume failed uploads from last successful chunk
- Better reliability for slow/unstable connections

**10. Rate Limiting**
- Implement rate limiting on upload endpoint
- Prevent abuse and spam
- Use Redis for distributed rate limiting

**11. Authentication & User Accounts**
- Add user authentication (Supabase Auth)
- Track videos per user
- Private/public video options

**12. Analytics Dashboard**
- Aggregate view statistics
- Most watched videos
- Geographic distribution
- Engagement metrics (avg watch time)

### Low Priority

**13. Video Transcoding**
- Convert all uploads to consistent format (H.264/MP4)
- Multiple quality levels (360p, 720p, 1080p)
- Adaptive bitrate streaming (HLS/DASH)

**14. CDN Integration**
- Cloudflare/CloudFront in front of Supabase
- Edge caching for global low-latency access

**15. Monitoring & Observability**
- Sentry for error tracking
- Posthog/Mixpanel for analytics
- Server monitoring (CPU, memory, bandwidth)

## Production Build

### Backend

```bash
cd backend
npm run build
npm start
```

### Frontend

```bash
cd frontend
npm run build
npm start
```


