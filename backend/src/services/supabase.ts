import { createClient } from '@supabase/supabase-js';
import { config } from '../config/env';

export const supabase = createClient(
  config.supabase.url,
  config.supabase.serviceRoleKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

export interface VideoRecord {
  id: string;
  video_url: string;
  views: number;
  max_completion: number;
  created_at: string;
}
