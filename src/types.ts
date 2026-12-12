export type PillarTab =
  | 'community'
  | 'explore'
  | 'create'
  | 'connections'
  | 'opportunities'
  | 'help'
  | 'marketplace'
  | 'learning'
  | 'events'
  | 'profile'
  | 'settings';

export type ThemeColorId = 'coral' | 'rose' | 'sage' | 'plum' | 'amber';
export type PostCardColorId = 'default' | 'blush' | 'sage' | 'sand' | 'lavender';
export type VerificationMethod = 'invite_code' | 'org_email' | 'document_review' | 'pending';
export type VerificationStatus = 'verified' | 'pending';

export interface CurrentUser {
  id: number;
  uid: string;
  email: string;
  username: string;
  fullName: string;
  avatarUrl: string;
  bio: string;
  headline: string;
  location: string;
  interests: string[];
  skills: string[];
  anonymousAlias: string;
  themeColor: ThemeColorId;
  verificationMethod: VerificationMethod;
  verificationStatus: VerificationStatus;
  verificationNote: string;
  hasVerificationProof?: boolean;
  inviteCode: string;
  onboardingComplete: boolean;
  followersCount?: number;
  followingCount?: number;
  joinedGroupIds?: number[];
}

export interface PublicUser {
  id: number;
  username: string;
  fullName: string;
  avatarUrl: string;
  bio: string;
  headline: string;
  location: string;
  interests: string[];
  skills: string[];
  verificationStatus?: VerificationStatus;
  isFollowing?: boolean;
  followersCount?: number;
  followingCount?: number;
}

export interface CommunityGroup {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
  allowAnonymous: boolean;
  membersCount: number;
  isMember: boolean;
}

export interface FeedPost {
  id: number;
  postType: 'story' | 'question' | 'discussion' | 'advice';
  title: string | null;
  content: string;
  imageUrl: string | null;
  tags: string[];
  cardColor: PostCardColorId;
  isAnonymous: boolean;
  createdAt: string;
  group: {
    id: number;
    name: string;
    category: string;
    allowAnonymous: boolean;
  } | null;
  author: {
    id: number | null;
    username: string;
    fullName: string;
    avatarUrl: string;
    headline: string;
    verificationStatus?: VerificationStatus;
    isFollowing?: boolean;
  };
  counts: {
    likes: number;
    supports: number;
    celebrates: number;
    saves: number;
    shares: number;
    comments: number;
  };
  viewerState: {
    liked: boolean;
    supported: boolean;
    celebrated: boolean;
    saved: boolean;
    isOwner: boolean;
  };
  rankingReason: string;
  rankingScore: number;
}

export interface PostComment {
  id: number;
  postId: number;
  body: string;
  isAnonymous: boolean;
  createdAt: string;
  isOwner: boolean;
  author: {
    id: number | null;
    username: string;
    fullName: string;
    avatarUrl: string;
  };
}

export interface OpportunityItem {
  id: number;
  category: 'job' | 'remote' | 'internship' | 'scholarship' | 'competition' | 'volunteer' | 'freelance';
  title: string;
  organization: string;
  location: string;
  compensation: string;
  deadline: string;
  applyUrl: string;
  description: string;
  authorName: string;
  authorUsername: string;
  viewerStatus: 'saved' | 'applied' | null;
  createdAt: string;
}

export interface HelpRequestItem {
  id: number;
  kind: 'need_help' | 'can_help' | 'seek_mentor' | 'teach_skill';
  topic: string;
  title: string;
  details: string;
  availability: string;
  status: 'open' | 'matched' | 'resolved';
  createdAt: string;
  isOwner: boolean;
  author: {
    id: number;
    fullName: string;
    username: string;
    avatarUrl: string;
    headline: string;
  };
  matches: Array<{
    id: number;
    responderName: string;
    responderUsername: string;
    responderAvatar: string;
    message: string;
    status: string;
    createdAt: string;
  }>;
}

export interface MarketplaceItem {
  id: number;
  businessName: string;
  category: string;
  offeringType: 'product' | 'service' | 'collaboration';
  priceRange: string;
  location: string;
  imageUrl: string | null;
  description: string;
  contactLink: string;
  createdAt: string;
  isOwner: boolean;
  owner: {
    id: number;
    fullName: string;
    username: string;
    avatarUrl: string;
  };
}

export interface LearningItem {
  id: number;
  category:
    | 'free_resource'
    | 'study_group'
    | 'tech_community'
    | 'cv_interview'
    | 'skill_session'
    | 'mentorship_program';
  title: string;
  level: string;
  format: string;
  linkUrl: string;
  schedule: string;
  description: string;
  authorName: string;
  authorUsername: string;
  participantsCount: number;
  hasJoined: boolean;
  createdAt: string;
}

export interface EventItem {
  id: number;
  eventType: 'workshop' | 'women_led' | 'university' | 'networking' | 'group_learning';
  title: string;
  hostOrg: string;
  startsAt: string;
  isOnline: boolean;
  locationOrLink: string;
  capacity: number;
  description: string;
  hostName: string;
  hostUsername: string;
  rsvpCount: number;
  hasRsvped: boolean;
  createdAt: string;
}
