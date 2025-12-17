'use client';

import { useState, useEffect, useRef, use } from 'react';
import { getVideoMetadata, recordView, updateProgress } from '@/lib/utils/api';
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
      <div className="container mx-auto lg:flex lg:items-start">
        {/* Video Player */}
        <div className="bg-zinc-900 rounded-lg shadow-sm border border-zinc-800 overflow-hidden mb-6 lg:mb-0 lg:flex-1">
          <video
            ref={videoRef}
            src={videoUrl || undefined}
            controls
            className="w-full bg-black"
            style={{ maxHeight: '70vh' }}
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
  );
}
