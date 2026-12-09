import { useEffect, useState, type ReactNode } from 'react';
import { useUIStore } from '../store/uiStore';
import './PulseStartup.css';

const introDuration = 2430;
const fadeDuration = 270;
const traceWidth = 1000;
const tailWidth = 480;
const sweepDuration = 2125;
const tracePoints = [
  [0, 110], [111, 110], [128, 95], [144, 119], [167, 43], [190, 166],
  [211, 93], [225, 110], [495, 110], [523, 99], [547, 118], [577, 30],
  [607, 177], [636, 85], [652, 110], [traceWidth + 40, 110],
];
const tracePath = 'M' + tracePoints.map(([x, y]) => `${x} ${y}`).join('L');
const markerEndX = tracePoints[tracePoints.length - 1][0];
const markerDuration = sweepDuration * markerEndX / (traceWidth + tailWidth);
const traceDistances = tracePoints.reduce<number[]>((distances, [x, y], index) => {
  const [previousX, previousY] = tracePoints[Math.max(0, index - 1)];
  distances.push((distances[index - 1] ?? 0) + Math.hypot(x - previousX, y - previousY));
  return distances;
}, []);
// Match the mask's horizontal speed through the peaks and flat sections.
const markerTimes = tracePoints.map(([x]) => x / markerEndX).join(';');
const markerDistances = traceDistances.map((distance) => distance / traceDistances[traceDistances.length - 1]).join(';');

export function PulseStartup({ ready = true, children }: { ready?: boolean; children?: ReactNode }) {
  const theme = useUIStore((state) => state.theme);
  const [visible, setVisible] = useState(true);
  const [started, setStarted] = useState(false);
  const [introFinished, setIntroFinished] = useState(false);
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const revealing = ready && introFinished;

  useEffect(() => {
    let frame = 0;

    function scheduleStart() {
      window.cancelAnimationFrame(frame);
      if (document.visibilityState !== 'visible') return;

      // Let the splash background paint before starting the trace.
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(() => {
          if (document.visibilityState !== 'visible') return;
          document.removeEventListener('visibilitychange', scheduleStart);
          setStarted(true);
        });
      });
    }

    document.addEventListener('visibilitychange', scheduleStart);
    scheduleStart();
    return () => {
      document.removeEventListener('visibilitychange', scheduleStart);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!started) return;
    const timer = window.setTimeout(() => setIntroFinished(true), reducedMotion ? 400 : introDuration);
    return () => window.clearTimeout(timer);
  }, [started, reducedMotion]);

  useEffect(() => {
    if (!revealing) return;
    const timer = window.setTimeout(() => setVisible(false), reducedMotion ? 0 : fadeDuration);
    return () => window.clearTimeout(timer);
  }, [revealing, reducedMotion]);

  return (
    <>
      <div style={{ display: 'contents' }} inert={visible} data-pulse-covered={visible && !revealing ? '' : undefined}>
        {children}
      </div>
      {visible && (
        <div className="pulse-startup" data-theme={theme} data-started={started} data-revealing={revealing}>
          <span className="pulse-startup__status" role="status">Iniciando PULSE</span>
          <svg className="pulse-startup__wordmark" viewBox="0 0 728 154" aria-hidden="true">
            <path fillRule="evenodd" d="M5 0H63C113 0 139 16 139 53C139 87 121 105 85 105H29V149Q29 154 24 154H5Q0 154 0 149V5Q0 0 5 0ZM29 30V75H80Q109 75 109 53Q109 30 80 30Z" />
            <path d="M160 0H179Q184 0 184 5V89Q184 124 211 124H234Q261 124 261 89V5Q261 0 266 0H286Q291 0 291 5V91Q291 154 234 154H211Q155 154 155 91V5Q155 0 160 0Z" />
            <path d="M316 0H336Q341 0 341 5V96Q341 124 369 124H426Q431 124 431 129V149Q431 154 426 154H367Q311 154 311 101V5Q311 0 316 0Z" />
            <path d="M491 0H569Q574 0 574 5V25Q574 30 569 30H494Q474 30 474 47Q474 62 494 62H528Q580 62 580 107Q580 154 528 154H450Q445 154 445 149V129Q445 124 450 124H527Q550 124 550 107Q550 90 527 90H494Q445 90 445 46Q445 0 491 0Z" />
            <path d="M651 0H723Q728 0 728 5V25Q728 30 723 30H651Q625 30 625 61V63H719Q724 63 724 68V85Q724 90 719 90H625V94Q625 124 651 124H723Q728 124 728 129V149Q728 154 723 154H651Q596 154 596 97V57Q596 0 651 0Z" />
            <text className="pulse-startup__signature" x="0" y="221" textLength="728" lengthAdjust="spacing">
              DTS INSTRUMENTS
            </text>
          </svg>
          {started && !reducedMotion && <svg className="pulse-startup__trace" viewBox={`0 0 ${traceWidth} 220`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <path id="pulse-startup-wave" d={tracePath} vectorEffect="non-scaling-stroke" />
              <path id="pulse-startup-dot" d="M-.05 0H.05" vectorEffect="non-scaling-stroke" />
              <linearGradient id="pulse-startup-ink" x1="0%" x2="100%">
                <stop offset="0%" stopColor="var(--pulse-quiet)" />
                <stop offset="37%" stopColor="var(--pulse-cyan)" />
                <stop offset="78%" stopColor="var(--pulse-orange)" />
                <stop offset="100%" stopColor="var(--pulse-orange)" />
              </linearGradient>
              <mask id="pulse-startup-sweep" maskUnits="userSpaceOnUse" x="0" y="0" width={traceWidth} height="220">
                <linearGradient id="pulse-startup-tail" x1="0%" x2="100%">
                  <stop offset="0%" stopColor="white" stopOpacity="0" />
                  <stop offset="44%" stopColor="white" />
                </linearGradient>
                <rect x={-tailWidth} y="0" width={tailWidth} height="220" fill="url(#pulse-startup-tail)">
                  <animate attributeName="x" from={-tailWidth} to={traceWidth} dur={`${sweepDuration}ms`} fill="freeze" />
                </rect>
              </mask>
            </defs>
            <g
              fill="none"
              stroke="url(#pulse-startup-ink)"
              strokeLinecap="round"
              strokeLinejoin="round"
              mask="url(#pulse-startup-sweep)"
            >
              <use href="#pulse-startup-wave" strokeWidth="15" opacity=".11" />
              <use href="#pulse-startup-wave" strokeWidth="9" opacity=".25" />
              <use href="#pulse-startup-wave" strokeWidth="4" />
            </g>
            <g className="pulse-startup__head" strokeLinecap="round">
              <animateMotion
                path={tracePath}
                dur={`${markerDuration}ms`}
                calcMode="linear"
                keyTimes={markerTimes}
                keyPoints={markerDistances}
                fill="freeze"
              />
              <use href="#pulse-startup-dot" stroke="var(--pulse-cyan)" strokeWidth="24" opacity=".17" />
              <use href="#pulse-startup-dot" stroke="var(--pulse-cyan)" strokeWidth="15" opacity=".42" />
              <use href="#pulse-startup-dot" stroke="var(--pulse-point)" strokeWidth="8" />
            </g>
          </svg>}
        </div>
      )}
    </>
  );
}
