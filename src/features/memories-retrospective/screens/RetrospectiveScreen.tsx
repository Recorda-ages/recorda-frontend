import { useAudioPlayer } from "expo-audio";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, Modal, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/ui";
import { GrooveBackground } from "@/components/ui/GrooveBackground";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { authApiClient, isApiUrl } from "@/services/api";
import { baseColors, colors, radius, spacing, withOpacity } from "@/theme";

import { EngagementSlide } from "../components/slides/EngagementSlide";
import { GenresSlide } from "../components/slides/GenresSlide";
import { TaggedUsersSlide } from "../components/slides/TaggedUsersSlide";
import { TopArtistsSlide } from "../components/slides/TopArtistsSlide";
import { TotalRecordasSlide } from "../components/slides/TotalRecordasSlide";
import { RetrospectiveSummaryCard } from "../components/RetrospectiveSummaryCard";
import type { RetrospectiveSummary } from "../components/RetrospectiveSummaryPoster";
import { StoryProgressBar } from "../components/StoryProgressBar";
import type { RetrospectiveStory } from "../storyData";

export const SLIDE_DURATION_MS = 5000;
const LONG_PRESS_MS = 250;
/** How far a slide slides in and out, and how long the needle-skip shake lasts. */
const SLIDE_SHIFT = 26;
/**
 * Where the record's center sits for each slide, as fractions of the screen: the
 * "camera" glides over the vinyl from one slide to the next. Mostly off screen, so
 * the grooves cross it as wide arcs.
 */
const GROOVE_CENTERS = [
  { x: 1.25, y: -0.2 },
  { x: -0.35, y: 0.45 },
  { x: 1.1, y: 1.2 },
  { x: -0.2, y: -0.25 },
  { x: 0.55, y: 1.35 },
  { x: 0.5, y: 0.42 }
] as const;

type RetrospectiveScreenProps = Readonly<{
  onClose: () => void;
  story: RetrospectiveStory;
  summary?: RetrospectiveSummary;
  title: string;
  visible: boolean;
}>;

/** Story Viewer da Retrospectiva (US39): cinco slides que avançam sozinhos. */
export function RetrospectiveScreen({
  onClose,
  story,
  summary,
  title,
  visible
}: RetrospectiveScreenProps) {
  return (
    <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent visible={visible}>
      {/* Desmontar o conteúdo ao fechar libera o player e o timer. */}
      {visible ? (
        <StoryViewer onClose={onClose} story={story} summary={summary} title={title} />
      ) : null}
    </Modal>
  );
}

function buildSlides(story: RetrospectiveStory): ReactNode[] {
  return [
    <TotalRecordasSlide key="total" total={story.total_recordas} />,
    <TopArtistsSlide
      artists={story.top_artists}
      featuredSong={story.featured_song}
      key="artists"
    />,
    <GenresSlide genres={story.top_genres} key="genres" />,
    <TaggedUsersSlide key="tagged" users={story.tagged_users} />,
    <EngagementSlide engagement={story.engagement} key="engagement" maxStreak={story.max_streak} />
  ];
}

function StoryViewer({
  onClose,
  story,
  summary,
  title
}: Readonly<{
  onClose: () => void;
  story: RetrospectiveStory;
  summary?: RetrospectiveSummary;
  title: string;
}>) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const slides = buildSlides(story);
  const stepCount = slides.length + (summary ? 1 : 0);
  const [index, setIndex] = useState(0);
  // Conta reinícios: voltar no primeiro slide recomeça o mesmo índice.
  const [run, setRun] = useState(0);
  const [paused, setPaused] = useState(false);
  // Índice do slide + fração já corrida dele; move a barra inteira (ver StoryProgressBar).
  const [position] = useState(() => new Animated.Value(0));
  const elapsed = useRef(0);
  const audio = useFeaturedSong(story.featured_song?.preview_url ?? null, paused);
  const reduceMotion = useReduceMotion();
  const [motion] = useState(() => ({
    pulse: new Animated.Value(0),
    shake: new Animated.Value(0)
  }));
  const shown = useRef({ index, run });

  const { stop } = audio;
  const close = useCallback(() => {
    stop();
    onClose();
  }, [onClose, stop]);

  const isSummary = summary !== undefined && index >= slides.length;

  const next = useCallback(() => {
    if (index >= stepCount - 1) close();
    else setIndex(index + 1);
  }, [close, index, stepCount]);

  const previous = () => {
    setIndex((current) => Math.max(0, current - 1));
    setRun((current) => current + 1);
  };

  // Slide novo (ou reiniciado) começa do zero.
  useEffect(() => {
    elapsed.current = 0;
    position.setValue(isSummary ? index + 1 : index);
  }, [index, isSummary, position, run]);

  // Na troca de faixa a agulha pula: o vinil treme, a luz pisca e o slide novo entra.
  useEffect(() => {
    const before = shown.current;
    shown.current = { index, run };
    if (before.index === index && before.run === run) return;
    if (reduceMotion) return;
    motion.shake.setValue(0);
    Animated.parallel([
      Animated.sequence(
        [-4, 3, -2, 1, 0].map((toValue) =>
          Animated.timing(motion.shake, { duration: 44, toValue, useNativeDriver: true })
        )
      ),
      Animated.sequence([
        Animated.timing(motion.pulse, { duration: 90, toValue: 0.9, useNativeDriver: true }),
        Animated.timing(motion.pulse, { duration: 600, toValue: 0, useNativeDriver: true })
      ])
    ]).start();
  }, [index, motion, reduceMotion, run]);

  // Pausar guarda o tempo já corrido; retomar continua dali.
  useEffect(() => {
    if (paused || isSummary) return;
    const remaining = Math.max(0, SLIDE_DURATION_MS - elapsed.current);
    const startedAt = Date.now();
    const animation = Animated.timing(position, {
      duration: remaining,
      easing: Easing.linear,
      toValue: index + 1,
      // A barra é leve (3 pt) e o driver JS deixa os testes lerem o que está na tela.
      useNativeDriver: false
    });
    animation.start();
    const timer = setTimeout(next, remaining);
    return () => {
      clearTimeout(timer);
      animation.stop();
      elapsed.current += Date.now() - startedAt;
    };
  }, [index, isSummary, next, paused, position, run]);

  const zoneProps = {
    delayLongPress: LONG_PRESS_MS,
    onLongPress: () => setPaused(true),
    onPressOut: () => setPaused(false)
  };

  return (
    <View style={styles.screen} testID="retrospective-screen">
      <GrooveBackground centers={GROOVE_CENTERS} index={index} pulse={motion.pulse} />
      <View style={[styles.header, { paddingTop: insets.top + spacing[2] }]}>
        <StoryProgressBar activeIndex={index} count={stepCount} position={position} />
        <View style={styles.titleRow}>
          <AppText style={styles.title} variant="buttonLarge">
            {title}
          </AppText>
          <Pressable
            accessibilityLabel={t("retrospective.close")}
            accessibilityRole="button"
            hitSlop={8}
            onPress={close}
            style={styles.closeButton}
            testID="retrospective-close"
          >
            <Icon color={baseColors.white} size={22} source="close" />
          </Pressable>
        </View>
        <AppText style={styles.step} variant="caption">
          {t("retrospective.step", { current: index + 1, total: stepCount })}
        </AppText>
      </View>

      <View style={styles.body}>
        {isSummary && summary ? (
          <RetrospectiveSummaryCard onFinish={close} summary={summary} />
        ) : (
          <>
            <Animated.View style={[styles.slide, { transform: [{ translateX: motion.shake }] }]}>
              <SlideEnter key={`${index}-${run}`} still={reduceMotion}>
                {slides[index]}
              </SlideEnter>
            </Animated.View>
            {/* Toques por cima do slide: esquerda volta, direita avança, segurar pausa. */}
            <View style={StyleSheet.absoluteFill}>
              <View style={styles.zones}>
                <Pressable
                  {...zoneProps}
                  accessibilityLabel={t("retrospective.previous")}
                  accessibilityRole="button"
                  onPress={previous}
                  style={styles.previousZone}
                  testID="retrospective-previous"
                />
                <Pressable
                  {...zoneProps}
                  accessibilityLabel={t("retrospective.next")}
                  accessibilityRole="button"
                  onPress={next}
                  style={styles.nextZone}
                  testID="retrospective-next"
                />
              </View>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

/** O slide novo entra pela direita, como a faixa seguinte do disco. */
function SlideEnter({ children, still }: Readonly<{ children: ReactNode; still: boolean }>) {
  const [enter] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (still) {
      enter.setValue(1);
      return;
    }
    const animation = Animated.spring(enter, {
      damping: 18,
      stiffness: 180,
      toValue: 1,
      useNativeDriver: true
    });
    animation.start();
    return () => animation.stop();
  }, [enter, still]);

  return (
    <Animated.View
      style={[
        styles.slide,
        {
          opacity: enter.interpolate({
            extrapolate: "clamp",
            inputRange: [0, 0.6],
            outputRange: [0, 1]
          }),
          transform: [
            { translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [SLIDE_SHIFT, 0] }) }
          ]
        }
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Faixa destaque em loop enquanto o Story Viewer está aberto. O player é da tela:
 * ela abre a partir do Perfil, onde o player do feed já está calado pela regra de
 * rotas, então as músicas não se sobrepõem.
 */
function useFeaturedSong(previewUrl: string | null, paused: boolean) {
  const player = useAudioPlayer();
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!previewUrl) return;
    let cancelled = false;
    // Prévias da API devolvem um link novo do Deezer, que expira.
    const resolved = isApiUrl(previewUrl)
      ? authApiClient
          .get<{ preview_url: string }>(previewUrl)
          .then((response) => response.preview_url)
      : Promise.resolve(previewUrl);
    resolved
      .then((url) => {
        if (cancelled) return;
        player.replace(url);
        player.loop = true;
        setLoaded(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [player, previewUrl]);

  useEffect(() => {
    if (loaded && !paused) player.play();
    else player.pause();
  }, [loaded, paused, player]);

  const stop = useCallback(() => player.pause(), [player]);

  return { stop };
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    marginTop: spacing[6]
  },
  closeButton: {
    alignItems: "center",
    backgroundColor: withOpacity(baseColors.white, 0.08),
    borderRadius: radius.full,
    height: 36,
    justifyContent: "center",
    width: 36
  },
  header: {
    gap: spacing[3],
    paddingHorizontal: spacing[4]
  },
  nextZone: {
    flex: 2
  },
  previousZone: {
    flex: 1
  },
  screen: {
    backgroundColor: colors.neutrals[900],
    flex: 1
  },
  slide: {
    flex: 1
  },
  step: {
    color: colors.primary[500],
    textTransform: "uppercase"
  },
  title: {
    color: baseColors.white,
    flex: 1
  },
  titleRow: {
    alignItems: "center",
    flexDirection: "row"
  },
  zones: {
    flex: 1,
    flexDirection: "row"
  }
});
