const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const siteOrigin = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export { basePath, siteOrigin };

export const invitation = {
  groom: "أحمد",
  bride: "سلسبيل",
  title: "دعوة عقد قران أحمد وسلسبيل | 25 ديسمبر 2026",
  description:
    "نتشرف بدعوتكم لحضور عقد قران أحمد وسلسبيل يوم الجمعة 25 ديسمبر 2026، الموافق 16 رجب 1448 هـ، من الثالثة والنصف حتى الخامسة مساءً إن شاء الله، في دار مناسبات آل ياسر بالقاهرة الجديدة. قاعة الروضة للسيدات في الدور الأرضي، وقاعة الفردوس للرجال في الدور العلوي.",
  shareDescription:
    "شاركونا فرحتنا يوم الجمعة 25 ديسمبر 2026، من 3:30 إلى 5:00 مساءً، في دار مناسبات آل ياسر بالقاهرة الجديدة.",
  dateTime: "2026-12-25T15:30:00+02:00",
  day: "الجمعة",
  gregorianDate: "25 ديسمبر 2026",
  hijriDate: "16 رجب 1448 هـ",
  time: "من 3:30 إلى 5:00 مساءً",
  timeNote: "إن شاء الله",
  venue: "دار مناسبات آل ياسر",
  womenHall: "قاعة الروضة",
  menHall: "قاعة الفردوس",
  hallNote: "القاعتان في المبنى نفسه، السيدات في الدور الأرضي والرجال في الدور العلوي",
  area: "شارع الجزيرة، التسعين الجنوبي، القاهرة الجديدة",
  coordinates: [30.0061307, 31.4861263] as const,
};

export const searchKeywords = [
  "دعوة عقد قران",
  "عقد قران",
  "كتب كتاب",
  "أحمد وسلسبيل",
  "سلسبيل وأحمد",
  invitation.bride,
  invitation.groom,
  "دعوة زفاف",
  invitation.gregorianDate,
  invitation.hijriDate,
  invitation.venue,
  invitation.womenHall,
  invitation.menHall,
  "دار مناسبات آل ياسر",
  "القاهرة الجديدة",
  "التسعين الجنوبي",
];

export const mapsUrl = "https://maps.app.goo.gl/1co1gwFzgVBiWjMZA?g_st=iw";

export const shareImage = {
  url: `${basePath}/og.jpg`,
  width: 935,
  height: 1024,
  alt: "دعوة عقد قران أحمد وسلسبيل — 25 ديسمبر 2026",
  type: "image/jpeg" as const,
};

export function absoluteUrl(pathname = "/") {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${siteOrigin}${basePath}${path}`;
}

const pageUrl = absoluteUrl("/");
const shareImageUrl = absoluteUrl("/og.jpg");
const coupleNames = `${invitation.groom} و${invitation.bride}`;

export const invitationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${pageUrl}#website`,
      url: pageUrl,
      name: coupleNames,
      description: invitation.description,
      inLanguage: "ar-EG",
    },
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: invitation.title,
      description: invitation.description,
      inLanguage: "ar-EG",
      isPartOf: { "@id": `${pageUrl}#website` },
      about: { "@id": `${pageUrl}#event` },
      primaryImageOfPage: { "@id": `${pageUrl}#share-image` },
      datePublished: "2026-12-05",
      dateModified: "2026-12-05",
    },
    {
      "@type": "ImageObject",
      "@id": `${pageUrl}#share-image`,
      url: shareImageUrl,
      contentUrl: shareImageUrl,
      width: shareImage.width,
      height: shareImage.height,
      caption: shareImage.alt,
      inLanguage: "ar",
    },
    {
      "@type": "Event",
      "@id": `${pageUrl}#event`,
      name: "عقد قران أحمد وسلسبيل",
      description: invitation.description,
      startDate: invitation.dateTime,
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      eventStatus: "https://schema.org/EventScheduled",
      inLanguage: "ar-EG",
      isAccessibleForFree: true,
      image: [shareImageUrl, absoluteUrl("/couple.jpg")],
      url: pageUrl,
      keywords: searchKeywords.join(", "),
      location: {
        "@type": "Place",
        name: invitation.venue,
        hasMap: mapsUrl,
        address: {
          "@type": "PostalAddress",
          streetAddress: "شارع الجزيرة، متفرع من التسعين الجنوبي",
          addressLocality: "القاهرة الجديدة",
          addressRegion: "القاهرة",
          addressCountry: "EG",
        },
        geo: {
          "@type": "GeoCoordinates",
          latitude: invitation.coordinates[0],
          longitude: invitation.coordinates[1],
        },
      },
      organizer: [
        { "@type": "Person", name: invitation.groom },
        { "@type": "Person", name: invitation.bride },
      ],
    },
  ],
};
