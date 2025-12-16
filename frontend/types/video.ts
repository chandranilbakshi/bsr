// API Response Types

export interface UploadVideoResponse {
  videoId: string;
  shareUrl: string;
}

export interface VideoMetadata {
  videoUrl: string;
  views: number;
  maxCompletion: number;
}

export interface ProgressUpdateRequest {
  completionPercent: number;
}

// Recording State Types

export interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  recordedBlob: Blob | null;
  recordedUrl: string | null;
  error: string | null;
}
