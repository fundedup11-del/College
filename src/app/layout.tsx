import type { Metadata } from "next";
import "./globals.css";

const BASE_URL = "https://www.tomorrowskills.co.za";

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: "Tomorrow Skills | Learn the Future. Build the Future.",
    template: "%s | Tomorrow Skills",
  },
  description: "Tomorrow Skills is an enterprise-level online learning platform offering AI, technology, coding, and professional certifications. Self-paced courses, real exams, and verifiable credentials.",
  keywords: [
    "online learning", "AI courses", "technology certifications", "coding bootcamp",
    "e-learning South Africa", "professional education", "machine learning course",
    "deep learning", "Tomorrow Skills", "online university",
  ],
  authors: [{ name: "Tomorrow Skills", url: BASE_URL }],
  creator: "Tomorrow Skills",
  publisher: "Tomorrow Skills",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "Tomorrow Skills | Learn the Future. Build the Future.",
    description: "An enterprise-level online learning platform offering AI, tech, and professional certifications. Self-paced learning, real exams, and blockchain-verified credentials.",
    url: BASE_URL,
    siteName: "Tomorrow Skills",
    type: "website",
    locale: "en_ZA",
    images: [
      {
        url: "/logo.jpg",
        width: 1200,
        height: 630,
        alt: "Tomorrow Skills - Online Learning Platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Tomorrow Skills | Learn the Future. Build the Future.",
    description: "Earn real certifications in AI, coding, and technology. Start learning for free today.",
    images: ["/logo.jpg"],
  },
  alternates: {
    canonical: BASE_URL,
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/logo.jpg", type: "image/jpeg" },
    ],
    apple: "/logo.jpg",
  },
  verification: {
    // Add your Google Search Console verification code here after Step 3 below
    // google: "YOUR_GOOGLE_VERIFICATION_CODE",
  },
};

// JSON-LD Structured Data — tells Google exactly what this site is
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${BASE_URL}/#website`,
      "url": BASE_URL,
      "name": "Tomorrow Skills",
      "description": "An enterprise-level online learning platform offering AI, tech, and professional certifications.",
      "inLanguage": "en",
      "potentialAction": {
        "@type": "SearchAction",
        "target": {
          "@type": "EntryPoint",
          "urlTemplate": `${BASE_URL}/catalog?q={search_term_string}`,
        },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "Organization",
      "@id": `${BASE_URL}/#organization`,
      "name": "Tomorrow Skills",
      "url": BASE_URL,
      "logo": {
        "@type": "ImageObject",
        "url": `${BASE_URL}/logo.jpg`,
        "width": 512,
        "height": 512,
      },
      "sameAs": [],
      "description": "Tomorrow Skills is an online learning platform offering certifications in AI, technology, coding, and professional skills.",
      "contactPoint": {
        "@type": "ContactPoint",
        "contactType": "customer support",
        "availableLanguage": "English",
      },
    },
    {
      "@type": "EducationalOrganization",
      "@id": `${BASE_URL}/#edu`,
      "name": "Tomorrow Skills",
      "url": BASE_URL,
      "description": "A professional online university offering internationally recognized certifications in technology and AI.",
      "hasOfferCatalog": {
        "@type": "OfferCatalog",
        "name": "Tomorrow Skills Courses",
        "url": `${BASE_URL}/catalog`,
      },
    },
  ],
};

import { Providers } from "@/context/Providers";
import { AuthHashHandler } from "@/components/AuthHashHandler";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
        <meta name="theme-color" content="#04080f" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* JSON-LD Structured Data for Google Rich Results */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        <Providers>
          <AuthHashHandler />
          {children}
        </Providers>
      </body>
    </html>
  );
}
