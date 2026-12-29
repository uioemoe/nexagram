import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { PostCard } from '../components/post/PostCard';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';
import { getPostById } from '../services/postService';
import { useAuthStore } from '../store/useAuthStore';

export default function PostDetailPage() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getPostById(postId, user?.id)
      .then(setPost)
      .catch(() => setPost(null))
      .finally(() => setLoading(false));
  }, [postId, user?.id]);

  return (
    <div className="max-w-[600px] mx-auto px-3 sm:px-4 py-4 md:py-6 space-y-4">
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-7 h-7 animate-spin text-zinc-400" />
        </div>
      ) : !post ? (
        <EmptyState
          title="Post not available"
          description="This post may have been deleted or belongs to a private account you don't follow."
          action={<Button onClick={() => navigate('/')}>Go home</Button>}
        />
      ) : (
        <PostCard
          post={post}
          onUpdate={setPost}
          onDelete={() => navigate(-1)}
        />
      )}
    </div>
  );
}
