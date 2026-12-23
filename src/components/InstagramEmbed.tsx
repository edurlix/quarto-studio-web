import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { STUDIO_INFO, STUDIO_PHOTOS } from '@/src/data/studioData';
import {
  fetchInstagramFeed,
  type InstagramPost,
} from '@/src/services/instagramService';
import { Theme } from '@/src/theme/theme';

const LOGO_NAVY = require('../../assets/images/brand/logo-navy.png');
const LOGO_WHITE = require('../../assets/images/brand/logo-white.png');

type MiniTab = 'posts' | 'reels';

interface InstagramEmbedProps {
  compact?: boolean;
}

export function InstagramEmbed({ compact = false }: InstagramEmbedProps) {
  const [activeTab, setActiveTab] = useState<MiniTab>('posts');
  const [livePosts, setLivePosts] = useState<InstagramPost[]>([]);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let mounted = true;
    fetchInstagramFeed(12).then((res) => {
      if (mounted && res.source === 'supabase' && res.posts.length > 0) {
        setLivePosts(res.posts);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const openUrl = (url: string) => {
    Linking.openURL(url);
  };

  const openProfile = () => {
    openUrl(STUDIO_INFO.instagramUrl);
  };

  const hasLiveFeed = livePosts.length > 0;

  const reelsPosts = useMemo(
    () =>
      livePosts.filter(
        (p) => p.mediaProductType === 'REELS' || p.mediaType === 'VIDEO'
      ),
    [livePosts]
  );

  const visibleLivePosts = useMemo(() => {
    const source = activeTab === 'reels' ? reelsPosts : livePosts;
    return source.slice(0, 6);
  }, [activeTab, livePosts, reelsPosts]);

  const tileHeight = compact ? 116 : 168;

  const renderLiveMosaic = (posts: InstagramPost[]) => (
    <View style={styles.mosaic}>
      {posts.map((post, idx) => {
        const useFallbackImg = Boolean(failedIds[post.id]);
        const fallbackPhoto = STUDIO_PHOTOS[idx % STUDIO_PHOTOS.length];
        const isReel =
          post.mediaProductType === 'REELS' || post.mediaType === 'VIDEO';
        const isCarousel = post.mediaType === 'CAROUSEL_ALBUM';

        return (
          <Pressable
            key={post.id}
            onPress={() => openUrl(post.permalink)}
            style={({ pressed }) => [
              styles.tileWrap,
              { height: tileHeight },
              pressed && { opacity: 0.86 },
            ]}
          >
            <Image
              source={
                useFallbackImg ? fallbackPhoto.source : { uri: post.imageUrl }
              }
              onError={() =>
                setFailedIds((prev) =>
                  prev[post.id] ? prev : { ...prev, [post.id]: true }
                )
              }
              style={styles.tileImg}
              resizeMode="cover"
            />
            {(isReel || isCarousel) && (
              <View style={styles.mediaBadge}>
                <Ionicons
                  name={isReel ? 'play' : 'copy-outline'}
                  size={11}
                  color={Theme.colors.white}
                />
              </View>
            )}
          </Pressable>
        );
      })}

      {/* Completar la cuadricula si hay menos de 6 publicaciones */}
      {posts.length < 6 && (
        <Pressable
          onPress={openProfile}
          style={({ pressed }) => [
            styles.tileWrap,
            styles.moreTile,
            { height: tileHeight },
            pressed && { opacity: 0.88 },
          ]}
        >
          <Image
            source={LOGO_WHITE}
            style={styles.moreLogo}
            resizeMode="contain"
          />
          <Text style={styles.moreLabel}>Ver más ↗</Text>
        </Pressable>
      )}
    </View>
  );

  const renderFallbackMosaic = () => (
    <View style={styles.mosaic}>
      {STUDIO_PHOTOS.map((photo) => (
        <Pressable
          key={photo.id}
          onPress={openProfile}
          style={({ pressed }) => [
            styles.tileWrap,
            { height: tileHeight },
            pressed && { opacity: 0.86 },
          ]}
        >
          <Image
            source={photo.source}
            style={styles.tileImg}
            resizeMode="cover"
          />
        </Pressable>
      ))}

      {/* 6to cuadro de marca completando el mosaico 3x2 */}
      <Pressable
        onPress={openProfile}
        style={({ pressed }) => [
          styles.tileWrap,
          styles.moreTile,
          { height: tileHeight },
          pressed && { opacity: 0.88 },
        ]}
      >
        <Image
          source={LOGO_WHITE}
          style={styles.moreLogo}
          resizeMode="contain"
        />
        <Text style={styles.moreLabel}>Ver más ↗</Text>
      </Pressable>
    </View>
  );

  const renderReelsEmpty = () => (
    <Pressable
      onPress={() => openUrl(`${STUDIO_INFO.instagramUrl}reels/`)}
      style={({ pressed }) => [
        styles.reelsEmpty,
        { minHeight: tileHeight * 2 },
        pressed && { opacity: 0.88 },
      ]}
    >
      <View style={styles.reelsIconWrap}>
        <Ionicons name="film-outline" size={22} color={Theme.colors.navy} />
      </View>
      <Text style={styles.reelsTitle}>Reels de @elquartostudio</Text>
      <Text style={styles.reelsSub}>
        Detrás de cámaras, clips de podcasts y sesiones del estudio directo en
        Instagram.
      </Text>
      <Text style={styles.reelsCta}>Abrir Reels en Instagram ↗</Text>
    </Pressable>
  );

  return (
    <View style={styles.window}>
      {/* Cabecera de perfil (mini ventana de Instagram) */}
      <View style={styles.profileBar}>
        <Pressable onPress={openProfile} style={styles.profileLeft}>
          <View style={styles.avatarOuter}>
            <View style={styles.avatarInner}>
              <Image
                source={LOGO_NAVY}
                style={styles.avatarLogo}
                resizeMode="contain"
              />
            </View>
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.handle} numberOfLines={1}>
              elquartostudio
            </Text>
            <Text style={styles.bioLine} numberOfLines={1}>
              Renta de estudio · Podcast · Audiovisual
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={openProfile}
          style={({ pressed }) => [
            styles.followBtn,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text style={styles.followBtnText}>Seguir</Text>
        </Pressable>
      </View>

      {/* Barra de pestañas interactiva */}
      <View style={styles.tabStrip}>
        <Pressable
          onPress={() => setActiveTab('posts')}
          style={[
            styles.tabItem,
            activeTab === 'posts' && styles.tabItemActive,
          ]}
        >
          <Ionicons
            name="grid-outline"
            size={14}
            color={
              activeTab === 'posts' ? Theme.colors.navy : Theme.colors.textMuted
            }
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'posts' && styles.tabLabelActive,
            ]}
          >
            PUBLICACIONES
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('reels')}
          style={[
            styles.tabItem,
            activeTab === 'reels' && styles.tabItemActive,
          ]}
        >
          <Ionicons
            name="film-outline"
            size={14}
            color={
              activeTab === 'reels' ? Theme.colors.navy : Theme.colors.textMuted
            }
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'reels' && styles.tabLabelActive,
            ]}
          >
            REELS
          </Text>
        </Pressable>
      </View>

      {/* Contenido de la pestaña activa */}
      {hasLiveFeed
        ? visibleLivePosts.length > 0
          ? renderLiveMosaic(visibleLivePosts)
          : renderReelsEmpty()
        : activeTab === 'reels'
        ? renderReelsEmpty()
        : renderFallbackMosaic()}

      {/* Barra inferior */}
      <Pressable
        onPress={openProfile}
        style={({ pressed }) => [
          styles.footerBar,
          pressed && { backgroundColor: Theme.colors.surface },
        ]}
      >
        <Ionicons
          name="logo-instagram"
          size={15}
          color={Theme.colors.navy}
        />
        <Text style={styles.footerText}>
          Ver perfil completo en Instagram
        </Text>
        <Text style={styles.footerArrow}>↗</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  window: {
    width: '100%',
    backgroundColor: Theme.colors.white,
    borderRadius: Theme.radius.md,
    borderWidth: 1,
    borderColor: Theme.colors.hairline,
    overflow: 'hidden',
  },
  profileBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 14,
  },
  profileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatarOuter: {
    width: 44,
    height: 44,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: Theme.colors.pink,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: 99,
    backgroundColor: Theme.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLogo: {
    width: 24,
    height: 17,
  },
  handle: {
    fontFamily: Theme.fonts.bodySemi,
    fontSize: 14,
    color: Theme.colors.navy,
  },
  bioLine: {
    fontFamily: Theme.fonts.body,
    fontSize: 12,
    color: Theme.colors.textMuted,
    marginTop: 2,
  },
  followBtn: {
    backgroundColor: Theme.colors.navy,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Theme.radius.xs,
  },
  followBtnText: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.5,
    color: Theme.colors.white,
  },
  tabStrip: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Theme.colors.hairline,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabItemActive: {
    borderBottomColor: Theme.colors.navy,
  },
  tabLabel: {
    fontFamily: Theme.fonts.mono,
    fontSize: 10,
    letterSpacing: 0.8,
    color: Theme.colors.textMuted,
  },
  tabLabelActive: {
    fontFamily: Theme.fonts.monoBold,
    color: Theme.colors.navy,
  },
  mosaic: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: Theme.colors.white,
  },
  tileWrap: {
    width: '33.3333%',
    padding: 1,
    position: 'relative',
  },
  tileImg: {
    width: '100%',
    height: '100%',
    backgroundColor: Theme.colors.surface,
  },
  mediaBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 99,
    backgroundColor: 'rgba(22, 20, 85, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreTile: {
    backgroundColor: Theme.colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: Theme.colors.white,
  },
  moreLogo: {
    width: 34,
    height: 24,
  },
  moreLabel: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.5,
    color: Theme.colors.yellow,
  },
  reelsEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 36,
    gap: 10,
    backgroundColor: Theme.colors.surface,
  },
  reelsIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 99,
    backgroundColor: Theme.colors.white,
    borderWidth: 1,
    borderColor: Theme.colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  reelsTitle: {
    fontFamily: Theme.fonts.display,
    fontSize: 15,
    color: Theme.colors.navy,
    textAlign: 'center',
  },
  reelsSub: {
    fontFamily: Theme.fonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: Theme.colors.textMuted,
    textAlign: 'center',
    maxWidth: 300,
  },
  reelsCta: {
    fontFamily: Theme.fonts.monoBold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: Theme.colors.navy,
    marginTop: 6,
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: Theme.colors.hairline,
  },
  footerText: {
    fontFamily: Theme.fonts.bodyMedium,
    fontSize: 13,
    color: Theme.colors.navy,
  },
  footerArrow: {
    fontFamily: Theme.fonts.mono,
    fontSize: 13,
    color: Theme.colors.navy,
  },
});
