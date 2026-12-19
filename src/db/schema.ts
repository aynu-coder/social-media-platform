import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  username: text('username').notNull().unique(),
  fullName: text('full_name').notNull(),
  avatarUrl: text('avatar_url').notNull().default(''),
  bio: text('bio').notNull().default(''),
  headline: text('headline').notNull().default(''),
  location: text('location').notNull().default(''),
  interests: text('interests').array().notNull().default([]),
  skills: text('skills').array().notNull().default([]),
  anonymousAlias: text('anonymous_alias').notNull().default('Quiet Cedar'),
  themeColor: text('theme_color').notNull().default('coral'),
  verificationMethod: text('verification_method').notNull().default('pending'),
  verificationStatus: text('verification_status').notNull().default('pending'),
  verificationNote: text('verification_note').notNull().default(''),
  verificationProofUrl: text('verification_proof_url').notNull().default(''),
  inviteCode: text('invite_code').notNull().default(''),
  passwordHash: text('password_hash'),
  onboardingComplete: boolean('onboarding_complete').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const follows = pgTable(
  'follows',
  {
    id: serial('id').primaryKey(),
    followerId: integer('follower_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    followingId: integer('following_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('follows_pair_idx').on(table.followerId, table.followingId)]
);

export const groups = pgTable('groups', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  allowAnonymous: boolean('allow_anonymous').notNull().default(false),
  creatorId: integer('creator_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const groupMembers = pgTable(
  'group_members',
  {
    id: serial('id').primaryKey(),
    groupId: integer('group_id')
      .references(() => groups.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('group_members_pair_idx').on(table.groupId, table.userId)]
);

export const posts = pgTable('posts', {
  id: serial('id').primaryKey(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  groupId: integer('group_id').references(() => groups.id, { onDelete: 'set null' }),
  postType: text('post_type').notNull().default('story'),
  title: text('title'),
  content: text('content').notNull(),
  imageUrl: text('image_url'),
  tags: text('tags').array().notNull().default([]),
  cardColor: text('card_color').notNull().default('default'),
  isAnonymous: boolean('is_anonymous').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const postInteractions = pgTable('post_interactions', {
  id: serial('id').primaryKey(),
  postId: integer('post_id')
    .references(() => posts.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // 'like' | 'support' | 'celebrate' | 'save' | 'share' | 'dwell'
  dwellMs: integer('dwell_ms').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const comments = pgTable('comments', {
  id: serial('id').primaryKey(),
  postId: integer('post_id')
    .references(() => posts.id, { onDelete: 'cascade' })
    .notNull(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  body: text('body').notNull(),
  isAnonymous: boolean('is_anonymous').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const opportunities = pgTable('opportunities', {
  id: serial('id').primaryKey(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(), // 'job' | 'remote' | 'internship' | 'scholarship' | 'competition' | 'volunteer' | 'freelance'
  title: text('title').notNull(),
  organization: text('organization').notNull(),
  location: text('location').notNull(),
  compensation: text('compensation').notNull().default(''),
  deadline: text('deadline').notNull().default(''),
  applyUrl: text('apply_url').notNull(),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const savedOpportunities = pgTable(
  'saved_opportunities',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    opportunityId: integer('opportunity_id')
      .references(() => opportunities.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('saved'), // 'saved' | 'applied'
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('saved_opps_pair_idx').on(table.userId, table.opportunityId)]
);

export const helpRequests = pgTable('help_requests', {
  id: serial('id').primaryKey(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  kind: text('kind').notNull(), // 'need_help' | 'can_help' | 'seek_mentor' | 'teach_skill'
  topic: text('topic').notNull(),
  title: text('title').notNull(),
  details: text('details').notNull(),
  availability: text('availability').notNull().default('Flexible'),
  status: text('status').notNull().default('open'), // 'open' | 'matched' | 'resolved'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const helpMatches = pgTable('help_matches', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id')
    .references(() => helpRequests.id, { onDelete: 'cascade' })
    .notNull(),
  responderId: integer('responder_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('pending'), // 'pending' | 'accepted'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const marketplaceListings = pgTable('marketplace_listings', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  businessName: text('business_name').notNull(),
  category: text('category').notNull(),
  offeringType: text('offering_type').notNull(), // 'product' | 'service' | 'collaboration'
  priceRange: text('price_range').notNull(),
  location: text('location').notNull(),
  imageUrl: text('image_url'),
  description: text('description').notNull(),
  contactLink: text('contact_link').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const learningResources = pgTable('learning_resources', {
  id: serial('id').primaryKey(),
  authorId: integer('author_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(), // 'free_resource' | 'study_group' | 'tech_community' | 'cv_interview' | 'skill_session' | 'mentorship_program'
  title: text('title').notNull(),
  level: text('level').notNull().default('All Levels'),
  format: text('format').notNull().default('Self-Paced'),
  linkUrl: text('link_url').notNull().default(''),
  schedule: text('schedule').notNull().default(''),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const learningJoins = pgTable(
  'learning_joins',
  {
    id: serial('id').primaryKey(),
    resourceId: integer('resource_id')
      .references(() => learningResources.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('learning_joins_pair_idx').on(table.resourceId, table.userId)]
);

export const events = pgTable('events', {
  id: serial('id').primaryKey(),
  hostId: integer('host_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  eventType: text('event_type').notNull(), // 'workshop' | 'women_led' | 'university' | 'networking' | 'group_learning'
  title: text('title').notNull(),
  hostOrg: text('host_org').notNull(),
  startsAt: text('starts_at').notNull(),
  isOnline: boolean('is_online').notNull().default(true),
  locationOrLink: text('location_or_link').notNull(),
  capacity: integer('capacity').notNull().default(60),
  description: text('description').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const eventRsvps = pgTable(
  'event_rsvps',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('event_rsvps_pair_idx').on(table.eventId, table.userId)]
);

export const uploadedAssets = pgTable('uploaded_assets', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull().unique(),
  contentType: text('content_type').notNull(),
  dataBase64: text('data_base64').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userSessions = pgTable('user_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
