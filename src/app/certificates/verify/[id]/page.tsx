"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle, ShieldCheck, Award, Calendar, Hash, User, Building, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface CertRecord {
  id: string;
  student_name: string;
  course_title: string;
  level_name: string;
  issued_date: string;
  verification_hash: string;
}

export default function CertificateVerifyPage() {
  const params = useParams();
  const certId = params?.id as string;

  const [loading, setLoading] = useState(true);
  const [cert, setCert] = useState<CertRecord | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!certId) { Promise.resolve().then(() => { setNotFound(true); setLoading(false); }); return; }
    async function verifyCert() {
      // Try to find by id first, then by verification_hash
      const { data, error } = await supabase
        .from("certificates")
        .select("*")
        .or(`id.eq.${certId},verification_hash.eq.${certId}`)
        .maybeSingle();

      if (error || !data) {
        setNotFound(true);
      } else {
        setCert(data as CertRecord);
      }
      setLoading(false);
    }
    verifyCert();
  }, [certId]);

  const isValid = !notFound && cert !== null;
  const displayDate = cert?.issued_date
    ? new Date(cert.issued_date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : new Date().toLocaleDateString();

  return (
    <div style={{ minHeight: "100vh", background: "var(--navy-800)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem", fontFamily: "var(--font-main)" }}>

      {loading ? (
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", color: "var(--text-muted)", fontSize: "1.1rem" }}>
          <Loader2 size={28} style={{ animation: "spin 1s linear infinite" }} />
          Verifying credential…
        </div>
      ) : (
        <>
          {/* Verification Status Banner */}
          <div style={{ maxWidth: "800px", width: "100%", background: isValid ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)", border: isValid ? "1px solid var(--accent-green)" : "1px solid var(--accent-red)", borderRadius: "12px", padding: "1.5rem", textAlign: "center", marginBottom: "2rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "1rem" }}>
            {isValid ? (
              <CheckCircle size={32} style={{ color: "var(--accent-green)" }} />
            ) : (
              <ShieldCheck size={32} style={{ color: "var(--accent-red)" }} />
            )}
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, color: isValid ? "var(--accent-green)" : "var(--accent-red)", margin: 0 }}>
              {isValid ? "Authentic Credential Verified" : "Invalid or Revoked Credential"}
            </h2>
          </div>

          {isValid && cert && (
            <div style={{ maxWidth: "800px", width: "100%", background: "var(--primary-card)", border: "1px solid var(--primary-border)", borderRadius: "16px", padding: "3rem", boxShadow: "var(--shadow-lg)" }}>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "3rem", flexWrap: "wrap", gap: "2rem" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
                    <Award size={28} style={{ color: "var(--accent-gold)" }} />
                    <span style={{ fontSize: "1.5rem", fontWeight: 900, color: "var(--text-main)", letterSpacing: "-0.5px" }}>Tomorrow Skills</span>
                  </div>
                  <p style={{ color: "var(--text-secondary)", margin: 0 }}>Blockchain-Verified Digital Certificate</p>
                </div>
                <div style={{ background: "var(--primary-dark)", padding: "1rem 1.5rem", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.05)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--text-muted)", fontSize: "0.8rem", marginBottom: "0.25rem", textTransform: "uppercase", letterSpacing: "1px" }}><Hash size={14} /> Credential ID</div>
                  <div style={{ color: "var(--text-main)", fontWeight: 700, fontFamily: "monospace", fontSize: "1.1rem" }}>{cert.verification_hash || certId}</div>
                </div>
              </div>

              {/* Detailed Verification Info */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "1.5rem", marginBottom: "3rem" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem" }}>
                  <div style={{ background: "rgba(0,198,255,0.1)", color: "var(--accent-electric)", padding: "0.75rem", borderRadius: "8px" }}><User size={20} /></div>
                  <div>
                    <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.25rem" }}>Awarded To</div>
                    <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)" }}>{cert.student_name}</div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem" }}>
                  <div style={{ background: "rgba(232,184,75,0.1)", color: "var(--accent-gold)", padding: "0.75rem", borderRadius: "8px" }}><Award size={20} /></div>
                  <div>
                    <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.25rem" }}>For Completing</div>
                    <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)" }}>{cert.course_title}</div>
                    <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>{cert.level_name}</div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem" }}>
                  <div style={{ background: "rgba(16,185,129,0.1)", color: "var(--accent-green)", padding: "0.75rem", borderRadius: "8px" }}><Calendar size={20} /></div>
                  <div>
                    <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.25rem" }}>Issue Date</div>
                    <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)" }}>{displayDate}</div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem" }}>
                  <div style={{ background: "rgba(168,85,247,0.1)", color: "var(--accent-purple)", padding: "0.75rem", borderRadius: "8px" }}><Building size={20} /></div>
                  <div>
                    <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginBottom: "0.25rem" }}>Issuing Authority</div>
                    <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--text-main)" }}>Tomorrow Skills</div>
                    <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>Verified Institution</div>
                  </div>
                </div>
              </div>

              {/* Certificate Preview */}
              <div style={{ position: "relative", width: "100%", paddingBottom: "70%", background: "#111", borderRadius: "8px", overflow: "hidden", border: "1px solid rgba(255,255,255,0.1)" }}>
                <div style={{ position: "absolute", inset: 0, padding: "2rem", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <Award size={24} style={{ color: "var(--accent-gold)" }} />
                      <span style={{ fontSize: "1.2rem", fontWeight: 900, color: "#fff" }}>Tomorrow Skills</span>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.5)", textTransform: "uppercase", letterSpacing: "1px" }}>Certificate ID</div>
                      <div style={{ fontSize: "0.85rem", color: "rgba(255,255,255,0.8)", fontFamily: "monospace" }}>{cert.verification_hash || certId}</div>
                    </div>
                  </div>

                  <div style={{ textAlign: "center", flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                    <div style={{ fontSize: "0.9rem", color: "var(--accent-gold)", textTransform: "uppercase", letterSpacing: "3px", marginBottom: "1.5rem" }}>Certificate of Completion</div>
                    <div style={{ fontSize: "clamp(1.5rem, 4vw, 2.5rem)", fontWeight: 900, color: "#fff", marginBottom: "0.5rem", fontStyle: "italic" }}>{cert.student_name}</div>
                    <div style={{ width: "60%", height: "1px", background: "rgba(255,255,255,0.2)", margin: "0 auto 1.5rem auto" }}></div>
                    <div style={{ fontSize: "1rem", color: "rgba(255,255,255,0.7)", marginBottom: "0.5rem" }}>has successfully completed</div>
                    <div style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--accent-electric)", marginBottom: "0.25rem" }}>{cert.course_title}</div>
                    <div style={{ fontSize: "1rem", color: "#fff" }}>{cert.level_name}</div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                    <div>
                      <div style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.5)", marginBottom: "0.25rem" }}>Date Issued</div>
                      <div style={{ fontSize: "0.9rem", color: "#fff" }}>{displayDate}</div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ width: "120px", height: "1px", background: "rgba(255,255,255,0.3)", marginBottom: "0.5rem" }}></div>
                      <div style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.8)" }}>Academic Director</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <div style={{ marginTop: "2rem", textAlign: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginBottom: "1rem" }}>Powered by Tomorrow Skills Credential Network</p>
        <Link href="/" className="btn-primary">
          Explore Tomorrow Skills
        </Link>
      </div>
    </div>
  );
}
