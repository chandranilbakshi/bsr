import { Router, Request, Response } from 'express';
import multer from 'multer';
import { nanoid } from 'nanoid';
import { supabase, VideoRecord } from '../services/supabase';
import { config } from '../config/env';

const router = Router();

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB max
  },
});

// POST /api/videos - Upload video
router.post('/', upload.single('video'), async (req: Request, res: Response) => {
  try {
    const videoFile = req.file;

    if (!videoFile) {
      return res.status(400).json({ error: 'No video file provided' });
    }

    // Generate unique video ID
    const videoId = nanoid(10);
    
    // Determine file extension
    const extension = videoFile.mimetype === 'video/mp4' ? 'mp4' : 'webm';
    const fileName = `${videoId}.${extension}`;

    // Upload to Supabase Storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from(config.supabase.storageBucket)
      .upload(`videos/${fileName}`, videoFile.buffer, {
        contentType: videoFile.mimetype,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      return res.status(500).json({ error: 'Failed to upload video' });
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(config.supabase.storageBucket)
      .getPublicUrl(`videos/${fileName}`);

    const videoUrl = urlData.publicUrl;

    // Insert video metadata into database
    const { error: dbError } = await supabase
      .from('videos')
      .insert({
        id: videoId,
        video_url: videoUrl,
        views: 0,
        max_completion: 0,
      });

    if (dbError) {
      console.error('Database error:', dbError);
      // Try to clean up uploaded file
      await supabase.storage
        .from(config.supabase.storageBucket)
        .remove([`videos/${fileName}`]);
      return res.status(500).json({ error: 'Failed to save video metadata' });
    }

    // Return response
    const shareUrl = `${req.protocol}://${req.get('host')}/share/${videoId}`;
    
    res.status(201).json({
      videoId,
      shareUrl,
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/videos/:id - Get video metadata
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const { data, error } = await supabase
      .from('videos')
      .select('video_url, views, max_completion')
      .eq('id', id)
      .single();

    if (error || !data) {
      return res.status(404).json({ error: 'Video not found' });
    }

    res.json({
      videoUrl: data.video_url,
      views: data.views,
      maxCompletion: data.max_completion,
    });
  } catch (error) {
    console.error('Unexpected error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/videos/:id/view - Increment view count
router.post('/:id/view', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Increment views
    const { error } = await supabase.rpc('increment_views', { video_id: id });

    if (error) {
      console.error('View increment error:', error);
      return res.status(500).json({ error: 'Failed to record view' });
    }

    res.status(204).send();
  } catch (error) {
    console.error('Unexpected error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/videos/:id/progress - Update max completion
router.post('/:id/progress', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { completionPercent } = req.body;

    if (typeof completionPercent !== 'number' || completionPercent < 0 || completionPercent > 100) {
      return res.status(400).json({ error: 'Invalid completionPercent' });
    }

    // Update max_completion only if new value is higher
    const { error } = await supabase.rpc('update_max_completion', {
      video_id: id,
      new_completion: Math.round(completionPercent),
    });

    if (error) {
      console.error('Progress update error:', error);
      return res.status(500).json({ error: 'Failed to update progress' });
    }

    res.status(204).send();
  } catch (error) {
    console.error('Unexpected error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
