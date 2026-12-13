import React, { useEffect, useState } from 'react';
import { Film, Image as ImageIcon } from 'lucide-react';
import { getEmbeddableVideoUrl, loadLocalVideoObjectUrl } from '../utils/media';

interface SafeMediaImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export const SafeMediaImage: React.FC<SafeMediaImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageIcon className="w-7 h-7 mb-2 opacity-60" />
        <span className="text-xs font-medium line-clamp-2 max-w-[180px]">
          {fallbackTitle || alt || 'Kỷ Yếu Lớp 10A2'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
};

interface SafeVideoPlayerProps {
  mediaUrl: string;
  posterUrl?: string;
  title: string;
}

export const SafeVideoPlayer: React.FC<SafeVideoPlayerProps> = ({
  mediaUrl,
  posterUrl,
  title,
}) => {
  const resolved = getEmbeddableVideoUrl(mediaUrl);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [loadingLocal, setLoadingLocal] = useState(resolved.kind === 'local');

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (resolved.kind === 'local') {
      setLoadingLocal(true);
      loadLocalVideoObjectUrl(resolved.src).then((objUrl) => {
        if (!active) {
          if (objUrl) URL.revokeObjectURL(objUrl);
          return;
        }
        createdUrl = objUrl;
        setLocalUrl(objUrl);
        setLoadingLocal(false);
      });
    } else {
      setLocalUrl(null);
      setLoadingLocal(false);
    }

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [resolved.kind, resolved.src]);

  if (resolved.kind === 'youtube' || resolved.kind === 'vimeo') {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
        <iframe
          src={resolved.src}
          title={title}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  if (resolved.kind === 'local') {
    if (loadingLocal) {
      return (
        <div className="aspect-video w-full rounded-xl bg-zinc-900 text-zinc-300 flex items-center justify-center text-sm">
          Đang tải video lưu trữ ngoại tuyến...
        </div>
      );
    }
    if (!localUrl) {
      return (
        <div className="aspect-video w-full rounded-xl bg-zinc-900 text-zinc-300 flex flex-col items-center justify-center p-6 text-center gap-2">
          <Film className="w-8 h-8 opacity-60" />
          <p className="text-sm font-medium">Video được lưu cục bộ trên thiết bị đã đăng tải.</p>
          <p className="text-xs text-zinc-400">Ảnh thu nhỏ và thông tin kỷ niệm vẫn được đồng bộ đầy đủ.</p>
        </div>
      );
    }
    return (
      <video
        src={localUrl}
        poster={posterUrl || undefined}
        controls
        playsInline
        className="w-full max-h-[68vh] rounded-xl bg-black"
      />
    );
  }

  return (
    <video
      src={resolved.src}
      poster={posterUrl || undefined}
      controls
      playsInline
      className="w-full max-h-[68vh] rounded-xl bg-black"
    />
  );
};
