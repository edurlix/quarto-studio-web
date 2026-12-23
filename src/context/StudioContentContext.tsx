import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ImageSourcePropType } from 'react-native';
import {
  buildDefaultContent,
  fetchDynamicStudioContent,
  type DynamicStudioContent,
} from '@/src/services/studioContentService';

interface StudioContentContextValue extends DynamicStudioContent {
  loadingContent: boolean;
  refreshContent: () => Promise<void>;
  getSlotImageSource: (
    slotKey: string,
    fallback: ImageSourcePropType
  ) => ImageSourcePropType;
}

const StudioContentContext = createContext<StudioContentContextValue>({
  ...buildDefaultContent(),
  loadingContent: false,
  refreshContent: async () => {},
  getSlotImageSource: (_slotKey, fallback) => fallback,
});

export function StudioContentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [content, setContent] = useState<DynamicStudioContent>(
    buildDefaultContent
  );
  const [loadingContent, setLoadingContent] = useState(true);

  const refreshContent = useCallback(async () => {
    setLoadingContent(true);
    try {
      const next = await fetchDynamicStudioContent();
      setContent(next);
    } finally {
      setLoadingContent(false);
    }
  }, []);

  useEffect(() => {
    refreshContent();
  }, [refreshContent]);

  const getSlotImageSource = useCallback(
    (slotKey: string, fallback: ImageSourcePropType): ImageSourcePropType => {
      const row = content.siteImages[slotKey];
      if (row && row.active && row.image_url.trim()) {
        return { uri: row.image_url.trim() };
      }
      return fallback;
    },
    [content.siteImages]
  );

  const value = useMemo<StudioContentContextValue>(
    () => ({
      ...content,
      loadingContent,
      refreshContent,
      getSlotImageSource,
    }),
    [content, loadingContent, refreshContent, getSlotImageSource]
  );

  return (
    <StudioContentContext.Provider value={value}>
      {children}
    </StudioContentContext.Provider>
  );
}

export function useStudioContent() {
  return useContext(StudioContentContext);
}
