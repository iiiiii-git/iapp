import React, { useState, useEffect } from 'react';
import { fetchCloudAssetDataUrl } from '../services/cloudService';

interface CloudImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  apiUrl: string;
  token: string;
}

const resolvedImageMemoryCache = new Map<string, string>();

function extractAssetPath(src: string | undefined, apiUrl: string): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  const base = apiUrl.trim().replace(/\/+$/, '');

  if (base && trimmed.startsWith(`${base}/assets/`)) {
    return trimmed.slice(`${base}/assets/`.length);
  }
  if (trimmed.startsWith('/assets/')) {
    return trimmed.slice('/assets/'.length);
  }
  if (trimmed.startsWith('assets/')) {
    return trimmed.slice('assets/'.length);
  }
  return null;
}

export const CloudImage: React.FC<CloudImageProps> = ({
  src,
  alt,
  apiUrl,
  token,
  className,
  ...rest
}) => {
  const assetPath = extractAssetPath(src, apiUrl);
  const cacheKey = assetPath ? `${apiUrl}|${assetPath}` : '';

  const [resolvedSrc, setResolvedSrc] = useState<string>(() => {
    if (!assetPath) return src || '';
    return resolvedImageMemoryCache.get(cacheKey) || '';
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!assetPath) {
      setResolvedSrc(src || '');
      setErrorMsg(null);
      return;
    }

    const memHit = resolvedImageMemoryCache.get(cacheKey);
    if (memHit) {
      setResolvedSrc(memHit);
      setErrorMsg(null);
      return;
    }

    let cancelled = false;
    setErrorMsg(null);

    fetchCloudAssetDataUrl(apiUrl, token, assetPath)
      .then((dataUrl) => {
        if (cancelled) return;
        resolvedImageMemoryCache.set(cacheKey, dataUrl);
        setResolvedSrc(dataUrl);
      })
      .catch((err) => {
        if (cancelled) return;
        console.log('LOG_CLOUD_IMAGE_FETCH_ERROR', err);
        setErrorMsg(String(err));
      });

    return () => {
      cancelled = true;
    };
  }, [assetPath, cacheKey, src, apiUrl, token]);

  if (assetPath && errorMsg) {
    return (
      <span className="cloud-image-fallback">
        Image indisponible : {alt || assetPath}
      </span>
    );
  }

  if (assetPath && !resolvedSrc) {
    return (
      <span className="cloud-image-loading">
        Chargement de l'image {alt || assetPath}...
      </span>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt || ''}
      className={className ? `cloud-markdown-img ${className}` : 'cloud-markdown-img'}
      {...rest}
    />
  );
};
