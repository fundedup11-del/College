"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from 'next/image';
import styles from "./page.module.css";
import { supabase } from "@/lib/supabase";
import { isFreePrice } from "@/lib/catalog";
import { DynamicIcon } from "@/components/DynamicIcon";
import { Rocket, Building, GraduationCap, Smartphone, ClipboardCheck, Globe, Users, Award, Scroll, Clock, Video, ShieldCheck, Search, BookOpen, Zap, ClipboardList, Map, Trophy, MessageSquare, Star, Lock, ExternalLink } from "lucide-react";

export default function Home() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live data from the backend (no mock content).
  const [courses, setCourses] = useState<Array<{ id: string; code: string; title: string; desc: string; price: string; duration: string; students: string; iconName: string; color: string; cover_image?: string }>>([]);
  const [testimonials, setTestimonials] = useState<Array<{ text: string; rating: number; color: string }>>([]);
  const [stats, setStats] = useState<Array<{ number: string; label: string; icon: React.ReactNode }>>([]);

  useEffect(() => {
    (async () => {
      const accent = ["var(--accent-electric)", "var(--accent-purple)", "var(--accent-gold)", "var(--accent-green)", "var(--accent-orange)", "var(--accent-red)"];

      // Published courses for the curriculum showcase.
      const { data: courseRows } = await supabase
        .from("courses")
        .select("*")
        .or("published.eq.true,published.is.null")
        .order("created_at", { ascending: false })
        .limit(6);
      setCourses(
        (courseRows || []).map((c: any, i: number) => ({
          id: c.id,
          code: c.code || "",
          title: c.title || "Untitled",
          desc: c.subtitle || "",
          price: isFreePrice(c.price) ? "Free" : c.price,
          duration: c.duration || "Self-paced",
          students: (c.enrolled || 0).toLocaleString(),
          iconName: c.icon || "BookOpen",
          color: c.color || accent[i % accent.length],
          cover_image: c.cover_image || "",
        }))
      );

      // Real platform stats.
      const [studentsC, coursesC, certsC, levelsC, lessonsC, locRows] = await Promise.all([
        supabase.from("students").select("id", { count: "exact", head: true }),
        supabase.from("courses").select("id", { count: "exact", head: true }),
        supabase.from("certificates").select("id", { count: "exact", head: true }),
        supabase.from("course_levels").select("id", { count: "exact", head: true }),
        supabase.from("lessons").select("id", { count: "exact", head: true }),
        supabase.from("students").select("location"),
      ]);
      const countries = new Set((locRows.data || []).map((r: any) => (r.location || "").trim()).filter(Boolean)).size;
      setStats([
        { number: `${studentsC.count ?? 0}`, label: "Enrolled Students", icon: <Users size={22} /> },
        { number: `${countries}`, label: "Countries Reached", icon: <Globe size={22} /> },
        { number: `${coursesC.count ?? 0}`, label: "Courses Available", icon: <BookOpen size={22} /> },
        { number: `${levelsC.count ?? 0}`, label: "Certification Levels", icon: <Award size={22} /> },
        { number: `${lessonsC.count ?? 0}`, label: "Lessons", icon: <Video size={22} /> },
        { number: `${certsC.count ?? 0}`, label: "Certificates Issued", icon: <Scroll size={22} /> },
      ]);

      // Real course reviews (shown anonymously — student names are not public).
      const { data: reviewRows } = await supabase
        .from("course_reviews")
        .select("rating, review_text, created_at")
        .not("review_text", "is", null)
        .order("created_at", { ascending: false })
        .limit(6);
      setTestimonials(
        (reviewRows || [])
          .filter((r: any) => (r.review_text || "").trim().length > 0)
          .map((r: any, i: number) => ({ text: r.review_text, rating: r.rating || 5, color: accent[i % accent.length] }))
      );
    })();
  }, []);

  return (
    <>
      {/* -- NAV -- */}
      <header className={styles.nav}>
        <div className={`container ${styles.navInner}`}>
          <Link href="/" className={styles.navLogo}>
            <Image src="/logo.jpg" alt="Tomorrow Skills Logo" width={42} height={42} style={{ objectFit: "contain", borderRadius: "8px" }} unoptimized />
            <div className={styles.navLogoGroup}>
              <span className={styles.navLogoText}>
                Tomorrow <span className={styles.navLogoLight}>Skills</span>
              </span>
              <span className={styles.navLogoTagline}>Learn the Future. Build the Future.</span>
            </div>
          </Link>

          <nav className={styles.navLinks}>
            <Link href="/catalog" className={styles.navLink}>Catalog</Link>
            <Link href="#courses" className={styles.navLink}>Courses</Link>
            <Link href="#features" className={styles.navLink}>Features</Link>
            <Link href="#certifications" className={styles.navLink}>Certifications</Link>
            <Link href="#enterprise" className={styles.navLink}>Enterprise</Link>
            <Link href="/login" className={styles.navLink}>Sign In</Link>
            <Link href="/register" className="btn-primary btn-sm">Enroll Free</Link>
          </nav>

          {/* Mobile menu button */}
          <button className={`${styles.navMobileToggle} ${mobileMenuOpen ? 'open' : ''}`} aria-label="Toggle menu" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>

        {/* Mobile menu */}
        <div className={`${styles.navMobileMenu} ${mobileMenuOpen ? 'open' : ''}`}>
          <Link href="/catalog" className={styles.navMobileLink} onClick={() => setMobileMenuOpen(false)}><Search size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Catalog</Link>
          <Link href="#courses" className={styles.navMobileLink} onClick={() => setMobileMenuOpen(false)}><BookOpen size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Courses</Link>
          <Link href="#features" className={styles.navMobileLink} onClick={() => setMobileMenuOpen(false)}><Zap size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Features</Link>
          <Link href="#certifications" className={styles.navMobileLink} onClick={() => setMobileMenuOpen(false)}><Award size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Certifications</Link>
          <Link href="#enterprise" className={styles.navMobileLink} onClick={() => setMobileMenuOpen(false)}><Building size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Enterprise</Link>
          <div className={styles.navMobileDivider}></div>
          <Link href="/login" className={styles.navMobileLink} onClick={() => setMobileMenuOpen(false)}><ShieldCheck size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.5rem" }} /> Sign In</Link>
            <Link href="/register" className="btn-gold w-full" style={{ textAlign: "center", marginTop: "0.5rem" }} onClick={() => setMobileMenuOpen(false)}>
              Enroll Free &rarr;
            </Link>
        </div>
      </header>

      {/* -- HERO -- */}
      <section className={styles.hero}>
        <div className={styles.heroBg}>
          <div className={styles.heroOrb1}></div>
          <div className={styles.heroOrb2}></div>
          <div className={styles.heroOrb3}></div>
          <div className={styles.heroGrid}></div>
          <div className={styles.heroScanLine}></div>
        </div>

        <div className={`container ${styles.heroContent}`}>
          <div className={styles.heroLeft}>
            <div className="section-tag animate-fade-in">
              <span style={{fontFamily: 'var(--font-serif)', fontStyle: 'italic', marginRight: '0.4rem'}}>Learn the Future.</span> Build the Future.
            </div>

            <h1 className={`${styles.heroTitle} heading-xl animate-fade-in`}>
              Real skills in{" "}
              <span className="text-gradient">AI & Technology</span>
              {" "}that get you hired
            </h1>

            <p className={`${styles.heroSubtitle} animate-fade-in`}>
              Tomorrow Skills is a practical learning platform for AI, data, and digital skills.
              Learn with project-based lessons, complete real assessments, and earn credentials employers can verify.
            </p>

            <div className={`${styles.heroCTAs} animate-fade-in`}>
              <Link href="/register" className="btn-primary btn-lg">
                Start for Free &rarr;
              </Link>
              <Link href="#courses" className="btn-outline btn-lg">
                Browse Courses
              </Link>
            </div>

            <div className={styles.heroPills}>
              {[
                { icon: <GraduationCap size={16} />, text: "Blockchain Certified" },
                { icon: <ClipboardCheck size={16} />, text: "Proctored Exams" },
                { icon: <Smartphone size={16} />, text: "Mobile-First" },
                { icon: <Award size={16} />, text: "6-Level Path" },
              ].map((p, i) => (
                <span key={i} className={styles.heroPill}>
                  <span className={styles.heroPillIcon}>{p.icon}</span> {p.text}
                </span>
              ))}
            </div>

            <div className={styles.heroTrust}>
              <div className={styles.heroTrustAvatars}>
                {["S", "A", "T", "M", "K"].map((l, i) => (
                  <div key={i} className={styles.heroAvatar} style={{ background: `hsl(${i * 60}, 70%, 50%)`, zIndex: 5 - i }}>
                    {l}
                  </div>
                ))}
              </div>
              <p className={styles.heroTrustText}>
                Learners from around the world already enrolled — come join them
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* -- STATS BAR -- */}
      <section className={styles.statsBar}>
        <div className="container">
          <div className={styles.statsBarInner}>
            {stats.map((s, i) => (
              <div key={i} className={styles.statsBarItem}>
                <span className={styles.statsBarIcon}>{s.icon}</span>
                <div>
                  <div className={styles.statsBarNumber}>{s.number}</div>
                  <div className={styles.statsBarLabel}>{s.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* -- COURSES -- */}
      <section id="courses" className={`section ${styles.coursesSection}`}>
        <div className="container">
          <div className={`text-center ${styles.sectionHeader}`}>
            <div className="section-tag"><BookOpen size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.4rem" }} /> Our Curriculum</div>
            <h2 className={`${styles.sectionTitle} heading-lg`}>
              Explore Our <span className="text-gradient">Courses</span>
            </h2>
            <p className={styles.sectionSubtitle}>
              Each course is broken into levels — start wherever you are, move at your pace,
              and earn a certificate once you pass the exam.
            </p>
          </div>

          <div className={`grid-3 ${styles.coursesGrid}`}>
            {courses.length === 0 ? (
              <p style={{ color: "var(--text-muted)", gridColumn: "1 / -1", textAlign: "center" }}>
                New courses are on the way. <Link href="/catalog" style={{ color: "var(--brand-gold)" }}>Browse the catalog &rarr;</Link>
              </p>
            ) : courses.map((course, i) => (
              <div key={course.id || i} className={styles.courseCard} style={{ overflow: "hidden", display: "flex", flexDirection: "column" }}>
                {course.cover_image ? (
                  <div style={{ width: "100%", height: "160px", background: `url(${course.cover_image}) center/cover no-repeat`, borderBottom: "1px solid var(--primary-border)" }} />
                ) : (
                  <div className={styles.courseCardGlow} style={{ background: course.color }}></div>
                )}
                <div style={{ padding: course.cover_image ? "1.5rem" : "0", flex: 1, display: "flex", flexDirection: "column" }}>
                  <div className={styles.courseCardHeader}>
                    <div className={styles.courseCardIcon} style={{ background: `${course.color}20`, color: course.color }}>
                      <DynamicIcon name={course.iconName} size={28} />
                    </div>
                    <div>
                      <span className={styles.courseCardCode}>{course.code}</span>
                    </div>
                  </div>
                  <h3 className={styles.courseCardTitle} style={{ marginTop: course.cover_image ? "0.5rem" : "0" }}>{course.title}</h3>
                <p className={styles.courseCardDesc}>{course.desc}</p>
                <div className={styles.courseCardMeta}>
                  <span><Clock size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.25rem" }} /> {course.duration}</span>
                  <span><Users size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.25rem" }} /> {course.students} enrolled</span>
                </div>
                  <div className={styles.courseCardFooter} style={{ marginTop: "auto" }}>
                    <span className={styles.courseCardPrice} style={{ color: course.color }}>{course.price}</span>
                    <Link href={`/catalog/${course.id}`} className="btn-outline btn-sm">View Course</Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className={`text-center ${styles.coursesAction}`}>
            <Link href="/catalog" className="btn-primary btn-lg">
              View Full Catalog &rarr;
            </Link>
          </div>
        </div>
      </section>

      {/* -- FEATURES SECTION -- */}
      <section id="features" className={`section ${styles.featuresSection}`}>
        <div className="container">
          <div className={`text-center ${styles.sectionHeader}`}>
            <div className="section-tag"><Zap size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.4rem" }} /> Platform Features</div>
            <h2 className={`${styles.sectionTitle} heading-lg`}>
              Everything You Need to <span className="text-gradient">Succeed</span>
            </h2>
            <p className={styles.sectionSubtitle}>
              Built for serious learners — not just a video library. Every feature is designed to help you go from learning to earning.
            </p>
          </div>
          <div className="grid-3">
            {[
              { icon: <Video size={24} />, title: "Live & Recorded Sessions", desc: "Watch pre-recorded lessons or join live sessions with instructors and mentors in one place." },
              { icon: <ClipboardCheck size={24} />, title: "Proctored Examinations", desc: "Complete real proctored exams at the end of each level. Pass with 80%+ to unlock your verified certificate." },
              { icon: <Award size={24} />, title: "Verifiable Credentials", desc: "Every credential is issued with a unique ID and QR code employers can verify instantly." },
              { icon: <Trophy size={24} />, title: "Practical Projects", desc: "Hands-on assignments and real-world mini-projects build the skills employers want." },
              { icon: <Users size={24} />, title: "Community Support", desc: "Work with fellow learners, get peer feedback, and access our support team when you need it." },
              { icon: <ShieldCheck size={24} />, title: "Smart Learning Tools", desc: "AI-assisted study guidance, assignment feedback, and progress tracking help you stay on track." },
            ].map((f, i) => (
              <div key={i} className={styles.featureCard}>
                <div className={styles.featureIcon}>{f.icon}</div>
                <h3 className={styles.featureTitle}>{f.title}</h3>
                <p className={styles.featureDesc}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* -- CERTIFICATION -- */}
      <section id="certifications" className={`section ${styles.certSection}`}>
        <div className="container">
          <div className={`grid-2 ${styles.certInner}`}>
            <div className={styles.certLeft}>
              <div className="section-tag"><Award size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.4rem" }} /> Certifications</div>
              <h2 className={styles.sectionTitle}>
                Credentials That <span className="text-gradient">Actually Matter</span>
              </h2>
              <p className={styles.certDesc}>
                Pass your proctored exam with 80% or higher and your certificate is issued on the spot.
                Every credential is recorded on the blockchain — it cannot be faked, and any employer
                can verify it in seconds using the QR code or your unique credential link.
              </p>
              <ul className={styles.certFeatures}>
                {[
                  { icon: <ShieldCheck size={18} />, text: "Blockchain-verified with unique credential ID" },
                  { icon: <Search size={18} />, text: "QR code for instant employer verification" },
                  { icon: <Globe size={18} />, text: "Shareable to any employer or institution" },
                  { icon: <ExternalLink size={18} />, text: "One-click share to LinkedIn & GitHub" },
                  { icon: <Smartphone size={18} />, text: "Digital wallet-ready, mobile-accessible" },
                  { icon: <Lock size={18} />, text: "Tamper-proof and permanently verifiable" },
                ].map((item, i) => (
                  <li key={i} className={styles.certFeatureItem}>
                    <span style={{ display: "flex" }}>{item.icon}</span>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
              <Link href="/register" className="btn-gold">
                Start Earning Certificates &rarr;
              </Link>
            </div>

            <div className={styles.certRight}>
              <div className={styles.certTemplateWrapper}>
                <div style={{ width: "100%", height: "100%", background: "var(--brand-navy)", borderRadius: "12px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2.5rem", gap: "1rem", position: "relative", overflow: "hidden" }}>
                  <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "4px", background: "linear-gradient(90deg, var(--brand-navy-mid), var(--brand-gold))" }}></div>
                  <Image src="/logo.jpg" alt="Tomorrow Skills" width={60} height={60} style={{ objectFit: "contain", borderRadius: "12px", opacity: 0.9 }} unoptimized />
                  <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: "0.65rem", letterSpacing: "0.15em", color: "var(--brand-gold)", textTransform: "uppercase", fontWeight: 700, marginBottom: "0.5rem" }}>Tomorrow Skills</div>
                    <div style={{ fontSize: "1.1rem", fontWeight: 900, color: "#FFFFFF", marginBottom: "0.25rem" }}>Certificate of Achievement</div>
                    <div style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.5)" }}>This certifies that</div>
                  </div>
                  <div style={{ fontFamily: "Georgia, serif", fontSize: "1.8rem", fontWeight: 700, color: "var(--brand-gold)", borderBottom: "1px solid rgba(201,150,90,0.3)", paddingBottom: "0.5rem", width: "100%", textAlign: "center" }}>Your Name Here</div>
                  <div style={{ fontSize: "0.85rem", color: "rgba(255,255,255,0.6)", textAlign: "center", maxWidth: "300px", lineHeight: 1.6 }}>has completed the course <strong style={{ color: "#fff" }}>Artificial Intelligence Fundamentals</strong> with a verified score of 92% and has earned this credential.</div>
                  <div style={{ display: "flex", gap: "1.5rem", marginTop: "0.75rem" }}>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Issued</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--brand-gold)", fontWeight: 600 }}>{new Date().toLocaleDateString("en-ZA")}</div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Credential ID</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--brand-gold)", fontWeight: 600 }}>TS-2026-0471</div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Verified</div>
                      <div style={{ fontSize: "0.75rem", color: "#10B981", fontWeight: 600 }}>&#10003; Blockchain</div>
                    </div>
                  </div>
                  <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "3px", background: "linear-gradient(90deg, var(--brand-gold), var(--brand-navy-mid))" }}></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* -- HOW IT WORKS -- */}
      <section className={`section ${styles.howSection}`}>
        <div className="container">
          <div className={`text-center ${styles.sectionHeader}`}>
            <div className="section-tag" style={{ background: "#f8f9fa", color: "#666", border: "1px solid #eaeaea", textTransform: "uppercase", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.05em", padding: "0.4rem 1rem", borderRadius: "99px", display: "inline-block", marginBottom: "1.5rem" }}><Map size={14} style={{ display: "inline", verticalAlign: "text-top", marginRight: "0.4rem" }} /> Your Journey</div>
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: "clamp(2rem, 4vw, 3rem)", fontWeight: 700, color: "#111", letterSpacing: "-0.02em", marginBottom: "3rem" }}>
              How Tomorrow Skills Works
            </h2>
          </div>

          <div className={styles.howSteps}>
            {[
              { n: "01", icon: <ClipboardList size={28} />, title: "Enroll for Free", desc: "Create your account in 60 seconds. No payment needed to browse courses and start free modules." },
              { n: "02", icon: <GraduationCap size={28} />, title: "Learn at Your Pace", desc: "Access video lectures, readings, quizzes, and real-world projects. Study from any device, any time." },
              { n: "03", icon: <ClipboardCheck size={28} />, title: "Submit Assignments", desc: "Complete practical assignments reviewed by AI and expert instructors. Get detailed feedback." },
              { n: "04", icon: <Video size={28} />, title: "Take the Exam", desc: "Pass the proctored level exam with 80%+ to unlock your certificate. Multiple attempts allowed." },
              { n: "05", icon: <Trophy size={28} />, title: "Earn Your Credential", desc: "Receive a blockchain-verified certificate instantly. Share it everywhere in one click." },
              { n: "06", icon: <Rocket size={28} />, title: "Launch Your Career", desc: "Access our employer network, career portal, and alumni community to land your dream role." },
            ].map((step, i) => (
              <div key={i} className={styles.howStep}>
                <div className={styles.howStepNumber}>{step.n}</div>
                <div className={styles.howStepCard}>
                  <div className={styles.howStepIcon}>{step.icon}</div>
                  <h3 className={styles.howStepTitle}>{step.title}</h3>
                  <p className={styles.howStepDesc}>{step.desc}</p>
                </div>
                {i < 5 && <div className={styles.howStepArrow}>&rarr;</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* -- TESTIMONIALS (real course reviews; hidden until reviews exist) -- */}
      {testimonials.length > 0 && (
      <section className={`section ${styles.testimonialsSection}`}>
        <div className="container">
          <div className={`text-center ${styles.sectionHeader}`}>
            <div className="section-tag"><MessageSquare size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.4rem" }} /> Student Stories</div>
            <h2 className={styles.sectionTitle}>
              What Our <span className="text-gradient">Learners Say</span>
            </h2>
          </div>

          <div className="grid-3">
            {testimonials.map((t, i) => (
              <div key={i} className={styles.testimonialCard}>
                <div className={styles.testimonialStars}>{[...Array(Math.max(1, Math.min(5, t.rating)))].map((_, j) => <Star key={j} size={14} fill="var(--accent-gold)" color="var(--accent-gold)" style={{ display: "inline" }} />)}</div>
                <p className={styles.testimonialText}>&ldquo;{t.text}&rdquo;</p>
                <div className={styles.testimonialAuthor}>
                  <div className={styles.testimonialAvatar} style={{ background: `${t.color}30`, color: t.color, border: `2px solid ${t.color}50` }}>
                    <Star size={16} />
                  </div>
                  <div>
                    <div className={styles.testimonialName}>Verified Learner</div>
                    <div className={styles.testimonialRole}>Tomorrow Skills</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* -- ENTERPRISE -- */}
      <section id="enterprise" className={`section ${styles.enterpriseSection}`}>
        <div className="container">
          <div className={`grid-2 ${styles.enterpriseInner}`}>
            <div>
              <div className="section-tag"><Building size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.4rem" }} /> Enterprise Solutions</div>
              <h2 className={styles.sectionTitle}>
                Train Your <span className="text-gradient">Entire Team</span>
              </h2>
              <p className={styles.enterpriseDesc}>
                Give your team access to our full AI and tech curriculum, with progress dashboards
                that are actually useful, custom learning paths, and a dedicated account manager
                who knows your organization&apos;s goals from day one.
              </p>
              <div className={styles.enterpriseFeatures}>
                {[
                  "Unlimited team seats",
                  "Custom branded learning portal",
                  "Real-time progress analytics",
                  "Dedicated success manager",
                  "Custom curriculum development",
                  "API access & LMS integration",
                  "Bulk certification processing",
                  "Priority support & SLA",
                ].map((f, i) => (
                  <div key={i} className={styles.enterpriseFeature}>
                    <span className="text-electric">?</span>
                    <span>{f}</span>
                  </div>
                ))}
              </div>
              <Link href="mailto:support@tomorrowskills.co.za" className="btn-primary btn-lg">
                Request Enterprise Demo &rarr;
              </Link>
            </div>
            <div className={styles.enterprisePartners}>
              <h4 className={styles.enterprisePartnersTitle}>Why teams choose us</h4>
              <div className={styles.enterprisePartnerGrid}>
                {["Verifiable Credentials", "Self-Paced Learning", "Real Assessments", "Progress Tracking", "Mobile-First", "Dedicated Support"].map((p, i) => (
                  <div key={i} className={styles.enterprisePartnerBadge} style={{ background: "var(--brand-navy-dim)", border: "1px solid rgba(27,45,79,0.12)", color: "var(--brand-navy)", fontWeight: 600 }}>{p}</div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* -- CTA -- */}
      <section className={styles.ctaSection}>
        <div className="container">
          <div className={styles.ctaCard}>
            <div className={styles.ctaOrb1}></div>
            <div className={styles.ctaOrb2}></div>
            <div className="section-tag"><GraduationCap size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.4rem" }} /> Start Today</div>
            <h2 className={styles.ctaTitle}>
              Your Future Starts <span className="text-gradient">Right Now</span>
            </h2>
            <p className={styles.ctaSubtitle}>
              Join a real skills platform built for learners who want practical outcomes and verified credentials.
            </p>
                <div className={styles.ctaActions}>
              <Link href="/register" className="btn-gold btn-lg">
                Enroll Free &mdash; Start Now &rarr;
              </Link>
              <Link href="#courses" className="btn-outline btn-lg" style={{ color: "rgba(255,255,255,0.85)", borderColor: "rgba(255,255,255,0.25)" }}>
                Browse All Courses
              </Link>
            </div>
            <p className={styles.ctaNote}>
              <Lock size={14} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.25rem" }} /> Start with free access · real assessments · employer-ready certificates
            </p>
          </div>
        </div>
      </section>

      {/* -- CONTACT -- */}
      <section className={`section ${styles.contactSection}`}>
        <div className="container">
          <div className={`grid-2 ${styles.contactInner}`}>
            <div>
              <div className="section-tag"><MessageSquare size={16} style={{ display: "inline", verticalAlign: "middle", marginRight: "0.4rem" }} /> Contact</div>
              <h2 className={styles.sectionTitle}>
                Reach our team for admissions, support, or enterprise partnerships
              </h2>
              <p className={styles.sectionSubtitle}>
                Need help choosing the right course, verifying credentials, or onboarding a team? Our support and admissions teams are ready to help within one business day.
              </p>
              <div className={styles.contactCards}>
                <div className={styles.contactCard}>
                  <div className={styles.contactCardTitle}>General Inquiries</div>
                  <a href="mailto:info@tomorrowskills.co.za" className={styles.contactCardEmail}>info@tomorrowskills.co.za</a>
                  <p className={styles.contactCardDesc}>Questions about courses, pricing, or enrollment.</p>
                </div>
                <div className={styles.contactCard}>
                  <div className={styles.contactCardTitle}>Support & Access</div>
                  <a href="mailto:support@tomorrowskills.co.za" className={styles.contactCardEmail}>support@tomorrowskills.co.za</a>
                  <p className={styles.contactCardDesc}>Technical access, login help, or course support.</p>
                </div>
                <div className={styles.contactCard}>
                  <div className={styles.contactCardTitle}>Partnerships</div>
                  <a href="mailto:mnqobi@tomorrowskills.co.za" className={styles.contactCardEmail}>mnqobi@tomorrowskills.co.za</a>
                  <p className={styles.contactCardDesc}>Enterprise programs, hiring partnerships, and media inquiries.</p>
                </div>
              </div>
            </div>
            <div className={styles.contactVisual}>
              <div className={styles.contactVisualCard}>
                <h3>Need an answer fast?</h3>
                <p>We typically respond within 24 hours on business days. Use the email below to get started immediately.</p>
                <a href="mailto:info@tomorrowskills.co.za" className="btn-primary btn-lg">Email the Team</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* -- FOOTER -- */}
      <footer className={styles.footer}>
        <div className="container">
          <div className={styles.footerTop}>
            {/* Brand */}
            <div className={styles.footerBrand}>
              <Link href="/" className={styles.footerLogo}>
                <Image src="/logo.jpg" alt="Tomorrow Skills" width={30} height={30} style={{ objectFit: "contain", borderRadius: "7px" }} unoptimized />
                <span>Tomorrow <span>Skills</span></span>
              </Link>
              <p className={styles.footerTagline}>
                Practical learning for real career outcomes. Build skills, pass assessments, and earn credentials employers recognize.
              </p>
              <a href="mailto:info@tomorrowskills.co.za" className={styles.footerEmail}>
                info@tomorrowskills.co.za
              </a>              <p style={{ marginTop: "0.75rem", color: "rgba(255,255,255,0.65)", fontSize: "0.85rem" }}>
                For founder inquiries, email <a href="mailto:mnqobi@tomorrowskills.co.za" style={{ color: "var(--brand-gold)" }}>mnqobi@tomorrowskills.co.za</a>
              </p>
            </div>

            {/* Learn column */}
            <div className={styles.footerCol}>
              <h4 className={styles.footerColTitle}>Learn</h4>
              <ul className={styles.footerColLinks}>
                <li><Link href="/catalog">Browse Courses</Link></li>
                <li><Link href="#certifications">Certifications</Link></li>
                <li><Link href="/afterschool">Afterschool</Link></li>
                <li><Link href="/login">Sign In</Link></li>
                <li><Link href="/register">Enroll Free</Link></li>
              </ul>
            </div>

            {/* Company column */}
            <div className={styles.footerCol}>
              <h4 className={styles.footerColTitle}>Company</h4>
              <ul className={styles.footerColLinks}>
                <li><Link href="#enterprise">Enterprise</Link></li>
                <li><a href="mailto:info@tomorrowskills.co.za">Contact</a></li>
                <li><Link href="/privacy">Privacy Policy</Link></li>
                <li><Link href="/terms">Terms of Service</Link></li>
              </ul>
            </div>
          </div>

          <div className={styles.footerBottom}>
            <p>© {new Date().getFullYear()} Tomorrow Skills. All rights reserved.</p>
            <div className={styles.footerBottomLinks}>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <a href="mailto:info@tomorrowskills.co.za">Contact</a>
            </div>
          </div>
        </div>
      </footer>

    </>
  );
}
