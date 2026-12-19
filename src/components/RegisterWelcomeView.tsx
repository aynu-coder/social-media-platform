import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Calendar,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  HandHeart,
  Heart,
  KeyRound,
  MailCheck,
  MessageSquareHeart,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import type { CurrentUser, VerificationMethod } from '../types';
import { apiFetch } from '../lib/api';

interface RegisterWelcomeViewProps {
  user: CurrentUser | null;
  onStartGoogleSignIn: () => void;
  onEmailAuthSuccess: (loggedInUser: CurrentUser) => void;
  onCompletedRegistration: (updated: CurrentUser) => void;
  onEnterAsGuest: () => void;
}

const SUGGESTED_INTERESTS = [
  'Career',
  'Tech',
  'Founders',
  'Scholarships',
  'Mentorship',
  'Remote Work',
  'Small Business',
  'Design',
  'CV Prep',
  'Wellness',
  'University',
];

const INTERACTIVE_SPACES = [
  {
    id: 'community',
    label: 'Stories',
    handle: '@hercircle.talk',
    title: 'Community & Safe Spaces',
    summary: 'Share stories, ask questions, and post anonymously when needed.',
    highlight: 'Ideas · Growth · Big Dreams',
    image: '/images/hero_women_community_1797075505216.jpg',
    icon: MessageSquareHeart,
  },
  {
    id: 'opportunities',
    label: 'Jobs',
    handle: '@hercircle.work',
    title: 'Jobs, Grants & Internships',
    summary: 'Save remote roles, scholarships, and freelance leads in one place.',
    highlight: 'Apply direct · Save tracker',
    image: '/images/kora_tech_collab_1797084831652.jpg',
    icon: Briefcase,
  },
  {
    id: 'help',
    label: 'Help',
    handle: '@hercircle.mentors',
    title: 'Give & Get Peer Help',
    summary: 'Ask for guidance, offer skills, or match with a woman mentor.',
    highlight: '1-on-1 matching · Skill swap',
    image: '/images/atelier_pitch_coaching_1797084833558.jpg',
    icon: HandHeart,
  },
  {
    id: 'marketplace',
    label: 'Market',
    handle: '@hercircle.makers',
    title: 'Women-Owned Shops',
    summary: 'Promote your business, find clients, and team up with makers.',
    highlight: 'Small brands · Collaborations',
    image: '/images/marketplace_ceramics_studio_1797075502899.jpg',
    icon: ShoppingBag,
  },
  {
    id: 'learning',
    label: 'Study',
    handle: '@hercircle.learn',
    title: 'Study Groups & CV Prep',
    summary: 'Join free tech circles, interview practice, and skill cohorts.',
    highlight: 'Free guides · Live pods',
    image: '/images/university_study_sprint_1797084832212.jpg',
    icon: GraduationCap,
  },
  {
    id: 'events',
    label: 'Events',
    handle: '@hercircle.live',
    title: 'Workshops & Meetups',
    summary: 'RSVP to online talks, university chapters, and networking hours.',
    highlight: 'Live workshops · Campus circles',
    image: '/images/community_workshop_event_1797075503550.jpg',
    icon: Calendar,
  },
];

export const RegisterWelcomeView: React.FC<RegisterWelcomeViewProps> = ({
  user,
  onStartGoogleSignIn,
  onEmailAuthSuccess,
  onCompletedRegistration,
  onEnterAsGuest,
}) => {
  const [previewSpaceIdx, setPreviewSpaceIdx] = useState(0);

  // Step 1 email/password auth state
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authFormError, setAuthFormError] = useState<string | null>(null);

  // Step 2 registration state (when signed-in, onboarding incomplete)
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [headline, setHeadline] = useState(user?.headline || '');
  const [location, setLocation] = useState(user?.location || '');
  const [anonymousAlias, setAnonymousAlias] = useState(user?.anonymousAlias || 'Warm Cedar 18');
  const [selectedInterests, setSelectedInterests] = useState<string[]>(
    user?.interests && user.interests.length > 0 ? user.interests : ['Career', 'Mentorship']
  );
  const [skillsInput, setSkillsInput] = useState((user?.skills || []).join(', '));

  const [verifyMethod, setVerifyMethod] = useState<Exclude<VerificationMethod, 'pending'>>('invite_code');
  const [inviteCode, setInviteCode] = useState('');
  const [verificationNote, setVerificationNote] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [pledgeAccepted, setPledgeAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName || '');
    setUsername(user.username || '');
    setHeadline(user.headline || '');
    setLocation(user.location || '');
    if (user.anonymousAlias) setAnonymousAlias(user.anonymousAlias);
    if (user.interests && user.interests.length > 0) setSelectedInterests(user.interests);
    if (user.skills && user.skills.length > 0) setSkillsInput(user.skills.join(', '));
  }, [user]);

  const activeSpace = INTERACTIVE_SPACES[previewSpaceIdx];
  const ActiveIcon = activeSpace.icon;

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthFormError(null);
    setAuthSubmitting(true);
    try {
      const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        authMode === 'register'
          ? {
              fullName: authName.trim(),
              email: authEmail.trim(),
              password: authPassword,
            }
          : {
              email: authEmail.trim(),
              password: authPassword,
            };

      const res = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not complete sign in. Please try again.');
      }
      setAuthPassword('');
      onEmailAuthSuccess(data.user as CurrentUser);
    } catch (err) {
      setAuthFormError(err instanceof Error ? err.message : 'Unable to connect right now.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const toggleInterest = (topic: string) => {
    setSelectedInterests((prev) =>
      prev.includes(topic) ? prev.filter((item) => item !== topic) : [...prev, topic].slice(0, 6)
    );
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);

    if (!pledgeAccepted) {
      setError('Please tick the pledge box to continue.');
      return;
    }

    setSubmitting(true);
    try {
      const profileRes = await apiFetch('/api/auth/me', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fullName.trim(),
          username: username.trim(),
          headline: headline.trim(),
          location: location.trim(),
          anonymousAlias: anonymousAlias.trim(),
          interests: selectedInterests,
          skills: skillsInput
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 12),
        }),
      });
      const profileData = await profileRes.json().catch(() => ({}));
      if (!profileRes.ok) {
        throw new Error(profileData.error || 'Could not save details.');
      }

      const verifyBody = new FormData();
      verifyBody.append('method', verifyMethod);
      verifyBody.append('pledgeAccepted', String(pledgeAccepted));
      if (verifyMethod === 'invite_code') {
        verifyBody.append('inviteCode', inviteCode.trim());
      } else if (verifyMethod === 'org_email') {
        verifyBody.append('verificationNote', verificationNote.trim());
      } else {
        verifyBody.append('verificationNote', verificationNote.trim());
        if (proofFile) verifyBody.append('proof', proofFile);
      }

      const verifyRes = await apiFetch('/api/auth/verify', {
        method: 'POST',
        body: verifyBody,
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok) {
        throw new Error(verifyData.error || 'Verification failed.');
      }

      onCompletedRegistration({
        ...user,
        ...profileData.user,
        ...verifyData.user,
        onboardingComplete: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-12">
      <section className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left: Cozy Rose & Sunset Story-Ring Interactive Showcase */}
        <div className="lg:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-theme-primary">
            <ShieldCheck className="w-4 h-4" />
            Verified Women-Only Circle
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#1B1517] leading-[1.1]">
            HerCircle
          </h1>
          <p className="text-base text-[#6C5A60]">
            Talk, learn, find work, and grow together in a warm space built for women.
          </p>

          {/* Instagram-Style Dark Story Ring Strip + Sunlit Feature Card */}
          <div className="rounded-3xl overflow-hidden border border-theme bg-white shadow-md">
            {/* Dark Top Story Rings Row */}
            <div className="bg-[#141112] text-[#FAF6F2] px-4 py-4">
              <div className="flex items-center justify-between mb-3">
                <span className="font-display text-base font-semibold tracking-tight text-white">
                  Explore Spaces
                </span>
                <Heart className="w-4 h-4 text-[#F472B6]" />
              </div>

              <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Explore spaces">
                {INTERACTIVE_SPACES.map((space, idx) => {
                  const active = idx === previewSpaceIdx;
                  const SpaceIcon = space.icon;
                  return (
                    <button
                      key={space.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setPreviewSpaceIdx(idx)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-story-gradient text-white shadow-xs'
                          : 'border border-white/15 bg-white/8 text-white/80 hover:bg-white/15 hover:text-white'
                      }`}
                    >
                      <SpaceIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{space.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Story Image & Floating Handle Badge */}
            <div className="relative bg-[#F7EAEF]">
              <img
                src={activeSpace.image}
                alt={activeSpace.title}
                className="w-full h-60 sm:h-64 object-cover"
              />
              <div className="absolute top-3 left-3 bg-[#141112]/85 backdrop-blur-xs text-white px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-story-gradient" />
                <span>{activeSpace.handle}</span>
              </div>
            </div>

            {/* Warm Cream Story Caption */}
            <div className="p-5 bg-gradient-to-b from-[#FDF7F4] to-white space-y-1.5">
              <h2 className="font-display text-xl font-semibold text-[#1B1517] flex items-center gap-2">
                <ActiveIcon className="w-4 h-4 text-theme-primary shrink-0" />
                <span>{activeSpace.title}</span>
              </h2>
              <p className="text-sm text-[#6C5A60]">{activeSpace.summary}</p>
              <p className="text-xs font-semibold text-theme-primary pt-0.5">
                {activeSpace.highlight}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Clean Uncrowded Registration Card */}
        <div className="lg:col-span-6">
          <div className="bg-white border border-theme rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
            {!user ? (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-theme-primary">
                    {authMode === 'register' ? 'Step 1 of 2 · Create Account' : 'Welcome Back'}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1B1517]">
                    {authMode === 'register' ? 'Register to enter' : 'Sign in to HerCircle'}
                  </h2>
                  <p className="text-sm text-[#6C5A60]">
                    Works in every browser and phone — use your email or Google.
                  </p>
                </div>

                {/* Register / Sign In Toggle */}
                <div
                  className="grid grid-cols-2 p-1 rounded-xl bg-[#FDF7F4] border border-theme"
                  role="tablist"
                  aria-label="Account mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'register'}
                    onClick={() => {
                      setAuthMode('register');
                      setAuthFormError(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      authMode === 'register'
                        ? 'bg-[#141112] text-white shadow-xs'
                        : 'text-[#6C5A60] hover:text-[#1B1517]'
                    }`}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'login'}
                    onClick={() => {
                      setAuthMode('login');
                      setAuthFormError(null);
                    }}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      authMode === 'login'
                        ? 'bg-[#141112] text-white shadow-xs'
                        : 'text-[#6C5A60] hover:text-[#1B1517]'
                    }`}
                  >
                    Sign In
                  </button>
                </div>

                {/* Email & Password Form (works across all browsers & Vercel) */}
                <form onSubmit={handleEmailAuthSubmit} className="space-y-3.5">
                  {authFormError && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F5C2C0] text-xs text-[#B42318]"
                    >
                      {authFormError}
                    </div>
                  )}

                  {authMode === 'register' && (
                    <div>
                      <label htmlFor="auth-full-name" className="block text-xs font-semibold text-[#1B1517]">
                        Full Name
                      </label>
                      <input
                        id="auth-full-name"
                        type="text"
                        required
                        minLength={2}
                        autoComplete="name"
                        placeholder="e.g. Maya Kapoor"
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-theme bg-[#FDF7F4] text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                      />
                    </div>
                  )}

                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-semibold text-[#1B1517]">
                      Email Address
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-theme bg-[#FDF7F4] text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                    />
                  </div>

                  <div>
                    <label htmlFor="auth-password" className="block text-xs font-semibold text-[#1B1517]">
                      Password
                    </label>
                    <div className="relative mt-1">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={authMode === 'register' ? 8 : 1}
                        autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                        placeholder={authMode === 'register' ? 'At least 8 characters' : 'Enter your password'}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-theme bg-[#FDF7F4] text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6C5A60] hover:text-[#1B1517] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-3 px-5 rounded-xl bg-story-gradient disabled:opacity-60 text-white text-sm font-semibold transition-opacity hover:opacity-95 cursor-pointer flex items-center justify-center gap-2 min-h-[48px] shadow-sm"
                  >
                    <Sparkles className="w-4 h-4" />
                    {authSubmitting
                      ? authMode === 'register'
                        ? 'Creating account...'
                        : 'Signing in...'
                      : authMode === 'register'
                        ? 'Create Account & Continue'
                        : 'Sign In'}
                  </button>
                </form>

                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-theme" />
                  <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-[#6C5A60]">
                    or
                  </span>
                  <div className="flex-1 border-t border-theme" />
                </div>

                <button
                  type="button"
                  onClick={onStartGoogleSignIn}
                  className="w-full py-3 px-5 rounded-xl border border-theme bg-white hover:bg-[#FDF7F4] text-[#1B1517] text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[46px]"
                >
                  Continue with Google
                </button>

                {authMode === 'register' && (
                  <div className="grid sm:grid-cols-3 gap-2 text-[11px] pt-1">
                    <div className="p-2.5 rounded-xl bg-[#FDF7F4] border border-theme">
                      <KeyRound className="w-3.5 h-3.5 text-theme-primary mb-1" />
                      <div className="font-semibold text-[#1B1517]">Invite Code</div>
                      <div className="text-[#6C5A60]">HERCIRCLE-2026</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#FDF7F4] border border-theme">
                      <MailCheck className="w-3.5 h-3.5 text-theme-primary mb-1" />
                      <div className="font-semibold text-[#1B1517]">Uni / Link</div>
                      <div className="text-[#6C5A60]">Campus or profile</div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#FDF7F4] border border-theme">
                      <Camera className="w-3.5 h-3.5 text-theme-primary mb-1" />
                      <div className="font-semibold text-[#1B1517]">Photo Check</div>
                      <div className="text-[#6C5A60]">Steward review</div>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-theme text-center">
                  <button
                    type="button"
                    onClick={onEnterAsGuest}
                    className="text-xs font-semibold text-[#6C5A60] hover:text-theme-primary underline cursor-pointer"
                  >
                    Preview public jobs & study groups first
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCompleteRegistration} className="space-y-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-theme-primary">
                    Step 2 of 2 · Profile & Check
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-[#1B1517] mt-0.5">
                    Finish your registration
                  </h2>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F5C2C0] text-xs text-[#B42318]">
                    {error}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#1B1517]">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2 rounded-xl border border-theme bg-[#FDF7F4] text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                    />
                    <p className="text-[11px] text-[#6C5A60] mt-0.5">Shown on your posts</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1B1517]">Username *</label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2 rounded-xl border border-theme bg-[#FDF7F4] text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                    />
                    <p className="text-[11px] text-[#6C5A60] mt-0.5">Your unique @handle</p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#1B1517]">Role / Study</label>
                    <input
                      type="text"
                      placeholder="e.g. Designer · Student"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2 rounded-xl border border-theme bg-[#FDF7F4] text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                    />
                    <p className="text-[11px] text-[#6C5A60] mt-0.5">Short intro line</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1B1517]">City / Remote</label>
                    <input
                      type="text"
                      placeholder="e.g. London or Remote"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2 rounded-xl border border-theme bg-[#FDF7F4] text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                    />
                    <p className="text-[11px] text-[#6C5A60] mt-0.5">Matches local chapters</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1B1517]">Topics You Like</label>
                  <p className="text-[11px] text-[#6C5A60] mb-1.5">Shapes your feed</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTED_INTERESTS.map((topic) => {
                      const selected = selectedInterests.includes(topic);
                      return (
                        <button
                          key={topic}
                          type="button"
                          onClick={() => toggleInterest(topic)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            selected
                              ? 'bg-theme-primary text-white border-theme-primary'
                              : 'bg-[#FDF7F4] text-[#1B1517] border-theme'
                          }`}
                        >
                          {topic}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#1B1517]">Skills</label>
                    <input
                      type="text"
                      placeholder="React, Writing, Baking"
                      value={skillsInput}
                      onChange={(e) => setSkillsInput(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2 rounded-xl border border-theme bg-[#FDF7F4] text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                    />
                    <p className="text-[11px] text-[#6C5A60] mt-0.5">Helps peers find you</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1B1517]">Anonymous Alias *</label>
                    <input
                      type="text"
                      required
                      value={anonymousAlias}
                      onChange={(e) => setAnonymousAlias(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2 rounded-xl border border-theme bg-[#FDF7F4] text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                    />
                    <p className="text-[11px] text-[#6C5A60] mt-0.5">Used in anonymous mode</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#FDF7F4] border border-theme space-y-3">
                  <div className="text-xs font-semibold text-[#1B1517] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#2E6F5E]" />
                    Women-Only Verification *
                  </div>

                  <div className="grid sm:grid-cols-3 gap-2">
                    {[
                      { id: 'invite_code' as const, label: 'Invite Code', icon: KeyRound },
                      { id: 'org_email' as const, label: 'Uni / Link', icon: MailCheck },
                      { id: 'document_review' as const, label: 'Photo Check', icon: Camera },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const active = verifyMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setVerifyMethod(opt.id)}
                          className={`p-2.5 rounded-xl border text-left text-xs transition-colors cursor-pointer flex items-center gap-2 ${
                            active
                              ? 'bg-white border-theme-primary text-[#1B1517] font-semibold'
                              : 'bg-white/60 border-theme text-[#6C5A60]'
                          }`}
                        >
                          <Icon className="w-4 h-4 text-theme-primary shrink-0" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {verifyMethod === 'invite_code' && (
                    <div>
                      <input
                        type="text"
                        required
                        placeholder="Enter invite code (e.g. HERCIRCLE-2026)"
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-theme bg-white text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                      />
                      <p className="text-[11px] text-[#6C5A60] mt-1">
                        Starter code: <strong className="text-[#1B1517]">HERCIRCLE-2026</strong>
                      </p>
                    </div>
                  )}

                  {verifyMethod === 'org_email' && (
                    <div>
                      <input
                        type="text"
                        required
                        placeholder="Campus email or LinkedIn profile link"
                        value={verificationNote}
                        onChange={(e) => setVerificationNote(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-theme bg-white text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                      />
                      <p className="text-[11px] text-[#6C5A60] mt-1">Kept private for verification only</p>
                    </div>
                  )}

                  {verifyMethod === 'document_review' && (
                    <div className="space-y-2">
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-theme bg-white text-xs font-medium text-[#1B1517] cursor-pointer w-full">
                        <Camera className="w-4 h-4 text-theme-primary" />
                        <span className="truncate">
                          {proofFile ? proofFile.name : 'Upload student ID or photo'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="text"
                        placeholder="Short note about yourself"
                        value={verificationNote}
                        onChange={(e) => setVerificationNote(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-theme bg-white text-sm text-[#1B1517] focus:outline-none focus:border-theme-primary"
                      />
                      <p className="text-[11px] text-[#6C5A60]">Private steward check only</p>
                    </div>
                  )}
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#1B1517] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pledgeAccepted}
                    onChange={(e) => setPledgeAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#D1386C]"
                  />
                  <span>
                    I identify as a woman and agree to keep HerCircle safe and respectful.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-story-gradient disabled:opacity-60 text-white text-sm font-semibold transition-opacity hover:opacity-95 cursor-pointer inline-flex items-center justify-center gap-2 min-h-[48px]"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Setting up...' : 'Enter HerCircle'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
