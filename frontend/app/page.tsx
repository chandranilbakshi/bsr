'use client';

import { useState, useEffect, useRef } from 'react';
import { useMediaRecorder } from '@/lib/hooks/useMediaRecorder';
import { useFFmpeg } from '@/lib/hooks/useFFmpeg';
import { uploadVideo } from '@/lib/utils/api';
import { CloudUpload, RotateCw, Scissors, Check, Copy } from 'lucide-react';
import VideoPlayer, { VideoPlayerHandle } from '@/components/VideoPlayer';

export default function RecordPage() {
  const {
    isRecording,
    recordedBlob,
    recordedUrl,
    error: recordError,
    startRecording,
    stopRecording,
    clearRecording,
    updateRecording,
  } = useMediaRecorder();

  const {
    isLoaded: isFFmpegLoaded,
    isProcessing: isFFmpegProcessing,
    progress: ffmpegProgress,
    error: ffmpegError,
    loadFFmpeg,
    trimVideo,
  } = useFFmpeg();

  const [trimStart, setTrimStart] = useState<string>('0');
  const [trimEnd, setTrimEnd] = useState<string>('');
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const videoRef = useRef<VideoPlayerHandle>(null);

  // Set video duration once metadata is loaded
  useEffect(() => {
    if (recordedUrl) {
      const video = document.createElement('video');
      video.src = recordedUrl;
      
      const handleLoadedMetadata = () => {
        const duration = video.duration;
        if (isFinite(duration) && duration > 0) {
          setVideoDuration(duration);
          setTrimEnd(duration.toFixed(2));
        }
      };

      video.addEventListener('loadedmetadata', handleLoadedMetadata);

      return () => {
        video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      };
    }
  }, [recordedUrl]);

  // Warn user if they try to leave while recording
  useEffect(() => {
    if (isRecording) {
      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        e.returnValue = '';
      };

      window.addEventListener('beforeunload', handleBeforeUnload);

      return () => {
        window.removeEventListener('beforeunload', handleBeforeUnload);
      };
    }
  }, [isRecording]);

  const handleUpload = async () => {
    if (!recordedBlob) return;

    setIsUploading(true);
    setUploadError(null);

    try {
      // Upload the current video blob (already trimmed if user clicked trim)
      const response = await uploadVideo(recordedBlob, 0, videoDuration);
      setShareUrl(response.shareUrl);
    } catch (err) {
      console.error('Upload failed:', err);
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleStartNew = () => {
    clearRecording();
    setShareUrl(null);
    setUploadError(null);
    setTrimStart('0');
    setTrimEnd('');
    setVideoDuration(0);
  };

  const handleTrimChangeFromSlider = (start: number, end: number) => {
    setTrimStart(start.toFixed(2));
    setTrimEnd(end.toFixed(2));
  };

  const isTrimValid = () => {
    const trimStartNum = parseFloat(trimStart);
    const trimEndNum = parseFloat(trimEnd);

    if (isNaN(trimStartNum) || isNaN(trimEndNum)) return false;
    if (trimStartNum < 0 || trimEndNum <= trimStartNum) return false;
    if (videoDuration > 0 && trimEndNum > videoDuration + 0.01) return false;

    // Check if actual trimming is needed (not just playing the full video)
    const isActuallyTrimming = trimStartNum > 0 || trimEndNum < videoDuration - 0.01;
    if (!isActuallyTrimming) return false;

    return true;
  };

  const handleTrim = async () => {
    if (!recordedBlob) return;

    const trimStartNum = parseFloat(trimStart);
    const trimEndNum = parseFloat(trimEnd);

    setUploadError(null);

    try {
      // Lazy load FFmpeg if not loaded
      if (!isFFmpegLoaded) {
        await loadFFmpeg();
      }

      // Trim video using FFmpeg
      const trimmedBlob = await trimVideo(recordedBlob, trimStartNum, trimEndNum);
      
      // Replace original with trimmed version
      updateRecording(trimmedBlob);
      
      // Reset trim values to new video bounds
      setTrimStart('0');
      
      // Update video duration for the trimmed video
      const newDuration = trimEndNum - trimStartNum;
      setVideoDuration(newDuration);
      setTrimEnd(newDuration.toFixed(2));
    } catch (err) {
      console.error('Trim failed:', err);
      setUploadError(err instanceof Error ? err.message : 'Trim failed');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 py-12 px-4">
      {/* Error Display */}
      {recordError && (
        <div className="mb-6 p-4 bg-red-900/20 border border-red-800 rounded-lg">
          <p className="text-red-200">{recordError}</p>
        </div>
      )}

      {/* Recording Controls */}
      {!recordedBlob && !shareUrl && (
        <div className="flex flex-col h-[80vh] items-center justify-center gap-6">
          <div className="text-center">
            <h2 className="text-6xl font-semibold text-zinc-50 mb-4">
              Video Recorder
            </h2>
            <p className="text-zinc-400 text-xl">
              Record, trim and share your recordings instantly
            </p>
          </div>

          <button
            onClick={isRecording ? stopRecording : startRecording}
            className={`px-8 py-4 font-semibold rounded-full transition-colors text-lg flex items-center gap-3 ${isRecording
              ? 'bg-black border-2 border-red-500 text-red-500 hover:bg-red-950'
              : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
          >
            {isRecording && (
              <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
            )}
            {isRecording ? 'Stop Recording' : 'Start Recording'}
          </button>
        </div>
      )}

      <div className="container flex flex-col justify-center mx-auto">
      {/* Video Preview & Trim Controls */}
      {recordedBlob && !shareUrl && (
          <><h1 className="text-4xl font-bold text-zinc-50 mb-8">
            Recorded Video
          </h1><div className="lg:flex lg:space-x-6 lg:space-y-0 lg:items-start space-x-0 space-y-6">
              {/* Video Preview */}
              <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-6 pb-2">
                <h2 className="text-xl font-semibold text-zinc-50 mb-4">
                  Preview
                </h2>
                <VideoPlayer
                  ref={videoRef}
                  src={recordedUrl || ''}
                  trimStart={parseFloat(trimStart) || 0}
                  trimEnd={parseFloat(trimEnd) || videoDuration}
                  onTrimChange={handleTrimChangeFromSlider}
                  videoDuration={videoDuration} />
                <p className="mt-3 text-zinc-400">
                  Duration: {videoDuration.toFixed(2)} seconds
                </p>
              </div>

              {/* Trim Controls */}
              <div className='flex-col min-w-sm space-y-6'>
                <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-6">
                  <h2 className="text-xl font-semibold text-zinc-50 mb-4">
                    Trim Video
                  </h2>
                  <div className="grid grid-cols-2 mb-5 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-zinc-300 mb-2">
                        Start (seconds)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max={videoDuration}
                        value={trimStart}
                        onChange={(e) => setTrimStart(e.target.value)}
                        className="w-full px-4 py-2 border border-zinc-700 rounded-lg bg-zinc-800 text-zinc-50 focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-zinc-300 mb-2">
                        End (seconds)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max={videoDuration}
                        value={trimEnd}
                        onChange={(e) => setTrimEnd(e.target.value)}
                        className="w-full px-4 py-2 border border-zinc-700 rounded-lg bg-zinc-800 text-zinc-50 focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
                    </div>
                  </div>
                  <button
                    onClick={handleTrim}
                    disabled={!isTrimValid() || isFFmpegProcessing}
                    className="w-full px-6 py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-zinc-700 disabled:cursor-not-allowed text-white font-medium rounded-full transition-colors flex items-center justify-center gap-2"
                  >
                    {isFFmpegProcessing ? (
                      `Processing... ${ffmpegProgress}%`
                    ) : !isFFmpegLoaded && isTrimValid() ? (
                      'Load Processor & Trim'
                    ) : (
                      <>
                        <Scissors size={22} /> Trim
                      </>
                    )}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleStartNew}
                    disabled={isUploading || isFFmpegProcessing}
                    className="px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-50 font-medium rounded-full transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <RotateCw size={20} /> Start New
                  </button>
                  <button
                    onClick={handleUpload}
                    disabled={isUploading || isFFmpegProcessing}
                    className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-700 disabled:cursor-not-allowed text-white font-medium rounded-full transition-colors flex items-center justify-center gap-2"
                  >
                    {isUploading ? (
                      'Uploading...'
                    ) : (
                      <>
                        <CloudUpload size={22} />
                        Upload
                      </>
                    )}
                  </button>

                </div>
                {(uploadError || ffmpegError) && (
                  <div className="mb-4 p-3 bg-red-900/20 border border-red-800 rounded-lg">
                    <p className="text-sm text-red-200">{uploadError || ffmpegError}</p>
                  </div>
                )}
              </div>
            </div></>
        // </div>
      )}

      {/* Success State */}
      {shareUrl && (
        <div className="h-[80vh] flex flex-col items-center justify-center">
            <div className="w-20 h-20 bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check className="text-green-500" size={36} />
            </div>
            <h2 className="text-4xl font-bold text-zinc-50 mb-2">
              Upload Successful!
            </h2>
            <p className="text-zinc-400 text-center mb-4">
              Your video is ready to share
            </p>

          <div className="bg-zinc-800 min-w-sm rounded-xl p-4 mb-6">
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Share URL
            </label>
            <div className="relative">
              <input
                type="text"
                value={shareUrl}
                readOnly
                className="w-full p-3 pr-10 bg-zinc-900 border border-zinc-700 rounded-xl text-zinc-50 font-mono text-sm"
              />
              <button
                onClick={() => navigator.clipboard.writeText(shareUrl)}
                className="absolute right-1 top-1/2 -translate-y-1/2 p-2 text-white cursor-pointer"
              >
                <Copy size={16} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 min-w-sm gap-3">
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-full transition-colors text-center"
            >
              View Video
            </a>
            <button
              onClick={handleStartNew}
              className="px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-50 font-medium rounded-full transition-colors"
            >
              Record Another
            </button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
