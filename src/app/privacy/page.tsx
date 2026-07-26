import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Read Tomorrow Skills' Privacy Policy. Learn how we collect, use, and protect your personal data when you use our online learning platform.",
};

export default function PrivacyPolicyPage() {
  const sections = [
    {
      title: "1. Information We Collect",
      body: "We collect information you provide directly to us when creating an account, such as your full name, email address, country, and payment information. We also collect information about your usage of the platform including lesson progress, quiz results, exam scores, and assignment submissions."
    },
    {
      title: "2. How We Use Your Information",
      body: "We use the information we collect to provide, maintain, and improve our services; to process your enrollment and payments; to send you technical notices, updates, and support messages; to track your academic progress and issue certificates; and to communicate with you about courses and platform updates."
    },
    {
      title: "3. Information Sharing",
      body: "We do not sell, trade, or transfer your personally identifiable information to third parties. We may share your information with trusted service providers who assist us in operating our platform, provided they agree to keep this information confidential. We may also disclose information when required by law."
    },
    {
      title: "4. Data Security",
      body: "We implement industry-standard security measures to protect your personal information. Your data is stored securely and all connections are encrypted using SSL/TLS. However, no method of transmission over the Internet is 100% secure, and we cannot guarantee absolute security."
    },
    {
      title: "5. Cookies & Tracking",
      body: "We use cookies and similar tracking technologies to keep you signed in and to enhance your experience on our platform. Session cookies are essential for the platform to function. You can instruct your browser to refuse all cookies, but this may prevent you from logging in and using the service."
    },
    {
      title: "6. Your Rights",
      body: "You have the right to access, update, or delete your personal information at any time through your profile settings. You may also request a copy of the data we hold about you, or request that we delete your account entirely, by contacting us at support@tomorrowskills.co.za."
    },
    {
      title: "7. Children's Privacy",
      body: "Our platform is not intended for children under the age of 13. We do not knowingly collect personal information from children under 13. If you are a parent or guardian and believe your child has provided us with personal information, please contact us immediately at support@tomorrowskills.co.za."
    },
    {
      title: "8. Data Retention",
      body: "We retain your personal information for as long as your account is active or as needed to provide you services. You may request deletion of your data at any time. We may retain certain information for legal or audit purposes even after account deletion."
    },
    {
      title: "9. Changes to This Policy",
      body: "We may update this Privacy Policy from time to time. We will notify you of any significant changes by posting the new Privacy Policy on this page with an updated date and, where appropriate, by sending you an email notification."
    },
    {
      title: "10. Contact Us",
      body: "If you have any questions or concerns about this Privacy Policy or how we handle your data, please contact our Data Protection team at: support@tomorrowskills.co.za"
    }
  ];

  return (
    <div style={{ background: "var(--primary-dark)", minHeight: "100vh" }}>
      <div style={{ maxWidth: "860px", margin: "0 auto", padding: "4rem 2rem 6rem" }}>
        {/* Header */}
        <Link href="/" style={{ color: "var(--accent-electric)", textDecoration: "none", fontSize: "0.9rem", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
          â† Back to Tomorrow Skills
        </Link>

        <div style={{ marginTop: "2.5rem", marginBottom: "3rem", borderBottom: "1px solid var(--primary-border)", paddingBottom: "2rem" }}>
          <h1 style={{ fontSize: "clamp(2rem, 5vw, 3rem)", fontWeight: 900, color: "var(--text-main)", margin: 0 }}>
            Privacy Policy
          </h1>
          <p style={{ color: "var(--text-muted)", marginTop: "0.75rem", fontSize: "0.95rem" }}>
            Last updated: July 2026 &nbsp;|&nbsp; Effective: July 1, 2026 &nbsp;|&nbsp; Tomorrow Skills (Pty) Ltd
          </p>
          <p style={{ color: "var(--text-secondary)", marginTop: "1.25rem", lineHeight: 1.8, fontSize: "0.95rem" }}>
            At Tomorrow Skills, your privacy is important to us. This policy explains what data we collect, 
            why we collect it, and how we protect it. By using our platform, you agree to this policy.
          </p>
        </div>

        {/* Sections */}
        {sections.map((section, i) => (
          <div key={i} style={{
            marginBottom: "2.5rem",
            padding: "1.75rem",
            background: "var(--primary-card)",
            borderRadius: "12px",
            border: "1px solid var(--primary-border)"
          }}>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "0.75rem", color: "var(--text-main)" }}>
              {section.title}
            </h2>
            <p style={{ color: "var(--text-secondary)", lineHeight: 1.85, margin: 0, fontSize: "0.95rem" }}>
              {section.body}
            </p>
          </div>
        ))}

        {/* Footer nav */}
        <div style={{ borderTop: "1px solid var(--primary-border)", paddingTop: "2rem", marginTop: "1rem", display: "flex", gap: "1.5rem", flexWrap: "wrap" }}>
          <Link href="/terms" style={{ color: "var(--accent-electric)", textDecoration: "none", fontWeight: 600, fontSize: "0.9rem" }}>Terms of Service</Link>
          <a href="mailto:support@tomorrowskills.co.za" style={{ color: "var(--text-muted)", textDecoration: "none", fontSize: "0.9rem" }}>Contact: support@tomorrowskills.co.za</a>
        </div>
      </div>
    </div>
  );
}
