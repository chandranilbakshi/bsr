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

## Development

Both servers support hot reload:
- Backend: Changes trigger automatic restart
- Frontend: Changes reflect instantly in browser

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

## License

MIT
