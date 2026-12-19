/** The app mark (same drawing as the icon and splash): a stretching figure inside a progress ring. */
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

const R = 420;
const CIRC = 2 * Math.PI * R;

export function LogoMark({ size = 112 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityLabel="Limber Up logo">
      <Defs>
        <LinearGradient id="logoRing" gradientUnits="userSpaceOnUse" x1="512" y1="100" x2="512" y2="980">
          <Stop offset="0" stopColor="#A78BFA" />
          <Stop offset="0.5" stopColor="#D946EF" />
          <Stop offset="1" stopColor="#EF4444" />
        </LinearGradient>
      </Defs>
      <G transform="translate(512 512) scale(0.92) translate(-512 -512)">
        <Circle cx={512} cy={540} r={R} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={44} />
        <Circle
          cx={512}
          cy={540}
          r={R}
          fill="none"
          stroke="url(#logoRing)"
          strokeWidth={44}
          strokeLinecap="round"
          strokeDasharray={`${CIRC * 0.74} ${CIRC}`}
          transform="rotate(-90 512 540)"
        />
        <G fill="none" stroke="#fff" strokeWidth={74} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M318 286 L512 474 L706 286" />
          <Path d="M512 474 L512 650" />
          <Path d="M404 842 L512 650 L620 842" />
        </G>
        <Circle cx={512} cy={282} r={74} fill="#fff" />
      </G>
    </Svg>
  );
}
