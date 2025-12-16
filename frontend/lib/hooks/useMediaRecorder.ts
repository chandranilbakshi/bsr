'use client';

import { useState, useRef, useCallback } from 'react';
import fixWebmDuration from 'fix-webm-duration';

export interface UseMediaRecorderReturn {
  isRecording: boolean;
  recordedBlob: Blob | null;
  recordedUrl: string | null;
  error: string | null;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  clearRecording: () => void;
  updateRecording: (blob: Blob) => void;
}

export function useMediaRecorder(): UseMediaRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingStartTimeRef = useRef<number>(0);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      chunksRef.current = [];

      // Request screen capture
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          mediaSource: 'screen',
        } as MediaTrackConstraints,
        audio: true, // System audio if available
      });

      // Request microphone
      let micStream: MediaStream | null = null;
      try {
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
      } catch (micError) {
        console.warn('Microphone access denied:', micError);
        // Continue without mic if denied
      }

      // Combine streams
      const tracks: MediaStreamTrack[] = [...displayStream.getTracks()];
      if (micStream) {
        tracks.push(...micStream.getAudioTracks());
      }

      const combinedStream = new MediaStream(tracks);
      streamRef.current = combinedStream;

      // Create MediaRecorder
      const mediaRecorder = new MediaRecorder(combinedStream, {
        mimeType: 'video/webm;codecs=vp9,opus',
      });

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const duration = Date.now() - recordingStartTimeRef.current;
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        
        // Fix WebM duration metadata
        let fixedBlob = blob;
        try {
          fixedBlob = await fixWebmDuration(blob, duration, { logger: false });
        } catch (err) {
          console.warn('Failed to fix WebM duration, using original blob:', err);
        }
        
        const url = URL.createObjectURL(fixedBlob);

        setRecordedBlob(fixedBlob);
        setRecordedUrl(url);
        setIsRecording(false);

        // Clean up stream
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
      };

      mediaRecorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        setError('Recording failed. Please try again.');
        setIsRecording(false);
      };

      // Handle user stopping screen share manually
      displayStream.getVideoTracks()[0].onended = () => {
        if (mediaRecorder.state === 'recording') {
          mediaRecorder.stop();
        }
      };

      mediaRecorderRef.current = mediaRecorder;
      recordingStartTimeRef.current = Date.now();
      mediaRecorder.start(100); // Collect data every 100ms
      setIsRecording(true);
    } catch (err) {
      console.error('Failed to start recording:', err);
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setError('Permission denied. Please allow screen recording.');
        } else if (err.name === 'NotFoundError') {
          setError('No screen source available.');
        } else {
          setError(`Failed to start recording: ${err.message}`);
        }
      } else {
        setError('Failed to start recording. Please try again.');
      }
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
    }
  }, [isRecording]);

  const clearRecording = useCallback(() => {
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
    }
    setRecordedBlob(null);
    setRecordedUrl(null);
    setError(null);
  }, [recordedUrl]);

  const updateRecording = useCallback((blob: Blob) => {
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
    }
    const newUrl = URL.createObjectURL(blob);
    setRecordedBlob(blob);
    setRecordedUrl(newUrl);
  }, [recordedUrl]);

  return {
    isRecording,
    recordedBlob,
    recordedUrl,
    error,
    startRecording,
    stopRecording,
    clearRecording,
    updateRecording,
  };
}
