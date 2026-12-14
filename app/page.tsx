"use client";

import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { basePath, couplePhotoPath, invitationJsonLd, mapsUrl, shareImage } from "./site";
import { listPublishedWishes, saveAttendance, saveWish, type AttendanceStatus, type GuestWish } from "./wishes-client";

const INVITATION = {
  groom: "أحمد",
  bride: "سلسبيل",
  dateTime: "2026-12-25T15:30:00+02:00",
  day: "الجمعة",
  gregorianDate: "25 ديسمبر 2026",
  hijriDate: "16 رجب 1448 هـ",
  time: "من 3:30 إلى 5:00 مساءً",
  timeNote: "إن شاء الله",
  venue: "دار مناسبات آل ياسر",
  womenHall: "قاعة الروضة",
  menHall: "قاعة الفردوس",
  hallNote: "القاعتان في المبنى نفسه. السيدات في الدور الأرضي والرجال في الدور العلوي.",
  area: "شارع الجزيرة، التسعين الجنوبي، القاهرة الجديدة",
  coordinates: [30.0061307, 31.4861263] as [number, number],
  mapSearchUrl: mapsUrl,
};

const VOCAL_TRACK_ID = "qxjRGJezZkQ";

type RemainingTime = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

function getRemainingTime(): RemainingTime {
  const distance = Math.max(
    0,
    new Date(INVITATION.dateTime).getTime() - Date.now(),
  );

  return {
    days: Math.floor(distance / 86_400_000),
    hours: Math.floor((distance / 3_600_000) % 24),
    minutes: Math.floor((distance / 60_000) % 60),
    seconds: Math.floor((distance / 1_000) % 60),
  };
}

function Icon({ name }: { name: "calendar" | "clock" | "location" | "heart" | "arrow" | "play" | "pause" | "chevron" | "cameraOff" }) {
  const paths: Record<typeof name, ReactNode> = {
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    location: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    heart: <path d="M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.5a5.5 5.5 0 0 0 0-7.8Z" />,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    play: <path d="m9 7 8 5-8 5Z" />,
    pause: <><path d="M9 7v10M15 7v10" /></>,
    chevron: <path d="m6 9 6 6 6-6" />,
    cameraOff: (
      <>
        <path d="M3 8.5V17a2.5 2.5 0 0 0 2.5 2.5h11" />
        <path d="M9 6.5 10.2 4.5h3.6l1.2 2h3.5A2.5 2.5 0 0 1 21 9v6.5" />
        <path d="M9.7 10.7a3.2 3.2 0 0 0 4.6 4.6" />
        <path d="M3 3 21 21" />
      </>
    ),
  };

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function Countdown() {
  const [remaining, setRemaining] = useState<RemainingTime>({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const update = () => setRemaining(getRemainingTime());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const units = [
    { label: "يوم", value: remaining.days },
    { label: "ساعة", value: remaining.hours },
    { label: "دقيقة", value: remaining.minutes },
    { label: "ثانية", value: remaining.seconds },
  ];

  return (
    <div className="countdown" aria-label="الوقت المتبقي على عقد القران">
      {units.map((unit) => (
        <div className="countdown-unit" key={unit.label}>
          <strong>{String(unit.value).padStart(2, "0")}</strong>
          <span>{unit.label}</span>
        </div>
      ))}
    </div>
  );
}

type VocalPlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  destroy: () => void;
  getIframe: () => HTMLIFrameElement;
};

type YouTubeNamespace = {
  Player: new (
    element: HTMLElement,
    options: {
      width?: string;
      height?: string;
      host?: string;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: VocalPlayer }) => void;
        onStateChange?: (event: { data: number; target: VocalPlayer }) => void;
        onAutoplayBlocked?: () => void;
      };
    },
  ) => VocalPlayer;
};

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApiPromise: Promise<void> | null = null;

function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve();
  if (!youtubeApiPromise) {
    youtubeApiPromise = new Promise((resolve) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        previous?.();
        resolve();
      };
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    });
  }
  return youtubeApiPromise;
}

function VocalButton() {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<VocalPlayer | null>(null);
  const userPausedRef = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let player: VocalPlayer | null = null;
    const mount = document.createElement("div");
    container.appendChild(mount);

    const play = () => {
      if (!userPausedRef.current) playerRef.current?.playVideo?.();
    };

    const onGesture = () => play();
    window.addEventListener("pointerdown", onGesture, true);
    window.addEventListener("keydown", onGesture, true);

    const removeGestureListeners = () => {
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
    };

    void loadYouTubeApi().then(() => {
      if (cancelled || !window.YT) return;
      player = new window.YT.Player(mount, {
        width: "1",
        height: "1",
        host: "https://www.youtube-nocookie.com",
        videoId: VOCAL_TRACK_ID,
        playerVars: {
          autoplay: 1,
          controls: 0,
          loop: 1,
          playlist: VOCAL_TRACK_ID,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          fs: 0,
          disablekb: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            const frame = event.target.getIframe();
            frame.title = "بارك الله لكما — فوكال بدون موسيقى";
            frame.setAttribute("allow", "autoplay; encrypted-media");
            play();
          },
          onStateChange: (event) => {
            if (userPausedRef.current) {
              if (event.data === 1 || event.data === 3) event.target.pauseVideo();
              setPlaying(false);
              return;
            }
            setPlaying(event.data === 1 || event.data === 3);
            if (event.data === 1) removeGestureListeners();
          },
          onAutoplayBlocked: () => setPlaying(false),
        },
      });
      playerRef.current = player;
    });

    return () => {
      cancelled = true;
      removeGestureListeners();
      playerRef.current = null;
      try {
        player?.destroy();
      } catch {
        mount.remove();
      }
    };
  }, []);

  const togglePlayback = () => {
    const player = playerRef.current;
    if (!player) return;
    if (playing) {
      userPausedRef.current = true;
      player.pauseVideo();
      setPlaying(false);
      return;
    }
    userPausedRef.current = false;
    player.playVideo();
  };

  return (
    <div className={`music-control ${playing ? "is-playing" : ""}`}>
      <div ref={containerRef} className="music-frame" />
      <button
        type="button"
        onClick={togglePlayback}
        aria-label={playing ? "إيقاف الدعاء" : "تشغيل بارك الله لكما بدون موسيقى"}
        aria-pressed={playing}
      >
        <span className="music-icon"><Icon name={playing ? "pause" : "play"} /></span>
        <span className="music-label">
          {playing ? <span className="eq" aria-hidden="true"><i /><i /><i /></span> : null}
          <span className="music-copy">
            <b>{playing ? "يُعرض الآن" : "استمعوا"}</b>
            <small>{playing ? "إيقاف الدعاء" : "بارك الله لكما · فوكال"}</small>
          </span>
        </span>
      </button>
    </div>
  );
}

function VenueMap() {
  const mapElement = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let mapInstance: import("leaflet").Map | undefined;

    void import("leaflet").then((leaflet) => {
      if (!active || !mapElement.current) return;
      mapInstance = leaflet.map(mapElement.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: false }).setView(INVITATION.coordinates, 16);
      leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "" }).addTo(mapInstance);
      const markerIcon = leaflet.divIcon({ className: "venue-marker", html: '<span aria-hidden="true">♥</span>', iconSize: [48, 48], iconAnchor: [24, 46] });
      leaflet.marker(INVITATION.coordinates, { icon: markerIcon }).addTo(mapInstance).bindPopup(`<strong>${INVITATION.venue}</strong><br />${INVITATION.womenHall} للسيدات في الأسفل<br />${INVITATION.menHall} للرجال في الأعلى<br />${INVITATION.area}`);
    });

    return () => {
      active = false;
      mapInstance?.remove();
    };
  }, []);

  return <div ref={mapElement} className="map-canvas" aria-label="خريطة مكان عقد القران" />;
}

const attendanceChoices: { status: AttendanceStatus; label: string }[] = [
  { status: "attending", label: "سأحضر" },
  { status: "declined", label: "لن أحضر" },
  { status: "maybe", label: "ربما" },
];

function WishForm() {
  const replyId = useRef("");
  const wishRequestId = useRef<string | undefined>(undefined);
  const [guestName, setGuestName] = useState("");
  const [message, setMessage] = useState("");
  const [attendance, setAttendance] = useState<AttendanceStatus | "">("");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [feedback, setFeedback] = useState("");

  async function sendAttendance(choice: AttendanceStatus, name: string) {
    if (!replyId.current) {
      replyId.current = crypto.randomUUID();
      try {
        const storageKey = "salsabeel-attendance-id";
        const storedId = localStorage.getItem(storageKey);
        if (storedId) replyId.current = storedId;
        else localStorage.setItem(storageKey, replyId.current);
      } catch {
        // The current page can retry the reply when browser storage is unavailable.
      }
    }
    await saveAttendance({ id: replyId.current, guestName: name || null, status: choice });
  }

  async function submitWish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;

    const text = message.trim();
    const name = guestName.trim();
    if (!text && !attendance) {
      setFeedback("اكتبوا رسالة أو اختاروا ردّ الحضور.");
      setStatus("error");
      return;
    }
    if (text && (text.length < 2 || text.length > 500)) {
      setFeedback("اكتبوا رسالة من حرفين إلى 500 حرف.");
      setStatus("error");
      return;
    }

    setStatus("sending");
    const website = new FormData(event.currentTarget).get("website");
    if (text && !website) wishRequestId.current ??= globalThis.crypto?.randomUUID?.();
    const [wishResult, attendanceResult] = await Promise.allSettled([
      text && !website ? saveWish(name, text, wishRequestId.current) : undefined,
      attendance && !website ? sendAttendance(attendance, name) : undefined,
    ]);

    const sentWish = Boolean(text) && wishResult.status === "fulfilled";
    const sentAttendance = Boolean(attendance) && attendanceResult.status === "fulfilled";
    if (sentWish) {
      setMessage("");
      wishRequestId.current = undefined;
    }

    if (wishResult.status === "rejected" || attendanceResult.status === "rejected") {
      if (sentAttendance) {
        setAttendance("");
        setFeedback("وصلنا ردّ الحضور. تعذر إرسال الرسالة، جرّبوا مرة أخرى.");
      } else if (sentWish) {
        setFeedback("وصلتنا رسالتكم. تعذر إرسال ردّ الحضور، جرّبوا مرة أخرى.");
      } else if (text && attendance) {
        setFeedback("تعذر إرسال الرسالة وردّ الحضور. جرّبوا مرة أخرى.");
      } else {
        setFeedback(text ? "تعذر إرسال الرسالة. جرّبوا مرة أخرى." : "تعذر إرسال ردّ الحضور. جرّبوا مرة أخرى.");
      }
      setStatus("error");
      return;
    }

    if (!sentAttendance) setGuestName("");
    setFeedback(sentAttendance ? (sentWish ? "وصلتنا رسالتكم وردّ الحضور" : "وصلنا ردّ الحضور") : "وصلتنا رسالتكم");
    setStatus("success");
  }

  if (status === "success") {
    return (
      <div className="wish-success" id="attendance" role="status">
        <span><Icon name="heart" /></span>
        <p className="eyebrow">{feedback}</p>
        <h3>شكرًا لأنكم شاركتمونا الفرحة</h3>
        <button type="button" onClick={() => setStatus("idle")}>
          {attendance ? "العودة إلى النموذج" : "اكتبوا رسالة أخرى"}
        </button>
      </div>
    );
  }

  return (
    <form className="wish-form" onSubmit={submitWish}>
      <div className="field-group">
        <label htmlFor="guest-name">الاسم</label>
        <input id="guest-name" value={guestName} onChange={(event) => {
          wishRequestId.current = undefined;
          setGuestName(event.target.value);
        }} maxLength={60} placeholder="اكتبوا اسمكم" autoComplete="name" dir="auto" disabled={status === "sending"} />
      </div>
      <div className="field-group">
        <label htmlFor="wish-message">رسالتكم لنا</label>
        <textarea id="wish-message" value={message} onChange={(event) => {
          wishRequestId.current = undefined;
          setMessage(event.target.value);
        }} maxLength={500} rows={5} placeholder="دعوة من القلب، نصيحة لبداية العمر، أو كلمة نحتفظ بها..." disabled={status === "sending"} />
        <span className="character-count" dir="ltr">{message.length} / 500</span>
      </div>
      <fieldset id="attendance" className="attendance-options" disabled={status === "sending"}>
        <legend>هل ستشاركوننا الفرحة؟</legend>
        <div className="attendance-choices">
          {attendanceChoices.map(({ status, label }) => (
            <label className="attendance-option" key={status}>
              <input className="sr-only" type="radio" name="attendance" value={status} checked={attendance === status} onChange={() => setAttendance(status)} />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="honeypot" aria-hidden="true">الموقع الإلكتروني<input name="website" tabIndex={-1} autoComplete="off" /></label>
      {status === "error" ? <p className="form-error" role="alert">{feedback}</p> : null}
      <button className="send-wish-button" type="submit" disabled={status === "sending"}>
        <span>{status === "sending" ? "جاري الإرسال..." : "إرسال"}</span><Icon name="heart" />
      </button>
    </form>
  );
}

function formatPublishedWishDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("ar-EG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    numberingSystem: "latn",
  }).format(date);
}

function PublishedWishes() {
  const [wishes, setWishes] = useState<GuestWish[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const publishedWishes = await listPublishedWishes();
        if (active) setWishes(publishedWishes);
      } catch {
        // Keep the invitation calm if the optional public feed is unavailable.
      } finally {
        if (active) setLoading(false);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void load();
    };

    void load();
    const timer = window.setInterval(load, 30_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  if (!loading && wishes.length === 0) return null;

  return (
    <section className="published-wishes" aria-labelledby="published-wishes-title" aria-live="polite">
      <div className="published-wishes-heading">
        <div>
          <p className="eyebrow">كلمات شاركتمونا بها</p>
          <h3 id="published-wishes-title">رسائل من القلب</h3>
        </div>
        {wishes.length > 1 ? <span>مرروا لقراءة المزيد</span> : null}
      </div>
      {loading ? (
        <p className="published-wishes-loading">جاري تحميل الرسائل...</p>
      ) : (
        <div className="published-wishes-scroll" tabIndex={0}>
          {wishes.map((wish) => (
            <article className="published-wish-card" key={wish.id}>
              <header>
                <strong>{wish.guestName}</strong>
                <time dateTime={wish.createdAt}>{formatPublishedWishDate(wish.createdAt)}</time>
              </header>
              <p>{wish.message}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function GlassDoor({ side, onOpened }: { side: "left" | "right"; onOpened?: () => void }) {
  return (
    <span
      className={`glass-door glass-door-${side}`}
      aria-hidden="true"
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && event.propertyName === "transform") onOpened?.();
      }}
    >
      <picture className="glass-artwork">
        <source
          media="(min-aspect-ratio: 1/1)"
          srcSet={`${basePath}/stained-glass-opening-desktop.webp`}
          width={1672}
          height={941}
        />
        <img
          src={`${basePath}/stained-glass-opening-portrait.webp`}
          alt=""
          width={911}
          height={1727}
          fetchPriority="high"
        />
      </picture>
    </span>
  );
}

function CoupleArtwork({ alt, priority = false }: { alt: string; priority?: boolean }) {
  return (
    <picture className="couple-artwork">
      <source
        media="(max-width: 680px) and (orientation: portrait)"
        srcSet={`${basePath}/couple-mobile.webp`}
        width={1050}
        height={700}
      />
      <img
        src={`${basePath}${couplePhotoPath}`}
        alt={alt}
        width={1536}
        height={1024}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
      />
    </picture>
  );
}

export default function Home() {
  const [opening, setOpening] = useState(false);
  const [opened, setOpened] = useState(false);
  const invitationTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (opened) invitationTitle.current?.focus({ preventScroll: true });
  }, [opened]);

  const openInvitation = () => {
    if (opening) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOpened(true);
      return;
    }
    setOpening(true);
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(invitationJsonLd).replaceAll("<", "\\u003c") }} />
      <noscript>
        <style>{`.envelope-stage{display:none!important}html{overflow:auto!important}.invitation.is-waiting{max-height:none!important;visibility:visible!important}`}</style>
      </noscript>
      <main className={opening || opened ? "invitation" : "invitation is-waiting"}>
        <section className="hero" aria-labelledby="invitation-title">
          <CoupleArtwork alt={shareImage.alt} priority />
          <div className="hero-tools"><VocalButton /></div>
          <div className="hero-arch">
            <p className="bismillah">بِسْمِ اللَّهِ الرَّحْمٰنِ الرَّحِيمِ</p>
            <blockquote>وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا<br />لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً</blockquote>
            <p className="poster-lead">بقلوب تغمرها الفرح نتشرف بدعوتكم لحضور عقد قران</p>
            <h1 id="invitation-title" ref={invitationTitle} tabIndex={-1}><span>{INVITATION.groom}</span><span className="ampersand">&amp;</span><span>{INVITATION.bride}</span></h1>
            <div className="poster-date">
              <p>من 3:30<br />إلى 5:00 مساءً</p>
              <div className="poster-num">
                <span>ديسمبر</span>
                <strong><time dateTime="2026-12-25">25</time></strong>
                <small>2026</small>
              </div>
              <p>{INVITATION.day}</p>
            </div>
            <address className="poster-venue"><Icon name="location" /><span>{INVITATION.venue}</span></address>
            <a className="hero-scroll" href="#details">
              <span>اكتشفوا تفاصيل يومنا</span>
              <Icon name="chevron" />
            </a>
          </div>
        </section>

        <section className="details-section" id="details" aria-labelledby="details-title">
          <div className="date-poster" aria-hidden="true"><span>DEC</span><strong>25</strong><small>2026</small></div>
          <div className="section-heading">
            <p className="eyebrow">موعدنا يقترب</p>
            <h2 id="details-title">نلتقي على خير ومحبة</h2>
            <p className="section-intro">ننتظركم لتشاركونا لحظة نبدأ بها أجمل فصول العمر.</p>
          </div>
          <Countdown />
          <div className="detail-grid">
            <article className="detail-card"><span className="detail-icon"><Icon name="calendar" /></span><p>اليوم والتاريخ</p><h3><time dateTime="2026-12-25">{INVITATION.day}<br />{INVITATION.gregorianDate}</time></h3><span>{INVITATION.hijriDate}</span></article>
            <article className="detail-card featured"><span className="detail-icon"><Icon name="clock" /></span><p>الموعد</p><h3><time dateTime="2026-12-25T15:30:00+02:00">{INVITATION.time}</time></h3><span>{INVITATION.timeNote}</span></article>
            <article className="detail-card"><span className="detail-icon"><Icon name="location" /></span><p>المكان</p><address><h3>{INVITATION.venue}</h3></address></article>
          </div>
          <aside className="privacy-notice" aria-labelledby="privacy-title">
            <span className="privacy-icon" aria-hidden="true"><Icon name="cameraOff" /></span>
            <h3 id="privacy-title" className="privacy-title">الرجاء احترام الخصوصية</h3>
            <p className="privacy-rule"><span aria-hidden="true">🚫</span><span>يُمنع التصوير تماماً في قاعة النساء</span></p>
            <p className="privacy-signoff">نلقاكن على خير <span aria-hidden="true">🩷</span></p>
          </aside>
        </section>

        <section className="map-section" id="place" aria-labelledby="map-title">
          <div className="map-copy">
            <p className="eyebrow">مكان اللقاء</p><h2 id="map-title">خطواتكم إلينا<br />تكمّل فرحتنا</h2>
            <p className="hall-note">القاعتان في المبنى نفسه.<br />السيدات في الدور الأرضي والرجال في الدور العلوي.</p>
            <address className="venue-line"><Icon name="location" /><p>{INVITATION.venue}<br />{INVITATION.womenHall} للسيدات في الأسفل<br />{INVITATION.menHall} للرجال في الأعلى<br />{INVITATION.area}</p></address>
            <a href={INVITATION.mapSearchUrl} target="_blank" rel="noopener noreferrer" className="directions-button"><span>افتحوا اتجاهات الوصول</span><Icon name="arrow" /></a>
          </div>
          <div className="map-frame"><VenueMap /></div>
        </section>

        <section className="wishes-section" id="wishes" aria-labelledby="wishes-title">
          <div className="wishes-copy">
            <span className="wish-heart"><Icon name="heart" /></span><p className="eyebrow">ذكرى منكم تبقى معنا</p>
            <h2 id="wishes-title">اتركوا لنا<br />دعوة من القلب</h2>
            <p>كلمة جميلة، دعوة صادقة، أو نصيحة لبداية العمر؛ رسائلكم ستبقى جزءًا عزيزًا من يومنا.</p>
          </div>
          <div className="wishes-panel">
            <div className="wishes-form-card"><WishForm /></div>
            <PublishedWishes />
          </div>
        </section>

        <section className="closing-section" aria-labelledby="closing-title">
          <div className="closing-card">
            <span className="closing-monogram">أ <span className="ampersand">&amp;</span> س</span>
            <p>بارك الله لكما وبارك عليكما</p>
            <h2 id="closing-title">وجمع بينكما في خير</h2>
            <p className="closing-mark">ننتظركم بكل الحب</p>
          </div>
          <CoupleArtwork alt="" />
        </section>
        <footer>
          <div className="footer-line">
            <span className="footer-names">{INVITATION.groom} <span className="ampersand">&amp;</span> {INVITATION.bride}</span>
            <span className="footer-flower">✦</span>
            <time dateTime="2026-12-25">{INVITATION.gregorianDate}</time>
          </div>
          <nav className="footer-nav" aria-label="أقسام الدعوة">
            <a href="#details">الموعد</a>
            <a href="#place">المكان</a>
            <a href="#attendance">الحضور</a>
            <a href="#wishes">رسائلكم</a>
          </nav>
          <p className="footer-credit" lang="en" dir="ltr">
            <a className="footer-credit-link" href="mailto:nadaazzam123@outlook.com">
              <span className="footer-credit-seal" aria-hidden="true">N</span>
              <span className="footer-credit-copy">
                <span className="footer-credit-kicker">made by</span>
                <span className="footer-credit-name">NadaAzzzam</span>
                <span className="footer-credit-role">invitation design</span>
              </span>
            </a>
          </p>
        </footer>
      </main>

      {!opened ? (
        <button
          className={`envelope-stage ${opening ? "is-opening" : ""}`}
          type="button"
          disabled={opening}
          onClick={openInvitation}
        >
          <GlassDoor side="left" onOpened={() => setOpened(true)} />
          <GlassDoor side="right" />
          <span className="glass-prompt">اضغطوا للفتح</span>
        </button>
      ) : null}
    </>
  );
}
