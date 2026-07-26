import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Read Tomorrow Skills' Terms of Service. Learn the rules, rights and responsibilities when using our online learning platform.",
};

export default function TermsOfServicePage() {
  const sections = [
    {
      title: "1. Acceptance of Terms",
      body: "By accessing and using Tomorrow Skills, you accept and agree to be bound by these Terms of Service and our Privacy Policy. These terms apply to all visitors, students, and other users who access or use the service. If you do not agree to these terms, please do not use our platform."
    },
    {
      title: "2. Use of the Platform",
      body: "Tomorrow Skills grants you a limited, non-exclusive, non-transferable license to access and use the platform for personal, non-commercial educational purposes only. You agree not to reproduce, distribute, sell, modify, or exploit any content from the platform without our express written permission."
    },
    {
      title: "3. User Accounts",
      body: "You are responsible for maintaining the security of your account and password. You must provide accurate and complete information when creating your account. You are responsible for all activities that occur under your account. You must notify us immediately of any unauthorized access to your account."
    },
    {
      title: "4. Academic Integrity",
      body: "You agree to complete all coursework, quizzes, assignments, and exams independently and honestly. Any form of academic dishonesty â€” including cheating on exams, plagiarism in assignments, or sharing assessment answers â€” will result in immediate termination of your account and revocation of any certificates issued."
    },
    {
      title: "5. T-Coins & Referral Program",
      body: "T-Coins are a virtual in-platform currency with no monetary value. They cannot be exchanged for cash or transferred outside the platform. Tomorrow Skills reserves the right to modify the T-Coin earning rates, referral bonuses, and redemption rules at any time without prior notice. Abuse of the referral system (e.g., creating fake accounts) will result in immediate account suspension."
    },
    {
      title: "6. Payments and Refunds",
      body: "All payments are processed securely through our payment provider. Monthly subscriptions can be cancelled at any time, and you will retain access until the end of the current billing period. One-time purchases are non-refundable unless required by applicable law. We reserve the right to change our pricing with 30 days' notice."
    },
    {
      title: "7. Certificates",
      body: "Certificates are issued upon successful completion of all course requirements, including passing the final exam with a score of 80% or above. Certificates represent academic achievement on our platform and include a unique verification code. Tomorrow Skills is not responsible for how employers or third parties interpret or accept these credentials."
    },
    {
      title: "8. Intellectual Property",
      body: "All content on Tomorrow Skills â€” including video lectures, course materials, assignments, assessments, and platform design â€” is the intellectual property of Tomorrow Skills (Pty) Ltd and is protected by South African and international copyright law. You may not reproduce, modify, or distribute any course content without explicit written permission."
    },
    {
      title: "9. Termination",
      body: "We reserve the right to terminate or suspend your account at any time, without notice, for conduct that we believe violates these Terms of Service, is harmful to other users, or for any other reason at our sole discretion. Upon termination, your right to use the platform will immediately cease."
    },
    {
      title: "10. Disclaimer & Limitation of Liability",
      body: "Tomorrow Skills is provided on an 'as is' basis without warranties of any kind. We make no guarantees regarding the platform's availability, reliability, or suitability for any particular purpose. To the maximum extent permitted by applicable South African law, we shall not be liable for any indirect, incidental, special, or consequential damages."
    },
    {
      title: "11. Governing Law",
      body: "These Terms of Service are governed by and construed in accordance with the laws of the Republic of South Africa. Any disputes arising from or related to these terms shall be subject to the exclusive jurisdiction of the courts of South Africa."
    },
    {
      title: "12. Contact Us",
      body: "If you have any questions or concerns about these Terms of Service, please contact our support team at: support@tomorrowskills.co.za. We will respond within 2 business days."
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
            Terms of Service
          </h1>
          <p style={{ color: "var(--text-muted)", marginTop: "0.75rem", fontSize: "0.95rem" }}>
            Last updated: July 2026 &nbsp;|&nbsp; Effective: July 1, 2026 &nbsp;|&nbsp; Tomorrow Skills (Pty) Ltd
          </p>
          <p style={{ color: "var(--text-secondary)", marginTop: "1.25rem", lineHeight: 1.8, fontSize: "0.95rem" }}>
            Please read these Terms of Service carefully before using Tomorrow Skills. 
            By creating an account or using our platform, you agree to be bound by these terms.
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
          <Link href="/privacy" style={{ color: "var(--accent-electric)", textDecoration: "none", fontWeight: 600, fontSize: "0.9rem" }}>Privacy Policy</Link>
          <a href="mailto:support@tomorrowskills.co.za" style={{ color: "var(--text-muted)", textDecoration: "none", fontSize: "0.9rem" }}>Contact: support@tomorrowskills.co.za</a>
        </div>
      </div>
    </div>
  );
}
