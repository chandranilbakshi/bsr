'use client';

import { useState, useEffect, useRef, use } from 'react';
import { getVideoMetadata, recordView } from '@/lib/utils/api';
import { Eye, ChartNoAxesColumn } from 'lucide-react';

export default function SharePage({
  params,
}: {
  params: Promise<{ videoId: string }>;
}) {
  const { videoId } = use(params);
  
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [views, setViews] = useState<number>(0);
  const [maxCompletion, setMaxCompletion] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const lastProgressRef = useRef<number>(0);
  const lastSavedProgressRef = useRef<number>(0);

  // Fetch video metadata on mount
  useEffect(() => {
    async function loadVideo() {
      try {
        setLoading(true);
        setError(null);

        const metadata = await getVideoMetadata(videoId);
        setVideoUrl(metadata.videoUrl);
        setViews(metadata.views);
        setMaxCompletion(metadata.maxCompletion);

        // Record view
        await recordView(videoId);
        setViews((prev) => prev + 1);
      } catch (err) {
        console.error('Failed to load video:', err);
        setError(err instanceof Error ? err.message : 'Failed to load video');
      } finally {
        setLoading(false);
      }
    }

    loadVideo();
  }, [videoId]);

  // Handle visibility change (tab switch, minimize) and page unload
  useEffect(() => {
    const sendCurrentProgress = () => {
      const completionPercent = lastProgressRef.current;
      if (completionPercent > 0) {
        const roundedPercent = Math.round(completionPercent);
        
        // Don't send if already saved
        if (roundedPercent === lastSavedProgressRef.current) {
          return;
        }

        lastSavedProgressRef.current = roundedPercent;
        
        const data = JSON.stringify({ completionPercent: roundedPercent });
        const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
        navigator.sendBeacon(
          `${apiBaseUrl}/videos/${videoId}/progress`,
          new Blob([data], { type: 'application/json' })
        );

        // Update max completion display if higher
        if (roundedPercent > maxCompletion) {
          setMaxCompletion(roundedPercent);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        sendCurrentProgress();
      }
    };

    const handleBeforeUnload = () => {
      sendCurrentProgress();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
    };
  }, [videoId, maxCompletion]);

  // Save progress to localStorage
  const saveToLocalStorage = (percent: number) => {
    try {
      localStorage.setItem(`video_progress_${videoId}`, percent.toString());
    } catch (err) {
      console.error('Failed to save to localStorage:', err);
    }
  };

  // Track video progress
  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video || !video.duration || video.duration === 0) return;

    const completionPercent = (video.currentTime / video.duration) * 100;
    lastProgressRef.current = completionPercent;
    saveToLocalStorage(completionPercent);
  };

  const handleVideoEnded = () => {
    lastProgressRef.current = 100;
    saveToLocalStorage(100);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-zinc-400">Loading video...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-zinc-900 rounded-lg shadow-sm border border-zinc-800 p-8 text-center">
          <div className="w-16 h-16 bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-red-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-zinc-50 mb-2">
            Error Loading Video
          </h2>
          <p className="text-zinc-400">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 py-12 px-4">
      <div className='flex-col container mx-auto'>
        <h1 className="text-4xl font-bold text-zinc-50 mb-8">Video #{videoId}</h1>
        <div className="lg:flex lg:items-start">
          {/* Video Player */}
          <div className="bg-zinc-900 rounded-xl border border-zinc-800 overflow-hidden mb-6 lg:mb-0 lg:flex-1">
            <video
              ref={videoRef}
              src={videoUrl || undefined}
              controls
              className="w-full bg-black"
              style={{ maxHeight: '70vh' }}
              onTimeUpdate={handleTimeUpdate}
              onEnded={handleVideoEnded}
            />
          </div>

          {/* Analytics */}
          <div className="grid grid-cols-2 lg:grid-cols-1 lg:grid-rows-2 w-fit lg:w-51">
            <div className="p-4">
              <div className="flex gap-4">
                <div className="w-13 h-13 lg:w-14 lg:h-14 bg-blue-900/20 rounded-xl flex items-center justify-center">
                  <Eye className="text-blue-400" />
                </div>
                <div>
                  <p className="text-sm text-zinc-400">Total Views</p>
                  <p className="text-3xl lg:text-4xl font-bold text-zinc-50">
                    {views}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4">
              <div className="flex gap-4">
                <div className="w-13 h-13 lg:w-14 lg:h-14 bg-green-900/20 rounded-xl flex items-center justify-center">
                  <ChartNoAxesColumn className="text-green-400" />
                </div>
                <div>
                  <p className="text-sm text-zinc-400">Max Watched</p>
                  <p className="text-3xl lg:text-4xl font-bold text-zinc-50">
                    {maxCompletion}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
