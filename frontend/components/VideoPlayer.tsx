'use client';

import { useRef, useState, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Play, Pause } from 'lucide-react';

interface VideoPlayerProps {
  src: string;
  trimStart: number;
  trimEnd: number;
  onTrimChange: (start: number, end: number) => void;
  videoDuration: number;
}

export interface VideoPlayerHandle {
  getCurrentTime: () => number;
  seek: (time: number) => void;
}

const VideoPlayer = forwardRef<VideoPlayerHandle, VideoPlayerProps>(
  ({ src, trimStart, trimEnd, onTrimChange, videoDuration }, ref) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const timelineRef = useRef<HTMLDivElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(trimStart);
    const [isDragging, setIsDragging] = useState<'playhead' | 'start' | 'end' | null>(null);

    // Expose methods to parent component
    useImperativeHandle(ref, () => ({
      getCurrentTime: () => videoRef.current?.currentTime || 0,
      seek: (time: number) => {
        if (videoRef.current) {
          const constrainedTime = Math.max(trimStart, Math.min(time, trimEnd));
          videoRef.current.currentTime = constrainedTime;
          setCurrentTime(constrainedTime);
        }
      },
    }));

    // Update current time and enforce boundaries
    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      const handleTimeUpdate = () => {
        const time = video.currentTime;
        
        // Keep playhead within trim boundaries
        if (time < trimStart) {
          video.currentTime = trimStart;
          setCurrentTime(trimStart);
        } else if (time >= trimEnd) {
          video.pause();
          setIsPlaying(false);
          video.currentTime = trimEnd;
          setCurrentTime(trimEnd);
        } else {
          setCurrentTime(time);
        }
      };

      video.addEventListener('timeupdate', handleTimeUpdate);
      return () => video.removeEventListener('timeupdate', handleTimeUpdate);
    }, [trimStart, trimEnd]);

    // Reset playhead if trim boundaries change and it's outside
    useEffect(() => {
      if (currentTime < trimStart || currentTime > trimEnd) {
        setCurrentTime(trimStart);
        if (videoRef.current) {
          videoRef.current.currentTime = trimStart;
        }
      }
    }, [trimStart, trimEnd]);

    const togglePlayPause = () => {
      if (!videoRef.current) return;

      if (isPlaying) {
        videoRef.current.pause();
        setIsPlaying(false);
      } else {
        if (videoRef.current.currentTime >= trimEnd) {
          videoRef.current.currentTime = trimStart;
        }
        videoRef.current.play();
        setIsPlaying(true);
      }
    };

    const formatTime = (seconds: number) => {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60);
      const ms = Math.floor((seconds % 1) * 10);
      return `${mins}:${secs.toString().padStart(2, '0')}.${ms}`;
    };

    const getPosition = (time: number) => {
      return (time / videoDuration) * 100;
    };

    const getTimeFromPosition = (clientX: number) => {
      if (!timelineRef.current) return 0;
      const rect = timelineRef.current.getBoundingClientRect();
      const percentage = (clientX - rect.left) / rect.width;
      return Math.max(0, Math.min(videoDuration, percentage * videoDuration));
    };

    const handleMouseDown = (type: 'playhead' | 'start' | 'end') => (e: React.MouseEvent) => {
      e.preventDefault();
      setIsDragging(type);
      if (type === 'playhead' && isPlaying) {
        videoRef.current?.pause();
      }
    };

    useEffect(() => {
      if (!isDragging) return;

      const handleMouseMove = (e: MouseEvent) => {
        const time = getTimeFromPosition(e.clientX);

        if (isDragging === 'start') {
          const newStart = Math.min(time, trimEnd - 0.1);
          onTrimChange(newStart, trimEnd);
          // Move playhead if it's now outside the trimmed region
          if (currentTime < newStart) {
            setCurrentTime(newStart);
            if (videoRef.current) videoRef.current.currentTime = newStart;
          }
        } else if (isDragging === 'end') {
          const newEnd = Math.max(time, trimStart + 0.1);
          onTrimChange(trimStart, newEnd);
          // Move playhead if it's now outside the trimmed region
          if (currentTime > newEnd) {
            setCurrentTime(newEnd);
            if (videoRef.current) videoRef.current.currentTime = newEnd;
          }
        } else if (isDragging === 'playhead') {
          // Constrain playhead between trim boundaries
          const constrainedTime = Math.max(trimStart, Math.min(time, trimEnd));
          setCurrentTime(constrainedTime);
          if (videoRef.current) {
            videoRef.current.currentTime = constrainedTime;
          }
        }
      };

      const handleMouseUp = () => {
        if (isDragging === 'playhead' && isPlaying) {
          videoRef.current?.play();
        }
        setIsDragging(null);
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);

      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }, [isDragging, trimStart, trimEnd, currentTime, videoDuration, isPlaying, onTrimChange]);

    return (
      <div className="relative w-full">
        {/* Video Element */}
        <video
          ref={videoRef}
          src={src}
          className="w-full rounded-xl bg-black"
          onClick={togglePlayPause}
        />

        {/* Custom Controls Overlay */}
        <div className="absolute bottom-0 left-0 right-0 bg-linear-to-t from-black/80 to-transparent p-4 rounded-b-xl">
          {/* Play/Pause Button */}
          <button
            onClick={togglePlayPause}
            className="absolute -top-7 left-4 w-10 h-10 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center transition-colors backdrop-blur-sm z-30"
          >
            {isPlaying ? (
              <Pause size={20} className="text-white" fill="white" />
            ) : (
              <Play size={20} className="text-white ml-0.5" fill="white" />
            )}
          </button>

          {/* Time Display */}
          <div className="absolute -top-4 right-4 text-white text-sm font-mono bg-black/20 px-2 py-1 rounded backdrop-blur-sm z-30">
            {formatTime(currentTime)} / {formatTime(videoDuration)}
          </div>

          {/* Timeline */}
          <div className="pb-2">
            <div
              ref={timelineRef}
              className="relative h-8 bg-white/20 rounded cursor-pointer"
            >
              {/* Background (untrimmed areas) */}
              <div className="absolute inset-0 flex rounded overflow-hidden">
                <div 
                  className="bg-white/10 h-full"
                  style={{ width: `${getPosition(trimStart)}%` }}
                />
                <div 
                  className="bg-blue-600 h-full"
                  style={{ width: `${getPosition(trimEnd) - getPosition(trimStart)}%` }}
                />
                <div 
                  className="bg-white/10 h-full"
                  style={{ width: `${100 - getPosition(trimEnd)}%` }}
                />
              </div>

              {/* Trim Start Handle */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-amber-400 cursor-ew-resize z-10"
                style={{ left: `${getPosition(trimStart)}%` }}
                onMouseDown={handleMouseDown('start')}
              >
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-6 bg-amber-400 rounded border-2 border-white shadow-lg" />
                <div className="absolute top-9 left-1/2 -translate-x-1/2 bg-white/10 text-amber-400 text-xs px-1 rounded whitespace-nowrap font-mono">
                  {formatTime(trimStart)}
                </div>
              </div>

              {/* Trim End Handle */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-amber-400 cursor-ew-resize z-10"
                style={{ left: `${getPosition(trimEnd)}%` }}
                onMouseDown={handleMouseDown('end')}
              >
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-6 bg-amber-400 rounded border-2 border-white shadow-lg" />
                <div className="absolute top-9 left-1/2 -translate-x-1/2 bg-white/10 text-amber-400 text-xs px-1 rounded whitespace-nowrap font-mono">
                  {formatTime(trimEnd)}
                </div>
              </div>

              {/* Playhead - CONSTRAINED between trim handles */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-red-500 cursor-ew-resize z-20"
                style={{ left: `${getPosition(currentTime)}%` }}
                onMouseDown={handleMouseDown('playhead')}
              >
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 bg-white rounded-full border-2 border-red-500 shadow-lg" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

VideoPlayer.displayName = 'VideoPlayer';

export default VideoPlayer;