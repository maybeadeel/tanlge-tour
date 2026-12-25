import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, AppState, BackHandler, Easing, Image, StyleSheet, useAnimatedValue, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { buzz, type Buzz } from './buzz';
import gameHtml from './gameHtml';

const plane = require('../assets/splash-icon.png');

// A fixed address gives the page its own storage, so progress survives a restart.
const ADDRESS = 'https://tangle-tour.localhost/';
/** The loading picture goes away by then, even if the game never answers. */
const LONGEST_LOADING = 10_000;

/** What the game tells the app. The other side is in game/src/haptics.ts and main.ts. */
interface GameMessage {
  /** The game understands the back button now. */
  ready?: boolean;
  /** The first picture of the game is on the screen. */
  shown?: boolean;
  buzz?: Buzz;
  /** Answer to the back button: the game used it, or the player is on the home screen. */
  back?: 'stay' | 'leave';
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Game />
    </SafeAreaProvider>
  );
}

/** The game fills the whole screen. It only has to know how much the notch and the system buttons cover. */
function Game() {
  const { top, bottom } = useSafeAreaInsets();
  const [page] = useState(() => ({ html: withInsets(gameHtml, top, bottom), baseUrl: ADDRESS }));
  const web = useRef<WebView<object>>(null);
  const isReady = useRef(false);
  const [isShown, setShown] = useState(false);
  // Phones may stop the page to save memory. A new key starts it again.
  const [run, setRun] = useState(0);
  const restart = () => {
    isReady.current = false;
    setShown(false);
    setRun((value) => value + 1);
  };

  useEffect(() => {
    web.current?.injectJavaScript(`
      document.documentElement.style.setProperty('--app-top', '${top}px');
      document.documentElement.style.setProperty('--app-bottom', '${bottom}px');
      window.dispatchEvent(new Event('resize'));
      true;
    `);
  }, [top, bottom]);

  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isReady.current) return false;
      web.current?.injectJavaScript('window.tangleTourBack(); true;');
      return true;
    });
    return () => listener.remove();
  }, []);

  // A web view goes on playing in the background. The music has to stop when the player leaves the app.
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      web.current?.injectJavaScript(`window.tangleTourSleep?.(${state !== 'active'}); true;`);
    });
    return () => listener.remove();
  }, []);

  const listen = ({ nativeEvent }: WebViewMessageEvent) => {
    const message = JSON.parse(nativeEvent.data) as GameMessage;
    if (message.ready) isReady.current = true;
    if (message.shown) setShown(true);
    if (message.buzz) buzz(message.buzz);
    if (message.back === 'leave') BackHandler.exitApp();
  };

  return (
    <View style={styles.screen}>
      <WebView
        key={run}
        ref={web}
        source={page}
        style={styles.screen}
        onMessage={listen}
        originWhitelist={['*']}
        domStorageEnabled
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        setBuiltInZoomControls={false}
        textZoom={100}
        onRenderProcessGone={restart}
        onContentProcessDidTerminate={restart}
      />
      <LoadingPicture key={`loading ${run}`} isDone={isShown} />
    </View>
  );
}

/** How far behind the plane the dashes of its trail lie. */
const TRAIL = [40, 55, 70];

/**
 * A plane that waits for take-off while the page loads. The opening of the game begins with the same plane
 * in the same place on the same colour, so nobody sees where the app ends and the game starts. Touches go through it.
 */
function LoadingPicture({ isDone }: { isDone: boolean }) {
  const opacity = useAnimatedValue(1);
  const wind = useAnimatedValue(0);
  const [isGone, setGone] = useState(false);

  useEffect(() => {
    const blow = Animated.loop(Animated.timing(wind, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    blow.start();
    return () => blow.stop();
  }, [wind]);

  useEffect(() => {
    const fade = Animated.timing(opacity, {
      toValue: 0, duration: 250, delay: isDone ? 0 : LONGEST_LOADING, useNativeDriver: true,
    });
    fade.start(({ finished }) => finished && setGone(true));
    return () => fade.stop();
  }, [isDone, opacity]);

  if (isGone) return null;
  return (
    <Animated.View style={[styles.loading, { opacity }]} pointerEvents="none">
      {TRAIL.map((behind, i) => (
        <Animated.View
          key={behind}
          style={[styles.dash, {
            transform: [{ translateX: -behind }],
            opacity: wind.interpolate({ inputRange: [i * 0.2, i * 0.2 + 0.2, i * 0.2 + 0.6], outputRange: [0, 0.9, 0], extrapolate: 'clamp' }),
          }]}
        />
      ))}
      <Image source={plane} style={styles.plane} />
    </Animated.View>
  );
}

/** Writes the insets into the page itself, so even its first picture is in the right place. */
const withInsets = (html: string, top: number, bottom: number): string =>
  html.replace('<html ', `<html style="--app-top: ${top}px; --app-bottom: ${bottom}px" `);

const styles = StyleSheet.create({
  // The colour behind the game's first picture.
  screen: { flex: 1, backgroundColor: '#0b6f70' },
  loading: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b6f70' },
  // The same sizes as in game/src/ui/opening.css.
  plane: { width: 52, height: 52 },
  dash: { position: 'absolute', width: 9, height: 4, borderRadius: 2, backgroundColor: '#ffffff' },
});
