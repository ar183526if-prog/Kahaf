export const TOPICS = [
  'General',
  'Craft',
  'Design',
  'Engineering',
  'Reading',
  'Ideas',
] as const;

export type Topic = (typeof TOPICS)[number];

export const BLUEPRINT_LIMITS = {
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 80,
  BIO_MAX: 180,
  POST_CONTENT_MIN: 1,
  POST_CONTENT_MAX: 2000,
  STORY_CAPTION_MAX: 200,
  COMMENT_CONTENT_MIN: 1,
  COMMENT_CONTENT_MAX: 800,
  REEL_CAPTION_MAX: 300,
  REEL_URL_MAX: 300,
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
} as const;

export type FeedMediaType = 'image' | 'video';

export interface MemberProfile {
  uid: string;
  displayName: string;
  bio: string;
  joinedAt: Date | null;
  updatedAt: Date | null;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  topic: Topic;
  content: string;
  mediaUrl?: string;
  mediaType?: FeedMediaType;
  visibility: 'community';
  likesCount: number;
  commentsCount: number;
  lastCommentId?: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface CommunityStory {
  id: string;
  authorId: string;
  authorName: string;
  mediaUrl: string;
  mediaType: FeedMediaType;
  caption: string;
  visibility: 'community';
  createdAt: Date | null;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: Date | null;
}

export type FeedView = 'all' | 'mine' | 'liked';
export type SortMode = 'latest' | 'popular';
export type PageSection = 'feed' | 'gk' | 'reels';
export type ReelSourceFilter = 'all' | 'instagram' | 'community';

export interface SharedReel {
  id: string;
  authorId: string;
  authorName: string;
  reelUrl: string;
  shortcode: string;
  caption: string;
  visibility: 'community';
  createdAt: Date | null;
}

export const REEL_REACTIONS = [
  'love',
  'care',
  'like',
  'haha',
  'angry',
  'sad',
] as const;

export type ReelReactionType = (typeof REEL_REACTIONS)[number];

export interface ReelReaction {
  id: string;
  reelId: string;
  userId: string;
  type: ReelReactionType;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ReelComment {
  id: string;
  reelId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: Date | null;
}

export interface InstagramReelItem {
  id: string;
  caption: string;
  mediaUrl: string;
  thumbnailUrl?: string;
  permalink: string;
  timestamp: string;
  username: string;
}

export interface InstagramConnectionStatus {
  configured: boolean;
  connected: boolean;
  username?: string;
  accountType?: string;
  redirectUri?: string;
}

export const GK_TYPES = ['Current', 'Static'] as const;
export type GKType = (typeof GK_TYPES)[number];

export const GK_REGIONS = ['Bangladesh', 'International'] as const;
export type GKRegion = (typeof GK_REGIONS)[number];

export const GK_SUBJECTS = [
  'Economy & Infrastructure',
  'History & Heritage',
  'Geography',
  'Science & Space',
  'Global Affairs',
  'Culture & Society',
] as const;

export type GKSubject = (typeof GK_SUBJECTS)[number];

export interface GKEntry {
  id: string;
  number: string;
  gkType: GKType;
  region: GKRegion;
  subject: GKSubject;
  title: string;
  summary: string;
  detail: string;
  keyFact: string;
  readTime: string;
}

export type GKMode = 'hub' | 'learn' | 'practice' | 'play';

export interface GKQuestion {
  id: string;
  gkType: GKType;
  region: GKRegion;
  subject: GKSubject;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}
