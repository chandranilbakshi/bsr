'use client';

import { useState, useEffect, useRef, use } from 'react';
import { getVideoMetadata, recordView, updateProgress } from '@/lib/utils/api';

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
  const progressTimerRef = useRef<NodeJS.Timeout | null>(null);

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

  // Track video progress
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoUrl) return;

    const throttleDelay = 2000; // Send updates every 2 seconds max

    const handleTimeUpdate = () => {
      if (!video.duration || video.duration === 0) return;

      const completionPercent = (video.currentTime / video.duration) * 100;

      // Only update if progress increased by at least 5% or timer expired
      if (completionPercent > lastProgressRef.current + 5) {
        sendProgressUpdate(completionPercent);
      } else if (!progressTimerRef.current) {
        // Set a timer to send update after throttle delay
        progressTimerRef.current = setTimeout(() => {
          if (video.currentTime > 0) {
            const currentPercent = (video.currentTime / video.duration) * 100;
            sendProgressUpdate(currentPercent);
          }
          progressTimerRef.current = null;
        }, throttleDelay);
      }
    };

    const handleEnded = () => {
      sendProgressUpdate(100);
    };

    const sendProgressUpdate = (percent: number) => {
      if (percent > lastProgressRef.current) {
        lastProgressRef.current = percent;
        updateProgress(videoId, Math.round(percent)).catch((err) => {
          console.error('Failed to update progress:', err);
        });

        // Update max completion display if higher
        if (percent > maxCompletion) {
          setMaxCompletion(Math.round(percent));
        }
      }
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('ended', handleEnded);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('ended', handleEnded);
      if (progressTimerRef.current) {
        clearTimeout(progressTimerRef.current);
      }
    };
  }, [videoUrl, videoId, maxCompletion]);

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
      <div className="max-w-5xl mx-auto">
        {/* Video Player */}
        <div className="bg-zinc-900 rounded-lg shadow-sm border border-zinc-800 overflow-hidden mb-6">
          <video
            ref={videoRef}
            src={videoUrl || undefined}
            controls
            className="w-full bg-black"
            style={{ maxHeight: '70vh' }}
          />
        </div>

        {/* Analytics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-zinc-900 rounded-lg shadow-sm border border-zinc-800 p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-900/20 rounded-lg flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-blue-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
              </div>
              <div>
                <p className="text-sm text-zinc-400">Total Views</p>
                <p className="text-3xl font-bold text-zinc-50">
                  {views}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-zinc-900 rounded-lg shadow-sm border border-zinc-800 p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-green-900/20 rounded-lg flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-green-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                  />
                </svg>
              </div>
              <div>
                <p className="text-sm text-zinc-400">Max Watched</p>
                <p className="text-3xl font-bold text-zinc-50">
                  {maxCompletion}%
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="mt-6 bg-blue-900/10 border border-blue-800 rounded-lg p-4">
          <p className="text-sm text-blue-200">
            <strong>Tip:</strong> Your watch progress is being tracked in real-time.
            The max watched percentage updates as you watch more of the video.
          </p>
        </div>
      </div>
    </div>
  );
}
