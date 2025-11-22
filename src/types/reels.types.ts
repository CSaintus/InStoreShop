// src/types/reels.types.ts - COMPLETE VERSION

export interface StoreReel {
  id: string;
  store_id: string;
  title: string;
  description?: string;
  media_type: 'image' | 'video';
  media_url: string;
  thumbnail_url?: string;
  duration_seconds?: number;
  reel_type: 'product' | 'sale' | 'special' | 'announcement';
  product_ids: string[];
  
  // Engagement metrics
  views_count: number;
  likes_count: number;
  shares_count: number;
  comments_count: number;
  reviews_count: number;
  average_rating: number;
  
  // Status
  is_active: boolean;
  published_at: string;
  expires_at?: string;
  created_at: string;
  updated_at: string;
  
  // From join with stores
  store_name?: string;
  store_address?: string;
  store_city?: string;
  store_latitude?: number;
  store_longitude?: number;
}

export interface UserReelInteraction {
  id: string;
  user_id: string;
  reel_id: string;
  liked: boolean;
  saved: boolean;
  viewed: boolean;
  shared: boolean;
  viewed_at?: string;
  liked_at?: string;
  saved_at?: string;
  shared_at?: string;
  created_at: string;
  updated_at: string;
}

export interface ReelWithInteraction extends StoreReel {
  user_liked?: boolean;
  user_saved?: boolean;
  user_viewed?: boolean;
}

export interface ReelComment {
  id: string;
  reel_id: string;
  user_id: string;
  comment_text: string;
  parent_comment_id?: string;
  likes_count: number;
  is_edited: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  
  // Populated from join
  user_name?: string;
  user_avatar?: string;
}

export interface ReelReview {
  id: string;
  reel_id: string;
  user_id: string;
  rating: number;
  review_text?: string;
  helpful_count: number;
  is_verified_purchase: boolean;
  created_at: string;
  updated_at: string;
  
  // Populated from join
  user_name?: string;
  user_avatar?: string;
}

export interface CommentLike {
  id: string;
  comment_id: string;
  user_id: string;
  created_at: string;
}

export interface ReviewHelpfulVote {
  id: string;
  review_id: string;
  user_id: string;
  created_at: string;
}