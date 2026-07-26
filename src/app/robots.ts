import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = 'https://www.tomorrowskills.co.za';

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/catalog', '/register', '/login', '/privacy', '/terms'],
        disallow: [
          '/dashboard/',
          '/instructor/',
          '/api/',
          '/auth/',
          '/parent/',
          '/admin/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
