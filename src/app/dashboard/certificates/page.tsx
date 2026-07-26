"use client";

import React, { useState, useEffect } from "react";
import styles from "./certificates.module.css";
import Link from "next/link";
import Image from 'next/image';
import { Award, Download, ExternalLink, Link as LinkIcon, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import jsPDF from "jspdf";

interface CertRecord {
  id: string;
  verification_hash: string;
  issued_date: string;
  cert_title: string;
  student_name: string;
  course_title: string;
  level_name: string;
}

// Load any image URL as a base64 data URI (needed for jsPDF)
const loadImageAsBase64 = (url: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      c.getContext("2d")!.drawImage(img, 0, 0);
      resolve(c.toDataURL("image/jpeg", 1.0));
    };
    img.onerror = () => resolve(""); // graceful fallback
    img.src = url + "?t=" + Date.now();
  });

// Draw a gold L-corner at (x,y) rotated by CSS transform equivalent
const drawCorner = (pdf: jsPDF, x: number, y: number, size: number, rx: number, ry: number) => {
  pdf.setFillColor(201, 168, 76);
  pdf.rect(x, y, rx, size / 4, "F"); // horizontal arm
  pdf.rect(x, y, size / 4, ry, "F"); // vertical arm
};

const generateCertificatePDF = async (cert: CertRecord, studentName: string) => {
  const W = 297; const H = 210; // A4 landscape mm
  const GOLD = [201, 168, 76] as const;
  const NAVY = [11, 29, 58] as const;
  const WHITE = [255, 255, 255] as const;
  const GOLD_LIGHT = [240, 208, 120] as const;
  const GOLD_DIM = [160, 130, 60] as const;
  const GREY = [200, 200, 200] as const;

  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  // === BACKGROUND ===
  pdf.setFillColor(...NAVY);
  pdf.rect(0, 0, W, H, "F");

  // Subtle center radial effect (lighter navy rectangle behind content)
  pdf.setFillColor(18, 48, 102);
  pdf.ellipse(W / 2, H / 2 - 10, 100, 60, "F");

  // === GOLD TOP + BOTTOM BARS ===
  pdf.setFillColor(...GOLD);
  pdf.rect(0, 0, W, 5, "F");
  pdf.rect(0, H - 5, W, 5, "F");

  // === OUTER GOLD BORDER ===
  pdf.setDrawColor(...GOLD);
  pdf.setLineWidth(1.2);
  pdf.rect(8, 8, W - 16, H - 16);
  // === INNER THIN BORDER ===
  pdf.setLineWidth(0.4);
  pdf.rect(12, 12, W - 24, H - 24);

  // === GOLD CORNER ORNAMENTS ===
  const cs = 20; // corner size
  const ct = 4;  // corner thickness
  // Top-left
  pdf.setFillColor(...GOLD);
  pdf.rect(0, 0, cs, ct, "F"); pdf.rect(0, 0, ct, cs, "F");
  // Top-right
  pdf.rect(W - cs, 0, cs, ct, "F"); pdf.rect(W - ct, 0, ct, cs, "F");
  // Bottom-left
  pdf.rect(0, H - ct, cs, ct, "F"); pdf.rect(0, H - cs, ct, cs, "F");
  // Bottom-right
  pdf.rect(W - cs, H - ct, cs, ct, "F"); pdf.rect(W - ct, H - cs, ct, cs, "F");

  // === LOGO ===
  try {
    const logoB64 = await loadImageAsBase64("/logo.jpg");
    if (logoB64) {
      pdf.addImage(logoB64, "JPEG", W / 2 - 14, 16, 28, 28);
    }
  } catch { /* no logo fallback */ }

  // === ORG NAME ===
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(13);
  pdf.setTextColor(...GOLD);
  pdf.text("TOMORROW SKILLS", W / 2, 52, { align: "center" });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6.5);
  pdf.setTextColor(...GOLD_DIM);
  pdf.text("LEARN TODAY  ·  LEAD TOMORROW", W / 2, 57, { align: "center" });

  // Divider
  pdf.setDrawColor(...GOLD);
  pdf.setLineWidth(0.3);
  pdf.line(W / 2 - 35, 61, W / 2 + 35, 61);

  // === MAIN TITLE ===
  pdf.setFont("times", "bold");
  pdf.setFontSize(24);
  pdf.setTextColor(...WHITE);
  pdf.text("CERTIFICATE OF COMPLETION", W / 2, 76, { align: "center" });

  // === THIS CERTIFIES THAT ===
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  pdf.setTextColor(...GREY);
  pdf.text("T H I S   C E R T I F I E S   T H A T", W / 2, 88, { align: "center" });

  // === STUDENT NAME (cursive italic times) ===
  pdf.setFont("times", "bolditalic");
  pdf.setFontSize(38);
  pdf.setTextColor(...GOLD_LIGHT);
  pdf.text(studentName, W / 2, 108, { align: "center" });

  // === HAS SUCCESSFULLY COMPLETED ===
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7);
  pdf.setTextColor(...GREY);
  pdf.text("HAS SUCCESSFULLY COMPLETED ALL REQUIREMENTS OF", W / 2, 117, { align: "center" });

  // === COURSE NAME ===
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(13);
  pdf.setTextColor(...WHITE);
  const courseText = `${cert.course_title}  —  ${cert.level_name}`;
  pdf.text(courseText, W / 2, 128, { align: "center" });

  // === SEPARATOR ===
  pdf.setDrawColor(...GOLD);
  pdf.setLineWidth(0.2);
  pdf.line(W / 2 - 50, 134, W / 2 + 50, 134);

  // === FOOTER: DATE | SEAL CIRCLE | INSTRUCTOR ===
  const footerY = 163;
  const lineY = footerY - 6;

  // --- Date (left) ---
  const dateStr = cert.issued_date
    ? new Date(cert.issued_date).toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" })
    : "N/A";
  pdf.setDrawColor(...GOLD);
  pdf.setLineWidth(0.4);
  pdf.line(45, lineY, 105, lineY);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...WHITE);
  pdf.text(dateStr, 75, footerY, { align: "center" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6.5);
  pdf.setTextColor(...GOLD_DIM);
  pdf.text("DATE OF COMPLETION", 75, footerY + 6, { align: "center" });

  // --- Seal circle (center) ---
  pdf.setFillColor(17, 51, 102);
  pdf.setDrawColor(...GOLD);
  pdf.setLineWidth(1.5);
  pdf.circle(W / 2, footerY - 2, 17, "FD");
  // Inner ring
  pdf.setLineWidth(0.5);
  pdf.circle(W / 2, footerY - 2, 14, "D");
  // Logo inside seal
  try {
    const logoB64 = await loadImageAsBase64("/logo.jpg");
    if (logoB64) {
      pdf.addImage(logoB64, "JPEG", W / 2 - 9, footerY - 11, 18, 18);
    }
  } catch { /* fallback */ }

  // --- Instructor (right) ---
  pdf.setDrawColor(...GOLD);
  pdf.setLineWidth(0.4);
  pdf.line(192, lineY, 252, lineY);
  pdf.setFont("times", "italic");
  pdf.setFontSize(20);
  pdf.setTextColor(...GOLD_LIGHT);
  pdf.text("T. Skills", 222, footerY, { align: "center" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6.5);
  pdf.setTextColor(...GOLD_DIM);
  pdf.text("LEAD INSTRUCTOR", 222, footerY + 6, { align: "center" });

  // === VERIFICATION ID ===
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(4.5);
  pdf.setTextColor(80, 65, 25);
  pdf.text(`ID: ${cert.verification_hash}`, W - 14, H - 7, { align: "right" });

  pdf.save(`${cert.cert_title.replace(/\s+/g, "_")}_Certificate.pdf`);
};

export default function CertificatesPage() {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [certs, setCerts] = useState<CertRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState("Student");
  const [displayName, setDisplayName] = useState("");
  const [editingName, setEditingName] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      let name = user.user_metadata?.full_name || user.email?.split("@")[0] || "Student";
      const { data: profileData } = await supabase
        .from("students").select("full_name").eq("id", user.id).maybeSingle();
      if (profileData?.full_name) name = profileData.full_name;

      setStudentName(name);
      setDisplayName(name);

      const { data } = await supabase
        .from("certificates")
        .select("id, verification_hash, issued_date, cert_title, student_name, course_title, level_name")
        .eq("student_id", user.id)
        .order("issued_date", { ascending: false });

      setCerts(data ?? []);
      setLoading(false);
    };
    load();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleDownloadPDF = async (cert: CertRecord) => {
    showToast("Generating professional certificate PDF...");
    try {
      await generateCertificatePDF(cert, studentName);
      showToast("Certificate downloaded successfully!");
    } catch (err) {
      console.error(err);
      showToast("Error generating PDF. Please try again.");
    }
  };

  const handleShareLinkedIn = (verifyId: string) => {
    const url = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.origin + "/certificates/verify/" + verifyId)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCopyLink = (verifyId: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/certificates/verify/${verifyId}`)
      .then(() => showToast("Verification link copied!"))
      .catch(() => showToast("Failed to copy link."));
  };

  const saveName = () => { setStudentName(displayName); setEditingName(false); showToast("Name updated!"); };

  return (
    <div className={styles.page}>
      {toastMessage && (
        <div style={{ position: "fixed", bottom: "20px", right: "20px", background: "#1e293b", color: "#fff", padding: "1rem 1.5rem", borderRadius: "8px", zIndex: 1000, boxShadow: "0 8px 32px rgba(0,0,0,0.4)", fontWeight: 500, fontSize: "0.9rem", border: "1px solid rgba(201,168,76,0.3)" }}>
          {toastMessage}
        </div>
      )}

      <div className={styles.header}>
        <div>
          <h1 className={styles.title}><Award size={24} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> My Certificates</h1>
          <p className={styles.subtitle}>Verified credentials earned through your hard work</p>
        </div>
      </div>

      {/* Name customisation */}
      <div style={{ background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "10px", padding: "1.25rem 1.5rem" }}>
        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginBottom: "0.4rem", textTransform: "uppercase", letterSpacing: "0.07em" }}>Name printed on your certificate</div>
        {editingName ? (
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <input value={displayName} onChange={e => setDisplayName(e.target.value)}
              style={{ background: "var(--primary-dark)", border: "1px solid #c9a84c", borderRadius: "6px", color: "var(--text-main)", padding: "0.5rem 0.75rem", fontSize: "1rem", flex: 1, outline: "none" }} />
            <button className="btn-primary btn-sm" onClick={saveName}>Save</button>
            <button className="btn-ghost btn-sm" onClick={() => { setEditingName(false); setDisplayName(studentName); }}>Cancel</button>
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
            <span style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)" }}>{studentName}</span>
            <button className="btn-ghost btn-sm" onClick={() => setEditingName(true)}>Edit Name</button>
          </div>
        )}
      </div>

      {/* Certificates */}
      <div className={styles.issuedSection}>
        <h2 className={styles.sectionLabel}>Issued Certificates ({loading ? "..." : certs.length})</h2>

        {loading ? (
          <div style={{ background: "var(--primary-card)", padding: "3rem", borderRadius: "8px", textAlign: "center", color: "var(--text-muted)" }}>
            <RefreshCw size={24} style={{ margin: "0 auto 1rem", display: "block", opacity: 0.5 }} />
            Loading your certificates...
          </div>
        ) : certs.length === 0 ? (
          <div style={{ background: "var(--primary-card)", padding: "3rem", borderRadius: "8px", textAlign: "center", color: "var(--text-muted)" }}>
            <Award size={48} style={{ margin: "0 auto 1rem", display: "block", opacity: 0.3 }} />
            <p style={{ fontWeight: 600, color: "var(--text-main)", marginBottom: "0.5rem" }}>No Certificates Yet</p>
            <p>Pass your level exams to earn verified credentials!</p>
            <Link href="/dashboard/exams" className="btn-primary" style={{ marginTop: "1.5rem", display: "inline-flex", alignItems: "center", gap: "0.5rem", textDecoration: "none" }}>Go to Exams &rarr;</Link>
          </div>
        ) : (
          <div className={styles.certGrid}>
            {certs.map((cert) => (
              <div key={cert.id} className={styles.certCard}>

                {/* HTML PREVIEW */}
                <div className={styles.certTemplateWrapper}>
                  <div className={styles.certBg} />
                  <div className={styles.certTopBar} />
                  <div className={styles.certBottomBar} />
                  <div className={styles.certCornerTL} />
                  <div className={styles.certCornerTR} />
                  <div className={styles.certCornerBL} />
                  <div className={styles.certCornerBR} />

                  <div className={styles.certInner}>
                    <div className={styles.certHeader}>
                      <Image src="/logo.jpg" alt="Tomorrow Skills" className={styles.certLogoImg} onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} width={72} height={72} unoptimized />
                      <div className={styles.certOrgName}>Tomorrow Skills</div>
                      <div className={styles.certOrgTagline}>Learn Today · Lead Tomorrow</div>
                      <div className={styles.certDivider} />
                      <div className={styles.certMainTitle}>Certificate of Completion</div>
                    </div>

                    <div className={styles.certBody}>
                      <div className={styles.certPresentedTo}>This certifies that</div>
                      <div className={styles.certStudentName}>{studentName}</div>
                      <div className={styles.certCompletedText}>has successfully completed all requirements of</div>
                      <div className={styles.certCourseName}>{cert.course_title} — {cert.level_name}</div>
                    </div>

                    <div className={styles.certFooter}>
                      <div className={styles.certFooterItem}>
                        <div className={styles.certDate}>
                          {cert.issued_date ? new Date(cert.issued_date).toLocaleDateString("en-ZA", { year: "numeric", month: "long", day: "numeric" }) : "N/A"}
                        </div>
                        <div className={styles.certFooterLabel}>Date of Completion</div>
                      </div>
                      <div className={styles.certSeal}>
                        <Image src="/logo.jpg" alt="seal" style={{ borderRadius: "50%", objectFit: "cover" }} onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} width={36} height={36} unoptimized />
                      </div>
                      <div className={styles.certFooterItem}>
                        <div className={styles.certSignature}>T. Skills</div>
                        <div className={styles.certFooterLabel}>Lead Instructor</div>
                      </div>
                    </div>
                  </div>
                  <div className={styles.certId}>ID: {cert.verification_hash}</div>
                </div>

                {/* ACTIONS */}
                <div className={styles.certActions}>
                  <button className="btn-primary btn-sm" onClick={() => handleDownloadPDF(cert)}>
                    <Download size={14} style={{ marginRight: "0.5rem" }} /> Download PDF
                  </button>
                  <button className="btn-outline btn-sm" onClick={() => handleShareLinkedIn(cert.verification_hash)}>
                    <ExternalLink size={14} style={{ marginRight: "0.5rem" }} /> Share LinkedIn
                  </button>
                  <button className="btn-ghost btn-sm" onClick={() => handleCopyLink(cert.verification_hash)}>
                    <LinkIcon size={14} style={{ marginRight: "0.5rem" }} /> Copy Link
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}