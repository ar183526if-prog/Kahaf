import { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { AnimatePresence, motion } from 'motion/react';
import { Loader2, Search, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GKHub } from './components/GKHub';
import { GKPage } from './components/GKPage';
import { GKPlayOnline } from './components/GKPlayOnline';
import { GKPractice } from './components/GKPractice';
import { GKRightPanel } from './components/GKRightPanel';
import { GKSidebar } from './components/GKSidebar';
import { LeftSidebar } from './components/LeftSidebar';
import { LoginScreen } from './components/LoginScreen';
import { PostCard } from './components/PostCard';
import { PostComposer } from './components/PostComposer';
import { ReelsPage } from './components/ReelsPage';
import { ReelsRightPanel } from './components/ReelsRightPanel';
import { ReelsSidebar } from './components/ReelsSidebar';
import { RightPanel } from './components/RightPanel';
import { StoriesStrip } from './components/StoriesStrip';
import { TopBar } from './components/TopBar';
import { GK_ENTRIES, GK_QUESTIONS } from './data/gkArticles';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  createPost,
  createReel,
  createStory,
  createUploadedReel,
  deletePost,
  deleteReel,
  deleteStory,
  deriveDisplayName,
  ensureMemberProfile,
  togglePostLike,
  updateMemberBio,
  updatePost,
  uploadFeedMedia,
  uploadLocalReelVideo,
} from './services/communityService';
import {
  CommunityPost,
  CommunityStory,
  FeedMediaType,
  FeedView,
  GK_SUBJECTS,
  GKMode,
  GKRegion,
  GKSubject,
  GKType,
  InstagramConnectionStatus,
  InstagramReelItem,
  MemberProfile,
  PageSection,
  ReelSourceFilter,
  SharedReel,
  SortMode,
} from './types/community';

function KahafApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [stories, setStories] = useState<CommunityStory[]>([]);
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());

  const [activeSection, setActiveSection] = useState<PageSection>('feed');
  const [gkMode, setGkMode] = useState<GKMode>('hub');
  const [activeView, setActiveView] = useState<FeedView>('all');
  const [selectedAuthorId, setSelectedAuthorId] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('latest');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [gkType, setGkType] = useState<GKType | 'All'>('All');
  const [gkRegion, setGkRegion] = useState<GKRegion | 'All'>('All');
  const [gkSubject, setGkSubject] = useState<GKSubject | 'All'>('All');
  const [gkSearchQuery, setGkSearchQuery] = useState('');

  const [communityReels, setCommunityReels] = useState<SharedReel[]>([]);
  const [reelsLoading, setReelsLoading] = useState(true);
  const [reelsSourceFilter, setReelsSourceFilter] =
    useState<ReelSourceFilter>('all');
  const [reelsSearchQuery, setReelsSearchQuery] = useState('');

  const [instagramToken, setInstagramToken] = useState<string | null>(null);
  const [instagramStatus, setInstagramStatus] =
    useState<InstagramConnectionStatus>({
      configured: false,
      connected: false,
    });
  const [instagramReels, setInstagramReels] = useState<InstagramReelItem[]>([]);
  const [connectingInstagram, setConnectingInstagram] = useState(false);
  const [loadingInstagramReels, setLoadingInstagramReels] = useState(false);
  const [instagramOauthError, setInstagramOauthError] = useState<string | null>(
    null
  );

  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // 1. Auth state listener & member profile bootstrap
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        void ensureMemberProfile(nextUser);
      } else {
        setPosts([]);
        setStories([]);
        setMembers([]);
        setCommunityReels([]);
        setLikedPostIds(new Set());
        setPostsLoading(true);
        setReelsLoading(true);
      }
    });

    return unsubscribe;
  }, []);

  // 2. Real-time community feed listener (gated on authReady + user)
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;

    const postsPath = 'posts';
    const postsQuery = query(
      collection(db, postsPath),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      postsQuery,
      (snapshot) => {
        const nextPosts: CommunityPost[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const rawMediaType = data.mediaType;
          const mediaType: FeedMediaType | undefined =
            rawMediaType === 'image' || rawMediaType === 'video'
              ? rawMediaType
              : undefined;

          return {
            id: docSnap.id,
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Member'),
            topic: 'General',
            content: String(data.content || ''),
            mediaUrl: data.mediaUrl ? String(data.mediaUrl) : undefined,
            mediaType,
            visibility: 'community',
            likesCount: Number(data.likesCount || 0),
            commentsCount: Number(data.commentsCount || 0),
            lastCommentId: data.lastCommentId
              ? String(data.lastCommentId)
              : undefined,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
            updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : null,
          };
        });
        setPosts(nextPosts);
        setPostsLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, postsPath);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // 2b. Real-time Facebook-style community stories listener
  useEffect(() => {
    if (!authReady || !uid) return;

    const storiesPath = 'stories';
    const storiesQuery = query(
      collection(db, storiesPath),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      storiesQuery,
      (snapshot) => {
        const nextStories: CommunityStory[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Member'),
            mediaUrl: String(data.mediaUrl || ''),
            mediaType: data.mediaType === 'video' ? 'video' : 'image',
            caption: String(data.caption || ''),
            visibility: 'community',
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
          };
        });
        setStories(nextStories);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, storiesPath);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // 3. Real-time member directory listener
  useEffect(() => {
    if (!authReady || !uid) return;

    const membersPath = 'members';
    const membersQuery = query(
      collection(db, membersPath),
      orderBy('joinedAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      membersQuery,
      (snapshot) => {
        const nextMembers: MemberProfile[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            uid: String(data.uid || docSnap.id),
            displayName: String(data.displayName || 'Member'),
            bio: String(data.bio || ''),
            joinedAt: data.joinedAt?.toDate ? data.joinedAt.toDate() : null,
            updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : null,
          };
        });
        setMembers(nextMembers);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, membersPath);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // 4. Real-time user likes listener (scoped strictly to current user)
  useEffect(() => {
    if (!authReady || !uid) return;

    const likesPath = 'postLikes';
    const likesQuery = query(
      collection(db, likesPath),
      where('userId', '==', uid),
      limit(200)
    );

    const unsubscribe = onSnapshot(
      likesQuery,
      (snapshot) => {
        const nextLiked = new Set<string>();
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data();
          if (data.postId) {
            nextLiked.add(String(data.postId));
          }
        });
        setLikedPostIds(nextLiked);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, likesPath);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // 5. Real-time community shared Instagram Reels listener
  useEffect(() => {
    if (!authReady || !uid) return;

    const reelsPath = 'reels';
    const reelsQuery = query(
      collection(db, reelsPath),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      reelsQuery,
      (snapshot) => {
        const nextReels: SharedReel[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Member'),
            reelUrl: String(data.reelUrl || ''),
            shortcode: String(data.shortcode || ''),
            caption: String(data.caption || ''),
            visibility: 'community',
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
          };
        });
        setCommunityReels(nextReels);
        setReelsLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, reelsPath);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // 6. Instagram OAuth status check & popup callback listener
  const fetchInstagramStatus = async (tokenOverride?: string | null) => {
    const activeToken =
      tokenOverride !== undefined ? tokenOverride : instagramToken;
    try {
      const headers: Record<string, string> = {};
      if (activeToken) {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      const res = await fetch('/api/instagram/status', { headers });
      if (res.ok) {
        const data = (await res.json()) as InstagramConnectionStatus;
        setInstagramStatus(data);
      }
    } catch {
      // Ignore transient status fetch failure
    }
  };

  const fetchInstagramReels = async (tokenOverride?: string | null) => {
    const activeToken =
      tokenOverride !== undefined ? tokenOverride : instagramToken;
    if (!activeToken) return;
    setLoadingInstagramReels(true);
    try {
      const res = await fetch('/api/instagram/reels', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (!res.ok) {
        if (res.status === 401) {
          setInstagramToken(null);
          setInstagramReels([]);
          setInstagramStatus((prev) => ({ ...prev, connected: false }));
        }
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setInstagramOauthError(
          errData.error || 'Could not load Reels from your Instagram account.'
        );
        return;
      }
      const data = (await res.json()) as {
        reels?: InstagramReelItem[];
      };
      setInstagramReels(Array.isArray(data.reels) ? data.reels : []);
    } catch {
      setInstagramOauthError('Network error while syncing Instagram Reels.');
    } finally {
      setLoadingInstagramReels(false);
    }
  };

  useEffect(() => {
    if (!authReady || !uid) return;
    void fetchInstagramStatus();
  }, [authReady, uid]);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }

      if (event.data?.type === 'INSTAGRAM_OAUTH_ERROR') {
        setConnectingInstagram(false);
        setInstagramOauthError(
          typeof event.data.error === 'string'
            ? event.data.error
            : 'Instagram authorization did not complete.'
        );
        return;
      }

      if (
        event.data?.type === 'INSTAGRAM_OAUTH_SUCCESS' &&
        typeof event.data.exchangeCode === 'string'
      ) {
        setConnectingInstagram(false);
        setInstagramOauthError(null);
        try {
          const exchangeRes = await fetch('/api/instagram/exchange', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ exchangeCode: event.data.exchangeCode }),
          });
          if (!exchangeRes.ok) {
            setInstagramOauthError(
              'Failed to complete Instagram sign-in session.'
            );
            return;
          }
          const sessionData = (await exchangeRes.json()) as {
            sessionToken: string;
            username: string;
            accountType: string;
          };
          setInstagramToken(sessionData.sessionToken);
          setInstagramStatus((prev) => ({
            ...prev,
            configured: true,
            connected: true,
            username: sessionData.username,
            accountType: sessionData.accountType,
          }));
          await fetchInstagramReels(sessionData.sessionToken);
        } catch {
          setInstagramOauthError('Failed to finalize Instagram connection.');
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const currentMember = useMemo(
    () => members.find((m) => m.uid === uid) || null,
    [members, uid]
  );

  const currentUserName = useMemo(() => {
    if (currentMember?.displayName) return currentMember.displayName;
    if (user) return deriveDisplayName(user);
    return 'Member';
  }, [currentMember, user]);

  const viewCounts = useMemo(() => {
    const mine = posts.filter((p) => p.authorId === uid).length;
    const liked = posts.filter((p) => likedPostIds.has(p.id)).length;
    return {
      all: posts.length,
      mine,
      liked,
    };
  }, [posts, uid, likedPostIds]);

  const totalLikes = useMemo(
    () => posts.reduce((sum, p) => sum + p.likesCount, 0),
    [posts]
  );

  const filteredPosts = useMemo(() => {
    const queryLower = searchQuery.trim().toLowerCase();

    const list = posts.filter((post) => {
      if (activeView === 'mine' && post.authorId !== uid) return false;
      if (activeView === 'liked' && !likedPostIds.has(post.id)) return false;
      if (selectedAuthorId && post.authorId !== selectedAuthorId) return false;

      if (queryLower) {
        const matchesText = post.content.toLowerCase().includes(queryLower);
        const matchesAuthor = post.authorName
          .toLowerCase()
          .includes(queryLower);
        if (!matchesText && !matchesAuthor) return false;
      }

      return true;
    });

    if (sortMode === 'popular') {
      return [...list].sort((a, b) => {
        if (b.likesCount !== a.likesCount) {
          return b.likesCount - a.likesCount;
        }
        return (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0);
      });
    }

    return list;
  }, [
    posts,
    activeView,
    uid,
    likedPostIds,
    selectedAuthorId,
    searchQuery,
    sortMode,
  ]);

  const selectedAuthorName = useMemo(() => {
    if (!selectedAuthorId) return null;
    const fromDir = members.find((m) => m.uid === selectedAuthorId);
    if (fromDir) return fromDir.displayName;
    const fromPost = posts.find((p) => p.authorId === selectedAuthorId);
    return fromPost ? fromPost.authorName : 'Member';
  }, [selectedAuthorId, members, posts]);

  const gkTypeCounts = useMemo(
    () => ({
      All: GK_ENTRIES.length,
      Current: GK_ENTRIES.filter((e) => e.gkType === 'Current').length,
      Static: GK_ENTRIES.filter((e) => e.gkType === 'Static').length,
    }),
    []
  );

  const gkRegionCounts = useMemo(() => {
    const scoped =
      gkType === 'All'
        ? GK_ENTRIES
        : GK_ENTRIES.filter((e) => e.gkType === gkType);
    return {
      All: scoped.length,
      Bangladesh: scoped.filter((e) => e.region === 'Bangladesh').length,
      International: scoped.filter((e) => e.region === 'International').length,
    };
  }, [gkType]);

  const gkSubjectCounts = useMemo(() => {
    const scoped = GK_ENTRIES.filter((e) => {
      if (gkType !== 'All' && e.gkType !== gkType) return false;
      if (gkRegion !== 'All' && e.region !== gkRegion) return false;
      return true;
    });
    const counts = GK_SUBJECTS.reduce(
      (acc, subject) => {
        acc[subject] = 0;
        return acc;
      },
      {} as Record<GKSubject, number>
    );
    scoped.forEach((entry) => {
      counts[entry.subject] = (counts[entry.subject] || 0) + 1;
    });
    return counts;
  }, [gkType, gkRegion]);

  const filteredGkEntries = useMemo(() => {
    const q = gkSearchQuery.trim().toLowerCase();
    return GK_ENTRIES.filter((entry) => {
      if (gkType !== 'All' && entry.gkType !== gkType) return false;
      if (gkRegion !== 'All' && entry.region !== gkRegion) return false;
      if (gkSubject !== 'All' && entry.subject !== gkSubject) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.detail.toLowerCase().includes(q) ||
        entry.subject.toLowerCase().includes(q) ||
        entry.region.toLowerCase().includes(q) ||
        entry.gkType.toLowerCase().includes(q)
      );
    });
  }, [gkType, gkRegion, gkSubject, gkSearchQuery]);

  const handleResetGkFilters = () => {
    setGkType('All');
    setGkRegion('All');
    setGkSubject('All');
    setGkSearchQuery('');
  };

  const filteredCommunityReels = useMemo(() => {
    const q = reelsSearchQuery.trim().toLowerCase();
    if (!q) return communityReels;
    return communityReels.filter(
      (reel) =>
        reel.caption.toLowerCase().includes(q) ||
        reel.authorName.toLowerCase().includes(q) ||
        reel.shortcode.toLowerCase().includes(q)
    );
  }, [communityReels, reelsSearchQuery]);

  const filteredInstagramReels = useMemo(() => {
    const q = reelsSearchQuery.trim().toLowerCase();
    if (!q) return instagramReels;
    return instagramReels.filter(
      (reel) =>
        reel.caption.toLowerCase().includes(q) ||
        reel.username.toLowerCase().includes(q)
    );
  }, [instagramReels, reelsSearchQuery]);

  const handleConnectInstagram = async () => {
    setInstagramOauthError(null);
    setConnectingInstagram(true);
    try {
      const response = await fetch('/api/instagram/auth-url');
      const data = (await response.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
        redirectUri?: string;
      };

      if (!response.ok || !data.url) {
        if (data.redirectUri) {
          setInstagramStatus((prev) => ({
            ...prev,
            redirectUri: data.redirectUri,
          }));
        }
        setInstagramOauthError(
          data.error ||
            'Instagram OAuth is not configured yet. Add INSTAGRAM_CLIENT_ID and INSTAGRAM_CLIENT_SECRET in AI Studio Secrets.'
        );
        setConnectingInstagram(false);
        return;
      }

      const popup = window.open(
        data.url,
        'instagram_oauth_popup',
        'width=600,height=700'
      );
      if (!popup) {
        setConnectingInstagram(false);
        setInstagramOauthError(
          'Browser blocked the Instagram login popup. Please allow popups for this site and try again.'
        );
        return;
      }

      const closeWatcher = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(closeWatcher);
          setConnectingInstagram(false);
        }
      }, 400);
    } catch {
      setConnectingInstagram(false);
      setInstagramOauthError(
        'Unable to start Instagram connection right now. Please try again.'
      );
    }
  };

  const handleDisconnectInstagram = async () => {
    const currentToken = instagramToken;
    setInstagramToken(null);
    setInstagramReels([]);
    setInstagramStatus((prev) => ({
      ...prev,
      connected: false,
      username: undefined,
      accountType: undefined,
    }));
    if (currentToken) {
      await fetch('/api/instagram/disconnect', {
        method: 'POST',
        headers: { Authorization: `Bearer ${currentToken}` },
      }).catch(() => undefined);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in was canceled before completion.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Sign-in popup was blocked by the browser. Allow popups and try again.'
        );
      } else {
        setAuthError('Unable to sign in with Google right now. Please try again.');
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleFocusComposer = () => {
    setActiveSection('feed');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      composerTextareaRef.current?.focus();
    }, 180);
  };

  const handleResetHome = () => {
    setActiveSection('feed');
    setActiveView('all');
    setSelectedAuthorId(null);
    setSearchQuery('');
    setMobileMenuOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen relative z-10 flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[#9A9891]">
          <Loader2 className="w-4 h-4 animate-spin text-[#D99B4E]" />
          <span>Opening Kahaf...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onGoogleSignIn={handleGoogleSignIn}
        errorMessage={authError}
      />
    );
  }

  const handleTopSearchChange = (value: string) => {
    if (activeSection === 'gk') {
      setGkSearchQuery(value);
      if (gkMode !== 'learn' && value.trim().length > 0) {
        setGkMode('learn');
      }
    } else if (activeSection === 'reels') {
      setReelsSearchQuery(value);
    } else {
      setSearchQuery(value);
    }
  };

  const activeTopSearchQuery =
    activeSection === 'gk'
      ? gkSearchQuery
      : activeSection === 'reels'
        ? reelsSearchQuery
        : searchQuery;

  const activeTopSearchPlaceholder =
    activeSection === 'gk'
      ? 'Search GK notes...'
      : activeSection === 'reels'
        ? 'Search reels or creators...'
        : 'Search posts or authors...';

  return (
    <div className="min-h-screen relative z-10 text-[#F2EFE9]">
      <TopBar
        activeSection={activeSection}
        searchQuery={activeTopSearchQuery}
        searchPlaceholder={activeTopSearchPlaceholder}
        onSearchChange={handleTopSearchChange}
        onSelectSection={(section) => {
          setActiveSection(section);
          if (section === 'gk') {
            setGkMode('hub');
          }
          setMobileMenuOpen(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onFocusComposer={handleFocusComposer}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onResetHome={handleResetHome}
      />

      {/* Mobile Navigation & Members Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 lg:hidden bg-black/70 backdrop-blur-sm flex"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-[300px] max-w-[85vw] h-full bg-[#0C0D10] border-r border-white/[0.08] p-5 overflow-y-auto flex flex-col gap-8"
            >
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-semibold text-[#F2EFE9]">
                  Kahaf
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-lg text-[#9A9891] hover:text-[#F2EFE9] hover:bg-white/[0.05] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {activeSection === 'reels' ? (
                <>
                  <ReelsSidebar
                    idPrefix="mobile"
                    currentUserId={user.uid}
                    currentUserName={currentUserName}
                    currentUserBio={currentMember?.bio || ''}
                    selectedSource={reelsSourceFilter}
                    instagramStatus={instagramStatus}
                    instagramReelsCount={filteredInstagramReels.length}
                    communityReelsCount={filteredCommunityReels.length}
                    connectingInstagram={connectingInstagram}
                    loadingInstagramReels={loadingInstagramReels}
                    onSelectSource={(source) => {
                      setReelsSourceFilter(source);
                      setMobileMenuOpen(false);
                    }}
                    onConnectInstagram={handleConnectInstagram}
                    onRefreshInstagramReels={() => void fetchInstagramReels()}
                    onDisconnectInstagram={() => void handleDisconnectInstagram()}
                    onSaveBio={(bio) => updateMemberBio(user.uid, currentUserName, bio)}
                    onSignOut={handleSignOut}
                  />
                  <div className="pt-4 border-t border-white/[0.08]">
                    <ReelsRightPanel
                      instagramStatus={instagramStatus}
                      instagramReels={filteredInstagramReels}
                      communityReels={filteredCommunityReels}
                    />
                  </div>
                </>
              ) : activeSection === 'gk' && gkMode === 'learn' ? (
                <>
                  <GKSidebar
                    idPrefix="mobile"
                    currentUserId={user.uid}
                    currentUserName={currentUserName}
                    currentUserBio={currentMember?.bio || ''}
                    selectedType={gkType}
                    selectedRegion={gkRegion}
                    typeCounts={gkTypeCounts}
                    regionCounts={gkRegionCounts}
                    onSelectType={(type) => {
                      setGkType(type);
                      setMobileMenuOpen(false);
                    }}
                    onSelectRegion={(region) => {
                      setGkRegion(region);
                      setMobileMenuOpen(false);
                    }}
                    onBackToHub={() => {
                      setGkMode('hub');
                      setMobileMenuOpen(false);
                    }}
                    onSaveBio={(bio) => updateMemberBio(user.uid, currentUserName, bio)}
                    onSignOut={handleSignOut}
                  />
                  <div className="pt-4 border-t border-white/[0.08]">
                    <GKRightPanel
                      totalNotes={GK_ENTRIES.length}
                      visibleCount={filteredGkEntries.length}
                      currentCount={gkTypeCounts.Current}
                      staticCount={gkTypeCounts.Static}
                      subjectCounts={gkSubjectCounts}
                      selectedSubject={gkSubject}
                      onSelectSubject={(subject) => {
                        setGkSubject(subject);
                        setMobileMenuOpen(false);
                      }}
                    />
                  </div>
                </>
              ) : (
                <>
                  <LeftSidebar
                    currentUserId={user.uid}
                    currentUserName={currentUserName}
                    currentUserBio={currentMember?.bio || ''}
                    activeView={activeView}
                    viewCounts={viewCounts}
                    onSelectView={(view) => {
                      setActiveSection('feed');
                      setActiveView(view);
                      setMobileMenuOpen(false);
                    }}
                    onSaveBio={(bio) => updateMemberBio(user.uid, currentUserName, bio)}
                    onSignOut={handleSignOut}
                  />
                  <div className="pt-4 border-t border-white/[0.08]">
                    <RightPanel
                      totalPosts={posts.length}
                      totalLikes={totalLikes}
                      members={members}
                      selectedAuthorId={selectedAuthorId}
                      onSelectAuthor={(authorId) => {
                        setActiveSection('feed');
                        setSelectedAuthorId(authorId);
                        setMobileMenuOpen(false);
                      }}
                    />
                  </div>
                </>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div
        className={`max-w-[1380px] mx-auto px-4 sm:px-6 ${
          activeSection === 'reels'
            ? 'h-[calc(100vh-56px)] overflow-hidden py-2 lg:py-3'
            : 'py-6 lg:py-8'
        }`}
      >
        {activeSection === 'gk' && gkMode !== 'learn' ? (
          <AnimatePresence mode="wait">
            {gkMode === 'hub' && (
              <GKHub
                key="gk-hub"
                totalNotes={GK_ENTRIES.length}
                totalQuestions={GK_QUESTIONS.length}
                onSelectMode={(mode) => {
                  setGkMode(mode);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}
            {gkMode === 'practice' && (
              <GKPractice
                key="gk-practice"
                onBackToHub={() => setGkMode('hub')}
                onSwitchToLearn={() => setGkMode('learn')}
              />
            )}
            {gkMode === 'play' && (
              <GKPlayOnline
                key="gk-play"
                onBackToHub={() => setGkMode('hub')}
                onSwitchToLearn={() => setGkMode('learn')}
              />
            )}
          </AnimatePresence>
        ) : (
        <div
          className={`flex items-start gap-8 ${
            activeSection === 'reels' ? 'h-full' : ''
          }`}
        >
          {/* Left Menu */}
          <aside className="hidden lg:block w-[264px] shrink-0 sticky top-[88px] max-h-[calc(100vh-112px)] overflow-y-auto pr-1">
            <AnimatePresence mode="wait">
              {activeSection === 'reels' ? (
                <motion.div
                  key="reels-sidebar"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  <ReelsSidebar
                    currentUserId={user.uid}
                    currentUserName={currentUserName}
                    currentUserBio={currentMember?.bio || ''}
                    selectedSource={reelsSourceFilter}
                    instagramStatus={instagramStatus}
                    instagramReelsCount={filteredInstagramReels.length}
                    communityReelsCount={filteredCommunityReels.length}
                    connectingInstagram={connectingInstagram}
                    loadingInstagramReels={loadingInstagramReels}
                    onSelectSource={setReelsSourceFilter}
                    onConnectInstagram={handleConnectInstagram}
                    onRefreshInstagramReels={() => void fetchInstagramReels()}
                    onDisconnectInstagram={() => void handleDisconnectInstagram()}
                    onSaveBio={(bio) => updateMemberBio(user.uid, currentUserName, bio)}
                    onSignOut={handleSignOut}
                  />
                </motion.div>
              ) : activeSection === 'gk' ? (
                <motion.div
                  key="gk-sidebar"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  <GKSidebar
                    currentUserId={user.uid}
                    currentUserName={currentUserName}
                    currentUserBio={currentMember?.bio || ''}
                    selectedType={gkType}
                    selectedRegion={gkRegion}
                    typeCounts={gkTypeCounts}
                    regionCounts={gkRegionCounts}
                    onSelectType={setGkType}
                    onSelectRegion={setGkRegion}
                    onBackToHub={() => setGkMode('hub')}
                    onSaveBio={(bio) => updateMemberBio(user.uid, currentUserName, bio)}
                    onSignOut={handleSignOut}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="feed-sidebar"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  <LeftSidebar
                    currentUserId={user.uid}
                    currentUserName={currentUserName}
                    currentUserBio={currentMember?.bio || ''}
                    activeView={activeView}
                    viewCounts={viewCounts}
                    onSelectView={(view) => {
                      setActiveSection('feed');
                      setActiveView(view);
                    }}
                    onSaveBio={(bio) => updateMemberBio(user.uid, currentUserName, bio)}
                    onSignOut={handleSignOut}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </aside>

          {/* Center Viewport: Feed, GK Learn, or Reels */}
          <main
            className={`flex-1 min-w-0 mx-auto w-full ${
              activeSection === 'reels'
                ? 'h-full max-w-[920px]'
                : 'max-w-[680px]'
            }`}
          >
            <AnimatePresence mode="wait">
              {activeSection === 'reels' ? (
                <ReelsPage
                  key="reels-page"
                  currentUserId={user.uid}
                  currentUserName={currentUserName}
                  selectedSource={reelsSourceFilter}
                  searchQuery={reelsSearchQuery}
                  instagramStatus={instagramStatus}
                  instagramReels={filteredInstagramReels}
                  communityReels={filteredCommunityReels}
                  reelsLoading={reelsLoading}
                  oauthError={instagramOauthError}
                  onSearchChange={setReelsSearchQuery}
                  onShareReel={({ rawUrl, caption }) =>
                    createReel({
                      authorId: user.uid,
                      authorName: currentUserName,
                      rawUrl,
                      caption,
                    }).then(() => undefined)
                  }
                  onUploadReel={async (file) => {
                    const idToken = await user.getIdToken();
                    const uploaded = await uploadLocalReelVideo({
                      file,
                      idToken,
                    });
                    await createUploadedReel({
                      authorId: user.uid,
                      authorName: currentUserName,
                      videoPath: uploaded.videoPath,
                      mediaId: uploaded.mediaId,
                      caption: '',
                    });
                  }}
                  onDeleteReel={async (reelId, reelUrl) => {
                    const idToken = await user.getIdToken().catch(() => undefined);
                    await deleteReel(reelId, reelUrl, idToken);
                  }}
                  onDismissOauthError={() => setInstagramOauthError(null)}
                />
              ) : activeSection === 'gk' ? (
                <GKPage
                  key="gk-page"
                  entries={filteredGkEntries}
                  selectedType={gkType}
                  selectedRegion={gkRegion}
                  selectedSubject={gkSubject}
                  searchQuery={gkSearchQuery}
                  onSearchChange={setGkSearchQuery}
                  onResetFilters={handleResetGkFilters}
                  onOpenMobileFilters={() => setMobileMenuOpen(true)}
                  onBackToHub={() => setGkMode('hub')}
                />
              ) : (
                <motion.div
                  key="feed-page"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-5"
                >
            <PostComposer
              currentUserId={user.uid}
              currentUserName={currentUserName}
              textareaRef={composerTextareaRef}
              onCreatePost={async ({ content, file }) => {
                let mediaUrl: string | undefined;
                let mediaType: FeedMediaType | undefined;
                if (file) {
                  const idToken = await user.getIdToken();
                  const uploaded = await uploadFeedMedia({ file, idToken });
                  mediaUrl = uploaded.mediaPath;
                  mediaType = uploaded.mediaType;
                }
                await createPost({
                  authorId: user.uid,
                  authorName: currentUserName,
                  content,
                  mediaUrl,
                  mediaType,
                });
              }}
            />

            {/* Facebook-style Stories Strip right below composer & above posts */}
            <StoriesStrip
              stories={stories}
              currentUserId={user.uid}
              currentUserName={currentUserName}
              onCreateStory={async ({ file, caption }) => {
                const idToken = await user.getIdToken();
                const uploaded = await uploadFeedMedia({ file, idToken });
                await createStory({
                  authorId: user.uid,
                  authorName: currentUserName,
                  mediaUrl: uploaded.mediaPath,
                  mediaType: uploaded.mediaType,
                  caption,
                });
              }}
              onDeleteStory={async (storyId, mediaUrl) => {
                const idToken = await user.getIdToken().catch(() => undefined);
                await deleteStory(storyId, mediaUrl, idToken);
              }}
            />

            {/* Mobile Search (<sm) & Sort Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="relative flex-1 sm:hidden">
                <Search className="w-4 h-4 text-[#706E68] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search posts or authors..."
                  className="w-full bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-lg pl-10 pr-4 py-2 text-sm text-[#F2EFE9] placeholder:text-[#706E68] focus:outline-none focus:border-[#D99B4E]/50 transition-colors"
                />
              </div>

              <p className="hidden sm:block text-xs text-[#9A9891]">
                {filteredPosts.length}{' '}
                {filteredPosts.length === 1 ? 'post' : 'posts'} in stream
              </p>

              <div
                role="group"
                aria-label="Sort posts"
                className="inline-flex items-center p-1 bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-lg self-start sm:self-auto shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setSortMode('latest')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    sortMode === 'latest'
                      ? 'bg-[#191C22] text-[#F2EFE9]'
                      : 'text-[#9A9891] hover:text-[#F2EFE9]'
                  }`}
                >
                  Latest
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode('popular')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    sortMode === 'popular'
                      ? 'bg-[#191C22] text-[#F2EFE9]'
                      : 'text-[#9A9891] hover:text-[#F2EFE9]'
                  }`}
                >
                  Most Liked
                </button>
              </div>
            </div>

            {/* Active Filter Indicator */}
            {(selectedAuthorId || activeView !== 'all') && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#9A9891]">
                <div className="flex flex-wrap items-center gap-2">
                  <span>Showing:</span>
                  <span className="text-[#F2EFE9] font-medium">
                    {activeView === 'mine'
                      ? 'My Posts'
                      : activeView === 'liked'
                        ? 'Liked Posts'
                        : 'All Feed'}
                  </span>
                  {selectedAuthorName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#F0C285] font-medium">
                        By {selectedAuthorName}
                      </span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleResetHome}
                  className="text-[#D99B4E] hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            )}

            {/* Feed Stream */}
            {postsLoading ? (
              <div className="space-y-4">
                {[0, 1, 2].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-6 space-y-4 animate-pulse"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-white/[0.06]" />
                      <div className="space-y-2 flex-1">
                        <div className="h-3.5 w-32 bg-white/[0.06] rounded" />
                        <div className="h-3 w-20 bg-white/[0.04] rounded" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="h-3.5 w-full bg-white/[0.05] rounded" />
                      <div className="h-3.5 w-4/5 bg-white/[0.05] rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredPosts.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-[#13151A]/85 backdrop-blur-md border border-white/[0.08] rounded-xl p-10 text-center space-y-3"
              >
                <p className="font-display text-lg font-medium text-[#F2EFE9]">
                  {posts.length === 0
                    ? 'Be the first to open the conversation'
                    : 'No matching posts found'}
                </p>
                <p className="text-sm text-[#9A9891] max-w-sm mx-auto leading-relaxed">
                  {posts.length === 0
                    ? 'Share a thought, photo, or video above so everyone in Kahaf can read and respond.'
                    : 'Try clearing your active filters or search query to see the full community feed.'}
                </p>
                {posts.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleResetHome}
                    className="mt-2 inline-flex items-center px-4 py-2 rounded-lg bg-[#191C22] border border-white/[0.08] text-xs font-medium text-[#F2EFE9] hover:border-[#D99B4E]/50 transition-colors cursor-pointer"
                  >
                    Reset filters
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFocusComposer}
                    className="mt-2 inline-flex items-center px-4 py-2 rounded-lg bg-[#D99B4E] text-[#0C0D10] text-xs font-semibold hover:bg-[#E5A95E] transition-colors cursor-pointer"
                  >
                    Write first post
                  </button>
                )}
              </motion.div>
            ) : (
              <div className="space-y-4">
                <AnimatePresence mode="popLayout" initial={false}>
                  {filteredPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      currentUserId={user.uid}
                      currentUserName={currentUserName}
                      isLiked={likedPostIds.has(post.id)}
                      onToggleLike={(postId, currentlyLiked) =>
                        togglePostLike({
                          postId,
                          userId: user.uid,
                          currentlyLiked,
                        })
                      }
                      onDeletePost={async (postId, mediaUrl) => {
                        const idToken = await user
                          .getIdToken()
                          .catch(() => undefined);
                        await deletePost(postId, mediaUrl, idToken);
                      }}
                      onUpdatePost={updatePost}
                      onFilterByAuthor={(authorId) =>
                        setSelectedAuthorId((prev) =>
                          prev === authorId ? null : authorId
                        )
                      }
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          {/* Right Panel */}
          <aside className="hidden xl:block w-[300px] shrink-0 sticky top-[88px] max-h-[calc(100vh-112px)] overflow-y-auto pr-1">
            <AnimatePresence mode="wait">
              {activeSection === 'reels' ? (
                <motion.div
                  key="reels-right-panel"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  <ReelsRightPanel
                    instagramStatus={instagramStatus}
                    instagramReels={filteredInstagramReels}
                    communityReels={filteredCommunityReels}
                  />
                </motion.div>
              ) : activeSection === 'gk' ? (
                <motion.div
                  key="gk-right-panel"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  <GKRightPanel
                    totalNotes={GK_ENTRIES.length}
                    visibleCount={filteredGkEntries.length}
                    currentCount={gkTypeCounts.Current}
                    staticCount={gkTypeCounts.Static}
                    subjectCounts={gkSubjectCounts}
                    selectedSubject={gkSubject}
                    onSelectSubject={setGkSubject}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="feed-right-panel"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                >
                  <RightPanel
                    totalPosts={posts.length}
                    totalLikes={totalLikes}
                    members={members}
                    selectedAuthorId={selectedAuthorId}
                    onSelectAuthor={(authorId) => {
                      setActiveSection('feed');
                      setSelectedAuthorId(authorId);
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </aside>
        </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#0C0D10]"
      >
        <img
          src="/assets/aistudio/851365713_1455039066730444_5451048145525577891_n_42b5cd64.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-[0.22]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0C0D10]/65 via-[#0C0D10]/45 to-[#0C0D10]/80" />
      </div>
      <KahafApp />
    </ErrorBoundary>
  );
}
