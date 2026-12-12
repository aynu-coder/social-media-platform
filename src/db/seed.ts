import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  users,
  follows,
  groups,
  groupMembers,
  posts,
  postInteractions,
  comments,
  opportunities,
  helpRequests,
  helpMatches,
  marketplaceListings,
  learningResources,
  events,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeededOnce(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      console.error('Seed check error:', err);
      seedPromise = null;
    });
  }
  return seedPromise;
}

async function runSeedIfEmpty(): Promise<void> {
  const [{ value }] = await db.select({ value: count() }).from(users);
  if (Number(value) > 0) {
    return;
  }

  const insertedUsers = await db
    .insert(users)
    .values([
      {
        uid: 'seed_maya_kapoor',
        email: 'maya.kapoor@hercircle.demo',
        username: 'mayakapoor',
        fullName: 'Maya Kapoor',
        avatarUrl: '/src/assets/images/avatar_maya_founder_1797075504898.jpg',
        headline: 'Product Founder · Climate Fintech',
        location: 'London, UK',
        bio: 'Building accessible climate tools for small businesses. Always happy to review early pitch decks.',
        interests: ['Founders', 'Tech & Engineering', 'Mentorship', 'Product'],
        skills: ['Product Strategy', 'Pitch Decks', 'User Research'],
        anonymousAlias: 'Warm Sage 14',
        themeColor: 'coral',
        verificationMethod: 'invite_code',
        verificationStatus: 'verified',
        inviteCode: 'MAYA-CIRCLE',
        onboardingComplete: true,
      },
      {
        uid: 'seed_amara_okafor',
        email: 'amara.okafor@hercircle.demo',
        username: 'amaraokafor',
        fullName: 'Amara Okafor',
        avatarUrl: '/src/assets/images/avatar_amara_engineer_1797075504534.jpg',
        headline: 'Staff Backend Engineer · Distributed Systems',
        location: 'Berlin, DE',
        bio: 'Mentoring women breaking into backend engineering and system design interviews.',
        interests: ['Tech & Engineering', 'CV & Interviews', 'Study Groups'],
        skills: ['TypeScript', 'PostgreSQL', 'System Design'],
        anonymousAlias: 'Bright Cedar 29',
        themeColor: 'sage',
        verificationMethod: 'org_email',
        verificationStatus: 'verified',
        inviteCode: 'AMARA-TECH',
        onboardingComplete: true,
      },
      {
        uid: 'seed_lin_chen',
        email: 'lin.chen@hercircle.demo',
        username: 'linchen',
        fullName: 'Lin Chen',
        avatarUrl: '/src/assets/images/avatar_lin_mentor_1797075504059.jpg',
        headline: 'Design Director & Ceramics Founder',
        location: 'Toronto, CA',
        bio: 'Leading design systems by day and throwing stoneware ceramics at Terra & Form on weekends.',
        interests: ['Small Business', 'Creative Studio', 'Design', 'Wellness'],
        skills: ['Brand Design', 'Portfolio Reviews', 'Ceramics'],
        anonymousAlias: 'Quiet Harbor 41',
        themeColor: 'rose',
        verificationMethod: 'invite_code',
        verificationStatus: 'verified',
        inviteCode: 'LIN-STUDIO',
        onboardingComplete: true,
      },
      {
        uid: 'seed_nadia_mansoor',
        email: 'nadia.mansoor@hercircle.demo',
        username: 'nadiamansoor',
        fullName: 'Nadia Al-Mansoor',
        avatarUrl: '/src/assets/images/avatar_nadia_fellow_1797084830794.jpg',
        headline: 'CS Fellow & University Chapter Lead',
        location: 'Dublin, IE',
        bio: 'Coordinating weekly LeetCode & scholarship prep circles for university women.',
        interests: ['Scholarships', 'University', 'Tech & Engineering', 'Volunteer'],
        skills: ['Python', 'Scholarship Essays', 'Community Organizing'],
        anonymousAlias: 'Gentle Brook 08',
        themeColor: 'coral',
        verificationMethod: 'org_email',
        verificationStatus: 'verified',
        inviteCode: 'NADIA-STEM',
        onboardingComplete: true,
      },
    ])
    .returning();

  const [maya, amara, lin, nadia] = insertedUsers;

  // Social graph follows (mutual & one-way)
  await db.insert(follows).values([
    { followerId: maya.id, followingId: amara.id },
    { followerId: amara.id, followingId: maya.id },
    { followerId: maya.id, followingId: lin.id },
    { followerId: lin.id, followingId: maya.id },
    { followerId: amara.id, followingId: nadia.id },
    { followerId: nadia.id, followingId: amara.id },
    { followerId: lin.id, followingId: nadia.id },
  ]);

  // Topic-based Groups & Anonymous Support Spaces
  const insertedGroups = await db
    .insert(groups)
    .values([
      {
        slug: 'women-in-tech-engineering',
        name: 'Women in Tech & Engineering',
        category: 'Tech & Engineering',
        description: 'Architecture deep dives, career growth, debugging wins, and candid engineering discussions.',
        allowAnonymous: false,
        creatorId: amara.id,
      },
      {
        slug: 'quiet-harbor-support',
        name: 'Quiet Harbor Support Space',
        category: 'Wellness',
        description: 'Ask sensitive workplace, burnout, pay negotiation, or life questions with optional anonymous posting.',
        allowAnonymous: true,
        creatorId: lin.id,
      },
      {
        slug: 'founders-small-business',
        name: 'Founders & Small Business Builders',
        category: 'Founders',
        description: 'Share launch milestones, customer discovery lessons, funding tips, and collaborator calls.',
        allowAnonymous: false,
        creatorId: maya.id,
      },
      {
        slug: 'university-early-career',
        name: 'University & First Internships',
        category: 'Scholarships',
        description: 'Peer essay reviews, hackathon teammates, and candid first-internship advice (anonymous option enabled).',
        allowAnonymous: true,
        creatorId: nadia.id,
      },
    ])
    .returning();

  const [techGroup, supportGroup, founderGroup, uniGroup] = insertedGroups;

  await db.insert(groupMembers).values([
    { groupId: techGroup.id, userId: amara.id },
    { groupId: techGroup.id, userId: maya.id },
    { groupId: techGroup.id, userId: nadia.id },
    { groupId: supportGroup.id, userId: lin.id },
    { groupId: supportGroup.id, userId: maya.id },
    { groupId: supportGroup.id, userId: amara.id },
    { groupId: founderGroup.id, userId: maya.id },
    { groupId: founderGroup.id, userId: lin.id },
    { groupId: uniGroup.id, userId: nadia.id },
    { groupId: uniGroup.id, userId: amara.id },
  ]);

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);

  const insertedPosts = await db
    .insert(posts)
    .values([
      {
        authorId: maya.id,
        groupId: founderGroup.id,
        postType: 'story',
        title: 'What six months of founder coffee circles taught us',
        content:
          'We hosted our tenth morning founder table today. Every breakthrough in our seed round started with one honest question asked out loud to women who had already walked the road.',
        imageUrl: '/src/assets/images/hero_women_community_1797075505216.jpg',
        tags: ['Founders', 'Mentorship', 'Product'],
        isAnonymous: false,
        createdAt: hoursAgo(3),
      },
      {
        authorId: amara.id,
        groupId: techGroup.id,
        postType: 'advice',
        title: 'A practical system design checklist that actually helped me pass Staff loops',
        content:
          'Stop trying to memorize 20 architectures. Practice three things deeply: data access patterns, failure modes under backpressure, and how you communicate trade-offs calmly in 40 minutes.',
        imageUrl: '/src/assets/images/engineering_checklist_desk_1797084832234.jpg',
        tags: ['Tech & Engineering', 'CV & Interviews', 'Study Groups'],
        cardColor: 'sage',
        isAnonymous: false,
        createdAt: hoursAgo(6),
      },
      {
        authorId: lin.id,
        groupId: supportGroup.id,
        postType: 'question',
        title: 'How did you handle being passed over for a lead role after carrying the project?',
        content:
          'Posting anonymously because my team is small: I led the last two flagship deliveries, mentored two juniors, and just watched the title go to an external hire. Trying to decide whether to negotiate scope or start interviewing quietly.',
        imageUrl: null,
        tags: ['Wellness', 'Career Advice', 'Support'],
        cardColor: 'blush',
        isAnonymous: true,
        createdAt: hoursAgo(8),
      },
      {
        authorId: lin.id,
        groupId: founderGroup.id,
        postType: 'story',
        title: 'Fresh out of the kiln: our spring stoneware collection is live',
        content:
          'Spent the winter perfecting a warm terracotta glaze for Terra & Form. Grateful to three members from this community who modeled our packaging and helped set up wholesale pricing!',
        imageUrl: '/src/assets/images/marketplace_ceramics_studio_1797075502899.jpg',
        tags: ['Small Business', 'Creative Studio', 'Design'],
        cardColor: 'sand',
        isAnonymous: false,
        createdAt: hoursAgo(12),
      },
      {
        authorId: nadia.id,
        groupId: uniGroup.id,
        postType: 'discussion',
        title: 'Hosting a Sunday scholarship & fellowship writing sprint',
        content:
          'If you are applying for Grace Hopper, Generation Google, or summer research fellowships, drop your target deadline below so we can pair up for peer reviews.',
        imageUrl: '/src/assets/images/university_study_sprint_1797084832212.jpg',
        tags: ['Scholarships', 'University', 'Study Groups'],
        cardColor: 'default',
        isAnonymous: false,
        createdAt: hoursAgo(19),
      },
      {
        authorId: amara.id,
        groupId: techGroup.id,
        postType: 'story',
        title: 'Highlights from Saturday’s Women in Systems Workshop',
        content:
          'Forty engineers spent the afternoon live-debugging PostgreSQL query plans and swapping mock interview feedback. Already planning next month’s hands-on session.',
        imageUrl: '/src/assets/images/community_workshop_event_1797075503550.jpg',
        tags: ['Tech & Engineering', 'Mentorship'],
        isAnonymous: false,
        createdAt: hoursAgo(28),
      },
    ])
    .returning();

  const [p1, p2, p3, p4, p5, p6] = insertedPosts;

  await db.insert(comments).values([
    {
      postId: p1.id,
      authorId: amara.id,
      body: 'Loved sitting in on last month’s roundtable—cannot wait for the next London meetup!',
      isAnonymous: false,
    },
    {
      postId: p2.id,
      authorId: nadia.id,
      body: 'Saved this checklist for my upcoming internship interviews. Thank you for breaking down backpressure so clearly.',
      isAnonymous: false,
    },
    {
      postId: p3.id,
      authorId: maya.id,
      body: 'You deserve clarity in writing on promotion criteria, and you are right to open quiet conversations externally at the same time.',
      isAnonymous: false,
    },
    {
      postId: p4.id,
      authorId: maya.id,
      body: 'The terracotta glaze came out stunning—ordering a studio mug set this week.',
      isAnonymous: false,
    },
  ]);

  await db.insert(postInteractions).values([
    { postId: p1.id, userId: amara.id, type: 'like', dwellMs: 4500 },
    { postId: p1.id, userId: lin.id, type: 'celebrate', dwellMs: 5200 },
    { postId: p1.id, userId: nadia.id, type: 'save', dwellMs: 6000 },
    { postId: p2.id, userId: maya.id, type: 'save', dwellMs: 8000 },
    { postId: p2.id, userId: nadia.id, type: 'save', dwellMs: 9200 },
    { postId: p2.id, userId: lin.id, type: 'share', dwellMs: 4000 },
    { postId: p3.id, userId: maya.id, type: 'support', dwellMs: 7000 },
    { postId: p3.id, userId: amara.id, type: 'support', dwellMs: 6500 },
    { postId: p4.id, userId: maya.id, type: 'like', dwellMs: 4100 },
    { postId: p5.id, userId: amara.id, type: 'share', dwellMs: 3900 },
    { postId: p6.id, userId: lin.id, type: 'celebrate', dwellMs: 4800 },
  ]);

  // Pillar 2: Opportunities
  await db.insert(opportunities).values([
    {
      authorId: amara.id,
      category: 'remote',
      title: 'Full-Stack TypeScript Engineer (Remote EU/UK)',
      organization: 'Looma Climate',
      location: 'Remote · Europe & UK',
      compensation: '€78k – €95k + Equity',
      deadline: 'Open until filled',
      applyUrl: 'https://example.com/jobs/looma-typescript',
      description: 'Join a women-founded climate analytics team building PostgreSQL and React tooling for supply chain transparency.',
    },
    {
      authorId: nadia.id,
      category: 'internship',
      title: 'Summer Product & Engineering Fellowship 2027',
      organization: 'Northstar Labs',
      location: 'Dublin / Hybrid',
      compensation: '€2,600 / month Stipend',
      deadline: 'January 31, 2027',
      applyUrl: 'https://example.com/internships/northstar',
      description: '12-week paid mentorship internship for undergraduate and master’s women in CS, design, and data science.',
    },
    {
      authorId: nadia.id,
      category: 'scholarship',
      title: 'Ada Fellowship Women in Computing Scholarship',
      organization: 'European Tech Foundation',
      location: 'Global / University',
      compensation: '$10,000 Tuition Grant',
      deadline: 'February 15, 2027',
      applyUrl: 'https://example.com/scholarships/ada-fellowship',
      description: 'Covers tuition and conference travel for women pursuing STEM degrees and community mentorship initiatives.',
    },
    {
      authorId: maya.id,
      category: 'competition',
      title: 'HerBuild Global Civic Tech Hackathon',
      organization: 'HerCircle Collective',
      location: 'Online · Global Teams',
      compensation: '$25,000 Prize Pool',
      deadline: 'January 20, 2027',
      applyUrl: 'https://example.com/hackathons/herbuild',
      description: '48-hour weekend build sprint focused on women’s health, financial independence, and neighborhood safety.',
    },
    {
      authorId: lin.id,
      category: 'freelance',
      title: 'Brand Identity & Packaging Designer (4-Week Sprint)',
      organization: 'Solis Botanicals (Woman-Owned)',
      location: 'Remote',
      compensation: '$3,500 Fixed Project',
      deadline: 'December 30, 2026',
      applyUrl: 'https://example.com/freelance/solis-brand',
      description: 'Seeking an independent brand designer to refresh skincare packaging and Shopify editorial templates.',
    },
    {
      authorId: maya.id,
      category: 'volunteer',
      title: 'Weekend Code Coach for Teen Girls',
      organization: 'CodeBloom Initiative',
      location: 'Online · 2 hrs/week',
      compensation: 'Volunteer · Mentorship Credit',
      deadline: 'Rolling',
      applyUrl: 'https://example.com/volunteer/codebloom',
      description: 'Guide cohorts of high school students building their first interactive web projects every Saturday morning.',
    },
  ]);

  // Pillar 3: Help Each Other
  const insertedHelp = await db
    .insert(helpRequests)
    .values([
      {
        authorId: nadia.id,
        kind: 'need_help',
        topic: 'PostgreSQL & API Architecture',
        title: 'Need help optimizing slow SQL joins on my capstone project',
        details: 'My university community app queries are taking 800ms on search. Looking for 30 minutes of pairing on indexing.',
        availability: 'Weekdays after 17:00 GMT',
        status: 'open',
      },
      {
        authorId: amara.id,
        kind: 'can_help',
        topic: 'System Design & Backend Interviews',
        title: 'I can review backend resumes and run 45-min mock interviews',
        details: 'Happy to review two resumes per week and share honest rubric feedback for mid-level and senior engineering roles.',
        availability: 'Tuesdays & Thursdays',
        status: 'open',
      },
      {
        authorId: maya.id,
        kind: 'seek_mentor',
        topic: 'B2B GTM & Enterprise Sales',
        title: 'Looking for a mentor who has closed first 10 B2B SaaS customers',
        details: 'Our product has strong pilot traction and I would love monthly guidance on pricing tiers and procurement.',
        availability: 'Bi-weekly 30m call',
        status: 'open',
      },
      {
        authorId: lin.id,
        kind: 'teach_skill',
        topic: 'Figma Design Systems & Storytelling',
        title: 'I can teach accessible design tokens and portfolio case-study structure',
        details: 'Offering small-group critiques for career switchers transitioning from graphic or marketing roles into product design.',
        availability: 'Saturday mornings',
        status: 'open',
      },
    ])
    .returning();

  await db.insert(helpMatches).values([
    {
      requestId: insertedHelp[0].id,
      responderId: amara.id,
      message: 'Happy to hop on a quick call Thursday and walk through EXPLAIN ANALYZE together!',
      status: 'accepted',
    },
  ]);

  // Pillar 4: Marketplace (Women supporting women)
  await db.insert(marketplaceListings).values([
    {
      ownerId: lin.id,
      businessName: 'Terra & Form Ceramics',
      category: 'Craft & Goods',
      offeringType: 'product',
      priceRange: '$28 – $110',
      location: 'Toronto · Ships Worldwide',
      imageUrl: '/src/assets/images/marketplace_ceramics_studio_1797075502899.jpg',
      description: 'Hand-thrown stoneware mugs, matcha bowls, and terracotta studio vessels crafted in small batches.',
      contactLink: 'https://example.com/terra-and-form',
    },
    {
      ownerId: maya.id,
      businessName: 'Atelier Pitch & Story',
      category: 'Coaching & Legal',
      offeringType: 'service',
      priceRange: '$180 / session',
      location: 'Remote Worldwide',
      imageUrl: '/src/assets/images/atelier_pitch_coaching_1797084833558.jpg',
      description: 'Narrative coaching, seed deck structuring, and grant-writing sprints tailored for women founders.',
      contactLink: 'https://example.com/atelier-pitch',
    },
    {
      ownerId: amara.id,
      businessName: 'Kora Cloud Advisory',
      category: 'Tech & Web',
      offeringType: 'collaboration',
      priceRange: 'Revenue share / Retainer',
      location: 'Berlin · Remote',
      imageUrl: '/src/assets/images/kora_tech_collab_1797084831652.jpg',
      description: 'Looking to partner with a female UX designer for joint web & database MVP builds for women-led startups.',
      contactLink: 'https://example.com/kora-cloud',
    },
    {
      ownerId: nadia.id,
      businessName: 'Cedar Leaf Bakery & Catering',
      category: 'Food & Hospitality',
      offeringType: 'product',
      priceRange: '$45 – $250',
      location: 'Dublin Local Pickup',
      imageUrl: '/src/assets/images/cedar_bakery_platter_1797084833252.jpg',
      description: 'Artisanal sourdough, cardamom buns, and catering platters for university meetups and women-led events.',
      contactLink: 'https://example.com/cedar-leaf',
    },
  ]);

  // Pillar 5: Learning & Development
  await db.insert(learningResources).values([
    {
      authorId: amara.id,
      category: 'tech_community',
      title: 'Full-Stack PostgreSQL & TypeScript Cohort',
      level: 'Intermediate',
      format: 'Weekly Live Study Group',
      linkUrl: 'https://example.com/learn/postgres-cohort',
      schedule: 'Wednesdays · 18:30 UTC',
      description: 'Hands-on database schema design, indexing, and production API patterns taught peer-to-peer.',
    },
    {
      authorId: maya.id,
      category: 'cv_interview',
      title: 'Behavioral & Executive Storytelling CV Playbook',
      level: 'All Levels',
      format: 'Free Template + Peer Review',
      linkUrl: 'https://example.com/learn/cv-playbook',
      schedule: 'Self-Paced',
      description: 'Impact-quantified resume templates, STAR story worksheets, and negotiation scripts.',
    },
    {
      authorId: nadia.id,
      category: 'study_group',
      title: 'Algorithms & Data Structures Accountability Pod',
      level: 'Beginner – Intermediate',
      format: 'Small Group (8 members)',
      linkUrl: 'https://example.com/learn/algo-pod',
      schedule: 'Sundays · 15:00 UTC',
      description: 'Solve two graph/tree problems together every Sunday in a zero-judgment, supportive circle.',
    },
    {
      authorId: lin.id,
      category: 'skill_session',
      title: 'Building Accessible Brand Systems in Figma',
      level: 'Beginner',
      format: '60-min Recorded + Live Q&A',
      linkUrl: 'https://example.com/learn/figma-tokens',
      schedule: 'Saturdays · 11:00 EST',
      description: 'Learn color contrast ratios, typography pairing, and component variables from scratch.',
    },
    {
      authorId: maya.id,
      category: 'mentorship_program',
      title: 'Spring 1:1 Founder & Engineering Mentorship Track',
      level: 'Early Career & Founders',
      format: '12-Week Paired Program',
      linkUrl: 'https://example.com/learn/mentorship-spring',
      schedule: 'Applications Open',
      description: 'Structured 12-week pairing connecting mentees with senior engineers, designers, and operators.',
    },
  ]);

  // Pillar 6: Events & Connections
  await db.insert(events).values([
    {
      hostId: amara.id,
      eventType: 'workshop',
      title: 'Systems Architecture & Career Growth Workshop',
      hostOrg: 'Women in Tech Circle',
      startsAt: 'Saturday, Jan 16 · 14:00 UTC',
      isOnline: true,
      locationOrLink: 'https://example.com/events/systems-workshop',
      capacity: 80,
      description: 'Interactive whiteboard session on designing resilient web apps, followed by breakout Q&A tables.',
    },
    {
      hostId: maya.id,
      eventType: 'women_led',
      title: 'Founders & Makers Spring Showcase Evening',
      hostOrg: 'HerCircle Collective',
      startsAt: 'Thursday, Jan 21 · 18:30 GMT',
      isOnline: false,
      locationOrLink: 'Studio Loft, Shoreditch, London',
      capacity: 45,
      description: 'Live 5-minute demos from six women-owned startups and small businesses plus open networking.',
    },
    {
      hostId: nadia.id,
      eventType: 'university',
      title: 'University Women in STEM Mixer & Scholarship Clinic',
      hostOrg: 'Trinity & Dublin Campus Chapter',
      startsAt: 'Tuesday, Jan 26 · 17:00 GMT',
      isOnline: false,
      locationOrLink: 'Innovation Hub Room 204, Dublin',
      capacity: 60,
      description: 'Meet alumni mentors, get live feedback on fellowship essays, and form hackathon squads.',
    },
    {
      hostId: lin.id,
      eventType: 'networking',
      title: 'Slow Coffee & Creative Freelancers Roundtable',
      hostOrg: 'Design & Craft Guild',
      startsAt: 'Friday, Jan 29 · 13:00 EST',
      isOnline: true,
      locationOrLink: 'https://example.com/events/creative-roundtable',
      capacity: 40,
      description: 'Swap client pricing tips, retainer boundaries, and collaboration leads over your morning coffee.',
    },
  ]);
}
