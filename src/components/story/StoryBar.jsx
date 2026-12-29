import { useEffect, useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { StoryBarSkeleton } from '../ui/Skeleton';
import { CreateStoryModal } from './CreateStoryModal';
import { StoryViewerModal } from './StoryViewerModal';
import { getActiveStoryGroups } from '../../services/storyService';
import { useAuthStore } from '../../store/useAuthStore';

export function StoryBar() {
  const { user, profile } = useAuthStore();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(null);

  const loadStories = useCallback(async () => {
    try {
      const data = await getActiveStoryGroups(user?.id);
      setGroups(data);
    } catch (err) {
      console.error('Could not load stories:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  const myGroupIndex = groups.findIndex((g) => g.user.id === user?.id);

  if (loading) return <StoryBarSkeleton />;

  return (
    <>
      <div className="bg-white dark:bg-[#0f0f13] border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl px-3 py-3 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-4 min-w-max">
          {/* Your story button */}
          <button
            onClick={() => (myGroupIndex >= 0 ? setViewerIndex(myGroupIndex) : setCreateOpen(true))}
            className="flex flex-col items-center gap-1.5 w-[68px] shrink-0 group cursor-pointer"
          >
            <div className="relative">
              <Avatar
                src={profile?.avatar_url}
                name={profile?.full_name || profile?.username || 'You'}
                size="lg"
                ring={myGroupIndex >= 0 ? (groups[myGroupIndex].hasUnseen ? 'unseen' : 'seen') : null}
              />
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  setCreateOpen(true);
                }}
                className="absolute bottom-0 right-0 w-5 h-5 rounded-full nexa-gradient text-white flex items-center justify-center ring-2 ring-white dark:ring-[#0f0f13] group-hover:scale-110 transition-transform"
                title="Add story"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
              </span>
            </div>
            <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400 truncate w-full text-center">
              Your story
            </span>
          </button>

          {/* Other users' stories */}
          {groups.map((group, idx) => {
            if (group.user.id === user?.id) return null;
            return (
              <button
                key={group.user.id}
                onClick={() => setViewerIndex(idx)}
                className="flex flex-col items-center gap-1.5 w-[68px] shrink-0 group cursor-pointer"
              >
                <Avatar
                  src={group.user.avatar_url}
                  name={group.user.full_name || group.user.username}
                  size="lg"
                  ring={group.hasUnseen ? 'unseen' : 'seen'}
                />
                <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300 truncate w-full text-center">
                  {group.user.username}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <CreateStoryModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={loadStories}
      />

      {viewerIndex !== null && (
        <StoryViewerModal
          groups={groups}
          initialGroupIndex={viewerIndex}
          onClose={() => {
            setViewerIndex(null);
            loadStories();
          }}
          onDeleted={loadStories}
        />
      )}
    </>
  );
}
