import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center space-y-4">
      <h1 className="text-6xl font-extrabold nexa-gradient-text">404</h1>
      <h2 className="text-xl font-bold">Page not found</h2>
      <p className="text-sm text-zinc-500 max-w-xs">
        The page you&apos;re looking for may have been moved or doesn&apos;t exist.
      </p>
      <Link to="/">
        <Button>Back to Nexagram</Button>
      </Link>
    </div>
  );
}
