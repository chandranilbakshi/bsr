// API utility functions

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export async function uploadVideo(
  videoBlob: Blob,
  trimStart: number,
  trimEnd: number
): Promise<{ videoId: string; shareUrl: string }> {
  const formData = new FormData();
  formData.append('video', videoBlob, 'recording.webm');
  formData.append('trimStart', trimStart.toString());
  formData.append('trimEnd', trimEnd.toString());

  const response = await fetch(`${API_BASE_URL}/videos`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`Upload failed: ${response.statusText}`);
  }

  return response.json();
}

export async function getVideoMetadata(videoId: string): Promise<{
  videoUrl: string;
  views: number;
  maxCompletion: number;
}> {
  const response = await fetch(`${API_BASE_URL}/videos/${videoId}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch video: ${response.statusText}`);
  }

  return response.json();
}

export async function recordView(videoId: string): Promise<void> {
  await fetch(`${API_BASE_URL}/videos/${videoId}/view`, {
    method: 'POST',
  });
}

export async function updateProgress(
  videoId: string,
  completionPercent: number
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/videos/${videoId}/progress`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ completionPercent }),
  });

  if (!response.ok) {
    throw new Error(`Failed to update progress: ${response.statusText}`);
  }
}
