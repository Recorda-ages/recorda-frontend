export type NotificationType =
  | "COMMENT"
  | "CONTENT_REMOVED"
  | "FOLLOW_ACCEPTED"
  | "FOLLOW_REQUEST"
  | "LIKE"
  | "MENTION"
  | "NEW_FOLLOWER"
  | "TREND_COMMENT"
  | "TREND_LIKE"
  | "TREND_RESPONSE";

export type NotificationSender = {
  profile_picture_url: string | null;
  user_id: string;
  username: string;
};

export type NotificationItem = {
  comment_id: string | null;
  created_at: string;
  follow_id: string | null;
  is_read: boolean;
  notification_id: string;
  recorda_id: string | null;
  recorda_media_type?: "PHOTO" | "VIDEO" | null;
  recorda_media_url?: string | null;
  recorda_song_cover_url?: string | null;
  recorda_song_title?: string | null;
  removal_reason?: string | null;
  sender: NotificationSender | null;
  /** Trend notifications: the post they are about, and the trend's name and card image. */
  trend_image_url?: string | null;
  trend_response_id?: string | null;
  trend_title?: string | null;
  type: NotificationType;
};

export type NotificationPage = {
  items: NotificationItem[];
  unread_count: number;
};

export type FollowRequestDecision = "accept" | "decline";
