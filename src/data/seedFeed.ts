import type { FeedPost } from '@/lib/feed';

const h = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3_600_000).toISOString();

/** Demo posts for the local feed before the backend is connected. Remove at launch. */
export const SEED_POSTS: FeedPost[] = [
  {
    id: 'seed_1',
    author: { id: 'u_maya', name: 'Maya R.', handle: 'mayaresets', color: '#FF8FB1' },
    createdAt: h(3),
    caption: 'Week 12 check-in. Protein at every meal has been the game changer for me. Energy is back and the scale finally moved past my plateau.',
    weightChangeKg: -9.1,
    weeks: 12,
    streak: 34,
    milestone: '20 lb down',
    likes: 128,
    comments: 14,
    likedByMe: false,
  },
  {
    id: 'seed_2',
    author: { id: 'u_jordan', name: 'Jordan K.', handle: 'jk_lifts', color: '#4CC9F0' },
    createdAt: h(9),
    caption: 'Shoulder finally feels normal pressing overhead again. Logging everything in here so I can show my PT the timeline.',
    weeks: 6,
    streak: 21,
    likes: 46,
    comments: 5,
    likedByMe: true,
  },
  {
    id: 'seed_3',
    author: { id: 'u_dev', name: 'Dev P.', handle: 'devonprotocol', color: '#FFC65C' },
    createdAt: h(20),
    caption: 'First month done. Side effects were rough in week one, mostly gone now. Smaller meals + water helped a ton.',
    weightChangeKg: -4.3,
    weeks: 4,
    streak: 28,
    milestone: '4 weeks in',
    likes: 87,
    comments: 22,
    likedByMe: false,
  },
  {
    id: 'seed_4',
    author: { id: 'u_sam', name: 'Sam T.', handle: 'samtracks', color: '#9C8CFF' },
    createdAt: h(40),
    caption: '100 day streak of not missing a single dose. Reminders + the widget keep me honest.',
    streak: 100,
    milestone: '100-day streak',
    likes: 203,
    comments: 31,
    likedByMe: false,
  },
];
