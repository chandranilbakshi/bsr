'use client';

import { useRef, useState, useCallback } from 'react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

export interface UseFFmpegReturn {
  isLoaded: boolean;
  isProcessing: boolean;
  progress: number;
  error: string | null;
  loadFFmpeg: () => Promise<void>;
  trimVideo: (blob: Blob, startTime: number, endTime: number) => Promise<Blob>;
}

export function useFFmpeg(): UseFFmpegReturn {
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const loadFFmpeg = useCallback(async () => {
    if (ffmpegRef.current) return;

    try {
      const ffmpeg = new FFmpeg();

      ffmpeg.on('log', ({ message }) => {
        console.log('[FFmpeg]', message);
      });

      ffmpeg.on('progress', ({ progress: prog }) => {
        setProgress(Math.round(prog * 100));
      });

      const baseURL = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd';
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });

      ffmpegRef.current = ffmpeg;
      setIsLoaded(true);
      setError(null);
    } catch (err) {
      console.error('Failed to load FFmpeg:', err);
      setError(err instanceof Error ? err.message : 'Failed to load FFmpeg');
      throw err;
    }
  }, []);

  const trimVideo = useCallback(async (blob: Blob, startTime: number, endTime: number): Promise<Blob> => {
    if (!ffmpegRef.current) {
      throw new Error('FFmpeg not loaded');
    }

    setIsProcessing(true);
    setProgress(0);
    setError(null);

    try {
      const ffmpeg = ffmpegRef.current;
      const duration = endTime - startTime;

      // Write input file
      await ffmpeg.writeFile('input.webm', await fetchFile(blob));

      // Trim video
      await ffmpeg.exec([
        '-i', 'input.webm',
        '-ss', startTime.toString(),      // After -i for WebM
        '-t', duration.toString(),
        '-c:v', 'copy',
        '-c:a', 'copy',
        '-avoid_negative_ts', 'make_zero',
        'output.webm'
      ]);

      // Read output file
      const data = await ffmpeg.readFile('output.webm');
      const outputBlob = new Blob([new Uint8Array(data as Uint8Array)], { type: 'video/webm' });

      // Cleanup
      await ffmpeg.deleteFile('input.webm');
      await ffmpeg.deleteFile('output.webm');

      setIsProcessing(false);
      setProgress(100);

      return outputBlob;
    } catch (err) {
      console.error('FFmpeg processing failed:', err);
      setError(err instanceof Error ? err.message : 'Video processing failed');
      setIsProcessing(false);
      throw err;
    }
  }, []);

  return {
    isLoaded,
    isProcessing,
    progress,
    error,
    loadFFmpeg,
    trimVideo,
  };
}
