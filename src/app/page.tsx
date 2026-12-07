"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  Globe,
  Linkedin,
  Phone,
  QrCode,
  RotateCw,
  Shield,
  ShieldCheck,
  Star,
  Stethoscope,
  Users,
} from "lucide-react";

import FloatingCapsuleNavbar from "@/components/floating-capsule-navbar";
import CardFlip, { QR_SIZE, buildQrPath } from "@/components/kokonutui/card-flip";
import { useTheme } from "@/components/theme-provider";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, delay: i * 0.06, ease: EXPO },
  }),
};

// Original landing page photos preserved unchanged
const PHOTOS = {
  doctorHero: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&q=80&w=800",
  doctorSarah: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&q=80&w=400",
  doctorMarcus: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&q=80&w=400",
  doctorElena: "https://images.unsplash.com/photo-1594824813637-2354c41461ff?auto=format&fit=crop&q=80&w=400",
  patientFemale: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=120",
  patientMale: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=120",
};

const HERO_AVATARS = [
  PHOTOS.patientFemale,
  PHOTOS.patientMale,
  PHOTOS.doctorSarah,
  PHOTOS.doctorMarcus,
  PHOTOS.doctorElena,
];

const PARTNERS = [
  { name: "CityGeneral", color: "#0D7A64" },
  { name: "ApolloCare", color: "#2563EB" },
  { name: "KMCHubli", color: "#EA580C" },
  { name: "StMarys", color: "#0284C7" },
  { name: "SunriseMed", color: "#DC2626" },
];

const DOTTED_MAP_ROWS: Array<[number, number, number]> = [
  [0, 1, 4], [0, 11, 13], [0, 22, 24],
  [1, 1, 16], [1, 20, 26],
  [2, 2, 18], [2, 19, 27],
  [3, 1, 27],
  [4, 1, 26],
  [5, 2, 25],
  [6, 2, 24],
  [7, 3, 23],
  [8, 4, 21],
  [9, 5, 19],
  [10, 7, 16], [10, 20, 22],
  [11, 9, 13],
];

const MAP_PINS = [
  { top: "24%", left: "14%", src: PHOTOS.doctorMarcus, alt: "Dr. Marcus Vance" },
  { top: "14%", left: "49%", src: PHOTOS.doctorSarah, alt: "Dr. Sarah Jenkins" },
  { top: "30%", left: "73%", src: PHOTOS.doctorElena, alt: "Dr. Elena Rostova" },
  { top: "68%", left: "26%", src: PHOTOS.patientFemale, alt: "Patient Care Node" },
  { top: "62%", left: "80%", src: PHOTOS.patientMale, alt: "Partner Clinic Node" },
];

const TREATMENTS = [
  {
    title: "Cardiology:",
    desc: "Advanced treatment and prevention of the heart.",
  },
  {
    title: "Pathology:",
    desc: "Precise examination for improved understanding.",
  },
  {
    title: "Pulmonology:",
    desc: "Health of the lungs and respiratory system.",
  },
  {
    title: "Neurology:",
    desc: "Expert care for the brain and nerves.",
  },
];

type WorkTabKey = "virtual" | "queue" | "wellness";

const WORK_TABS: Array<{ key: WorkTabKey; label: string }> = [
  { key: "virtual", label: "Virtual Care" },
  { key: "queue", label: "Digital Queue Pass" },
  { key: "wellness", label: "Wellness" },
];

const TESTIMONIALS = [
  {
    quote: "I appreciated the reminder notifications. It kept me organized!",
    name: "Teresa Smith",
    role: "Cardiology OPD",
    avatar: PHOTOS.patientFemale,
  },
  {
    quote: "The platform is user-friendly, making it easy to find the right specialist.",
    name: "Noah Lee",
    role: "General Medicine",
    avatar: PHOTOS.patientMale,
  },
  {
    quote: "Exceptional service from start to finish. Will use again!",
    name: "Rachel Hall",
    role: "Pediatrics Visit",
    avatar: PHOTOS.doctorElena,
  },
  {
    quote: "The ability to book online is a game-changer for my busy schedule.",
    name: "Laura Davis",
    role: "Neurology OPD",
    avatar: PHOTOS.doctorSarah,
  },
];

const SPECIALISTS = [
  {
    name: "Dr. Sarah Jenkins",
    specialty: "Cardiology",
    rating: "4.9",
    reviews: 120,
    image: PHOTOS.doctorSarah,
  },
  {
    name: "Dr. Marcus Vance",
    specialty: "Neurology",
    rating: "4.8",
    reviews: 115,
    image: PHOTOS.doctorMarcus,
  },
  {
    name: "Dr. Elena Rostova",
    specialty: "Pediatrics",
    rating: "4.9",
    reviews: 98,
    image: PHOTOS.doctorElena,
  },
];

const FAQS = [
  {
    q: "How do I join the Primary Care or OPD queue?",
    a: "To join, simply sign in and follow the registration prompts on Book Appointment or Join Live Queue. A guided flow will match you with the right hospital, department, and doctor while issuing an instant digital token.",
  },
  {
    q: "How much does using MediQueue Pro cost?",
    a: "Joining the live OPD queue, checking live waiting room status, and booking appointments online is free for patients. Standard clinic consultation fees apply at the hospital.",
  },
  {
    q: "How does the contactless QR token check-in work?",
    a: "Once confirmed, your digital token includes a scannable QR code. Hold it at the hospital reception kiosk or waiting room display upon arrival for automated check-in.",
  },
  {
    q: "Can I use my existing hospital booking or walk in?",
    a: "Yes. Both scheduled appointments and walk-in virtual queue tokens are unified in the Digital Waiting Room and updated in real time.",
  },
  {
    q: "Can I activate emergency priority if urgent care is needed?",
    a: "Yes. Patients requiring immediate attention can trigger Emergency Care from the Patient Portal or Join Queue page to receive #1 priority intake.",
  },
];

const INSIGHTS = [
  {
    tag: "Patient Flow",
    title: "How Digital Queues Cut Waiting Room Congestion",
    date: "5 min read",
    image: PHOTOS.doctorSarah,
  },
  {
    tag: "Preventive Care",
    title: "Preparing for Your Cardiology Consultation Online",
    date: "4 min read",
    image: PHOTOS.doctorMarcus,
  },
  {
    tag: "Hospital Tech",
    title: "Contactless QR Check-In for Faster OPD Intake",
    date: "3 min read",
    image: PHOTOS.doctorElena,
  },
];

const DEMO_QR = buildQrPath(QR_SIZE, 54321);

function MedicalPassFront() {
  const { isDark } = useTheme();
  return (
    <div className={`flex h-full flex-col justify-between p-5 select-none ${isDark ? "bg-zinc-900 text-white" : "bg-white text-zinc-900"}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded-lg bg-[#0D7A64] flex items-center justify-center text-white text-xs font-bold">
            ✚
          </div>
          <span className={`font-semibold text-[10px] uppercase tracking-wider ${isDark ? "text-zinc-300" : "text-zinc-700"}`}>
            MediQueue Pass
          </span>
        </div>
        <span className="rounded-full bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 font-bold text-[9px] text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
          ● Ready to Scan
        </span>
      </div>

      <div className="my-auto text-center py-2">
        <span className="text-[10px] font-bold text-[#0D7A64] dark:text-emerald-400 uppercase tracking-widest block mb-0.5">
          Your Queue Token
        </span>
        <div className={`text-4xl font-mono font-bold tracking-tight ${isDark ? "text-white" : "text-zinc-900"}`}>
          #A-42
        </div>
        <p className={`text-xs mt-1 ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>
          OPD Counter 3 · Dr. Sarah Jenkins
        </p>
      </div>

      <div className={`grid grid-cols-3 gap-1 text-center py-2 rounded-xl border ${isDark ? "bg-zinc-800/80 border-zinc-700" : "bg-zinc-50 border-zinc-100"}`}>
        <div>
          <span className="text-[9px] text-zinc-400 uppercase tracking-wider block">Est. Wait</span>
          <span className="font-bold text-xs text-[#0D7A64] dark:text-emerald-400">~12 min</span>
        </div>
        <div>
          <span className="text-[9px] text-zinc-400 uppercase tracking-wider block">Ahead</span>
          <span className={`font-bold text-xs ${isDark ? "text-white" : "text-zinc-800"}`}>3 patients</span>
        </div>
        <div>
          <span className="text-[9px] text-zinc-400 uppercase tracking-wider block">Room</span>
          <span className={`font-bold text-xs ${isDark ? "text-white" : "text-zinc-800"}`}>OPD 204</span>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-2 border-t border-dashed border-zinc-200 dark:border-zinc-800">
        <span className="flex items-center gap-1 font-semibold text-[#0D7A64] dark:text-emerald-400">
          <QrCode className="w-3.5 h-3.5" />
          Flip for Kiosk QR →
        </span>
        <span className="font-mono text-zinc-400 text-[10px]">Tap to flip</span>
      </div>
    </div>
  );
}

function MedicalPassBack() {
  return (
    <div className="flex h-full flex-col justify-between p-5 bg-zinc-950 text-white select-none">
      <div className="flex items-center justify-between">
        <span className="font-medium text-[10px] text-zinc-400 uppercase tracking-[0.14em]">
          Check-in QR Code
        </span>
        <span className="font-mono text-xs text-emerald-400 font-semibold">
          #A-42
        </span>
      </div>

      <div className="mx-auto my-auto flex flex-col items-center">
        <div className="rounded-2xl bg-white p-3 shadow-2xl ring-2 ring-white/10">
          <svg
            aria-label="Patient Check-in QR Code"
            className="block h-28 w-28"
            role="img"
            shapeRendering="crispEdges"
            viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`}
          >
            <path d={DEMO_QR} fill="#09090b" />
          </svg>
        </div>
        <p className="mt-2 text-[10px] uppercase font-mono tracking-widest text-zinc-400">
          Hold against kiosk scanner
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-1 text-center py-2 border-t border-zinc-800 text-[10px]">
        <div>
          <dt className="text-zinc-500 uppercase">Token</dt>
          <dd className="font-bold text-zinc-200">A-42</dd>
        </div>
        <div>
          <dt className="text-zinc-500 uppercase">Gate</dt>
          <dd className="font-bold text-zinc-200">OPD 3</dd>
        </div>
        <div>
          <dt className="text-zinc-500 uppercase">Alert</dt>
          <dd className="font-bold text-emerald-400">Active</dd>
        </div>
      </dl>
    </div>
  );
}

export default function HomePage() {
  const { isDark } = useTheme();
  const [activeWorkTab, setActiveWorkTab] = useState<WorkTabKey>("virtual");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [isPassFlipped, setIsPassFlipped] = useState(false);

  return (
    <div
      className={`min-h-screen overflow-x-clip font-sans transition-colors duration-300 relative ${
        isDark ? "bg-[#090D16] text-zinc-100" : "bg-white text-[#111D1A]"
      }`}
    >
      {/* Keep FloatingCapsuleNavbar completely untouched */}
      <FloatingCapsuleNavbar />

      {/* ── 1. Hero Section ───────────────────────────────────────────────── */}
      <section
        id="home"
        className={`relative scroll-mt-24 pt-28 pb-0 px-4 sm:px-6 lg:px-8 border-b ${
          isDark ? "border-zinc-800/80 bg-[#090D16]" : "border-zinc-200/70 bg-white"
        }`}
      >
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-12 gap-8 items-end">
            {/* Left Column */}
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              className="lg:col-span-6 pb-12 lg:pb-16 pt-2"
            >
              {/* Overlapping patient avatars + happiness counter */}
              <div className="flex items-center gap-3 mb-5">
                <div className="flex -space-x-2">
                  {HERO_AVATARS.map((src, idx) => (
                    <img
                      key={idx}
                      src={src}
                      alt="Patient"
                      className={`w-7 h-7 rounded-full object-cover object-top ring-2 ${
                        isDark ? "ring-zinc-900" : "ring-white"
                      }`}
                    />
                  ))}
                </div>
                <p className={`text-[11px] leading-tight max-w-[180px] ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>
                  Over 20k+ cured patients with happiness around the world
                </p>
              </div>

              <h1
                className={`text-4xl sm:text-[3.25rem] font-semibold tracking-tight leading-[1.06] mb-4 ${
                  isDark ? "text-white" : "text-[#0F241F]"
                }`}
              >
                Helping people
                <br />
                access care
                <br />
                <span className="font-serif italic font-normal text-[#0D7A64] dark:text-emerald-400">
                  without barriers
                </span>
              </h1>

              <p
                className={`text-xs sm:text-sm leading-relaxed mb-6 max-w-sm ${
                  isDark ? "text-zinc-400" : "text-zinc-500"
                }`}
              >
                Join MediQueue members to book appointments and join live OPD queues without waiting room bottlenecks.*
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href="/book-appointment"
                  className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-white bg-[#0D7A64] hover:bg-[#0A6250] shadow-xs transition-all hover:scale-[1.02]"
                >
                  Request an appointment
                </Link>
                <Link
                  href="/join-queue"
                  className={`text-xs sm:text-sm font-semibold transition-colors px-1 py-2 ${
                    isDark ? "text-zinc-200 hover:text-emerald-400" : "text-[#0F241F] hover:text-[#0D7A64]"
                  }`}
                >
                  Join live queue
                </Link>
              </div>
            </motion.div>

            {/* Right Column: Concentric Rings + Clinician Portrait + Floating Cards */}
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={1}
              className="lg:col-span-6 relative flex justify-center lg:justify-end"
            >
              <div className="relative w-full max-w-[500px] h-[340px] sm:h-[400px] flex items-end justify-center">
                {/* Decorative Concentric Rings */}
                <div
                  aria-hidden="true"
                  className={`absolute w-[360px] h-[360px] sm:w-[420px] sm:h-[420px] -bottom-16 rounded-full border pointer-events-none ${
                    isDark ? "border-emerald-900/35" : "border-[#EAEFED]"
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`absolute w-[270px] h-[270px] sm:w-[320px] sm:h-[320px] -bottom-8 rounded-full border pointer-events-none ${
                    isDark ? "border-emerald-900/25" : "border-[#F0F4F2]"
                  }`}
                />

                {/* Clinician Image flush at bottom edge */}
                <div className="relative z-10 w-[250px] sm:w-[295px] h-[325px] sm:h-[380px] rounded-t-full overflow-hidden">
                  <img
                    src={PHOTOS.doctorHero}
                    alt="MediQueue Doctor"
                    className="w-full h-full object-cover object-top"
                  />
                </div>

                {/* Floating Testimonial Card (Right) */}
                <div
                  className={`hidden sm:block absolute right-0 top-10 z-20 w-[195px] rounded-xl p-3.5 shadow-[0_14px_38px_rgba(15,36,31,0.09)] border ${
                    isDark
                      ? "bg-zinc-900/95 border-zinc-800 text-zinc-100"
                      : "bg-white/95 border-zinc-100 text-zinc-800"
                  } backdrop-blur-md`}
                >
                  <div className="flex gap-0.5 mb-2">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className={`text-[10px] leading-relaxed mb-2.5 ${isDark ? "text-zinc-300" : "text-zinc-600"}`}>
                    This service has been invaluable to our family, helping with everything from my children&apos;s colds to my own checkups.
                  </p>
                  <div className="flex items-center gap-2">
                    <img
                      src={PHOTOS.patientMale}
                      alt="Michael Thompson"
                      className="w-5 h-5 rounded-full object-cover object-top"
                    />
                    <span className="text-[10px] font-semibold">Michael Thompson</span>
                  </div>
                </div>

                {/* Floating Quality Badge (Bottom Left) */}
                <div
                  className={`absolute left-0 sm:left-4 bottom-8 z-20 rounded-xl px-3.5 py-2.5 shadow-[0_14px_38px_rgba(15,36,31,0.09)] border flex items-center gap-2.5 ${
                    isDark
                      ? "bg-zinc-900/95 border-zinc-800 text-white"
                      : "bg-white/95 border-zinc-100 text-zinc-900"
                  } backdrop-blur-md`}
                >
                  <div className="w-8 h-8 rounded-lg bg-[#EBF7F5] dark:bg-emerald-950 flex items-center justify-center text-[#0D7A64] dark:text-emerald-400 shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[9px] font-medium text-zinc-400 block leading-tight">
                      Quality care assured
                    </span>
                    <span className="text-[11px] font-bold leading-tight">More Than 20K Patients treated!</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── 2. Healthcare Partners Strip ──────────────────────────────────── */}
      <section
        className={`py-7 px-4 sm:px-6 lg:px-8 ${
          isDark ? "bg-[#090D16]" : "bg-white"
        }`}
      >
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-5">
          <p className={`text-[11px] leading-tight shrink-0 ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>
            Our 34+ healthcare
            <br className="hidden md:inline" /> partners and clients:
          </p>
          <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-9">
            {PARTNERS.map((partner) => (
              <div
                key={partner.name}
                className={`flex items-center gap-1.5 text-xs font-extrabold tracking-tight ${
                  isDark ? "text-zinc-300" : "text-zinc-700"
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full text-white flex items-center justify-center text-[9px] font-bold"
                  style={{ backgroundColor: partner.color }}
                >
                  ✚
                </span>
                <span>{partner.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 3. Dotted Network Map & Physician Guidance (#about) ───────────── */}
      <section id="about" className="scroll-mt-24 py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Left: Dotted Map with Pinned Avatars */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="lg:col-span-6"
          >
            <div className="relative flex items-center justify-center py-4">
              {/* Soft tilted mint blob backdrop */}
              <div
                aria-hidden="true"
                className={`absolute w-[88%] h-[82%] rounded-[3rem] -rotate-2 ${
                  isDark ? "bg-emerald-950/25 border border-emerald-900/30" : "bg-[#E9F8F5]"
                }`}
              />

              {/* Dotted Map Grid */}
              <div className="relative z-10 w-full max-w-[430px] px-4 py-6">
                <svg viewBox="0 0 280 120" className="w-full h-auto" aria-hidden="true">
                  {DOTTED_MAP_ROWS.map(([row, start, end]) =>
                    Array.from({ length: end - start + 1 }, (_, idx) => {
                      const col = start + idx;
                      const isHighlight = (row + col) % 6 === 0;
                      return (
                        <circle
                          key={`${row}-${col}`}
                          cx={col * 10 + 5}
                          cy={row * 10 + 5}
                          r={isHighlight ? 2.2 : 1.5}
                          fill={
                            isHighlight
                              ? "#0D7A64"
                              : isDark
                              ? "rgba(52, 211, 153, 0.45)"
                              : "rgba(13, 122, 100, 0.35)"
                          }
                        />
                      );
                    }),
                  )}
                </svg>

                {/* Floating Doctor Avatar Pins */}
                {MAP_PINS.map((pin) => (
                  <div
                    key={pin.alt}
                    style={{ top: pin.top, left: pin.left }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden shadow-md ring-2 ${
                      isDark ? "ring-zinc-900" : "ring-white"
                    }`}
                  >
                    <img src={pin.src} alt={pin.alt} className="w-full h-full object-cover object-top" />
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Right: Guidance Copy */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            custom={1}
            viewport={{ once: true }}
            className="lg:col-span-6"
          >
            <h2
              className={`text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] mb-4 ${
                isDark ? "text-white" : "text-[#0F241F]"
              }`}
            >
              Additional guidance
              <br />
              on{" "}
              <span className="text-[#0D7A64] dark:text-emerald-400">
                selecting the
                <br />
                best physician
              </span>
            </h2>
            <p className={`text-xs sm:text-sm leading-relaxed mb-6 max-w-md ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>
              MediQueue collects and analyzes verified healthcare data from partner providers, helping patients find doctors who deliver accurate diagnoses, transparent wait times, and excellent care.
            </p>
            <a
              href="#how-it-works"
              className={`inline-flex items-center px-5 py-2 rounded-full border text-xs font-semibold transition-colors ${
                isDark
                  ? "border-zinc-700 text-zinc-200 hover:bg-zinc-800"
                  : "border-zinc-300 text-zinc-700 hover:border-[#0D7A64] hover:text-[#0D7A64]"
              }`}
            >
              See how it works
            </a>
          </motion.div>
        </div>
      </section>

      {/* ── 4. What We Offer (#services) ──────────────────────────────────── */}
      <section id="services" className="scroll-mt-24 py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Copy */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="lg:col-span-5"
          >
            <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 block mb-2">
              What We Offer
            </span>
            <h2
              className={`text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] mb-3 ${
                isDark ? "text-white" : "text-[#0F241F]"
              }`}
            >
              Professional
              <br />
              treatment{" "}
              <span className="text-[#0D7A64] dark:text-emerald-400">
                tailored
              </span>
              <br />
              to your needs
            </h2>
            <p className={`text-xs mb-6 ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>
              All-inclusive medical care tailored to you.
            </p>
            <Link
              href="/book-appointment"
              className={`inline-flex items-center px-5 py-2 rounded-full border text-xs font-semibold transition-colors ${
                isDark
                  ? "border-zinc-700 text-zinc-200 hover:bg-zinc-800"
                  : "border-zinc-300 text-zinc-700 hover:border-[#0D7A64] hover:text-[#0D7A64]"
              }`}
            >
              Request an appointment
            </Link>
          </motion.div>

          {/* Right 2x2 Mint Cards Backdrop */}
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            custom={1}
            viewport={{ once: true }}
            className="lg:col-span-7"
          >
            <div className="relative py-4">
              <div
                aria-hidden="true"
                className={`absolute inset-0 rotate-2 rounded-[3rem] ${
                  isDark ? "bg-emerald-950/25 border border-emerald-900/30" : "bg-[#E9F8F5]"
                }`}
              />
              <div className="relative z-10 p-6 sm:p-10 grid sm:grid-cols-2 gap-x-10 gap-y-7">
                {TREATMENTS.map((item) => (
                  <div key={item.title}>
                    <div className="w-6 h-6 rounded-full bg-[#0D7A64] text-white flex items-center justify-center mb-2.5 shadow-xs">
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </div>
                    <h3 className={`text-base font-bold mb-1 ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                      {item.title}
                    </h3>
                    <p className={`text-xs leading-relaxed ${isDark ? "text-zinc-400" : "text-zinc-600"}`}>
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── 5. How MediQueue Works For (Tabs + Alternating Split Rows) ────── */}
      <section
        id="how-it-works"
        className="scroll-mt-24 py-16 sm:py-20 px-4 sm:px-6 lg:px-8"
      >
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2
              className={`text-2xl sm:text-3xl font-semibold tracking-tight mb-6 ${
                isDark ? "text-white" : "text-[#0F241F]"
              }`}
            >
              How MediQueue works for:
            </h2>

            {/* Centered Tab Bar matching screenshot */}
            <div
              className={`inline-flex flex-wrap justify-center gap-6 sm:gap-10 border-b ${
                isDark ? "border-zinc-800" : "border-zinc-200"
              }`}
            >
              {WORK_TABS.map((tab) => {
                const active = activeWorkTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveWorkTab(tab.key)}
                    className={`pb-2.5 text-xs font-semibold transition-all cursor-pointer border-b-2 -mb-px ${
                      active
                        ? "border-[#0D7A64] text-[#0D7A64] dark:border-emerald-400 dark:text-emerald-400"
                        : isDark
                        ? "border-transparent text-zinc-400 hover:text-zinc-200"
                        : "border-transparent text-zinc-500 hover:text-zinc-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {activeWorkTab === "queue" ? (
            <div className="grid lg:grid-cols-12 gap-10 items-center mt-10">
              <div className="lg:col-span-6 flex flex-col items-center">
                <CardFlip
                  flipped={isPassFlipped}
                  onFlippedChange={setIsPassFlipped}
                  front={<MedicalPassFront />}
                  back={<MedicalPassBack />}
                  label="Digital Queue Pass with QR Check-In"
                  className="w-[260px] sm:w-[290px] aspect-[7/10]"
                  faceClassName="rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden"
                />
                <button
                  type="button"
                  onClick={() => setIsPassFlipped(!isPassFlipped)}
                  className={`mt-4 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                    isDark ? "text-emerald-400" : "text-[#0D7A64]"
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Tap card or click to flip QR pass
                </button>
              </div>
              <div className="lg:col-span-6 space-y-4">
                <span className="text-[11px] font-semibold text-[#0D7A64] dark:text-emerald-400 block">
                  Contactless Digital Pass
                </span>
                <h3 className={`text-2xl sm:text-3xl font-semibold leading-tight ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                  Skip reception lines with instant QR tokens
                </h3>
                <ul className="space-y-2.5">
                  {[
                    "Live queue position and waiting time updates",
                    "Scan directly at kiosk terminals on arrival",
                    "Track or cancel status from Digital Waiting Room",
                  ].map((pt) => (
                    <li key={pt} className="flex items-start gap-2 text-xs sm:text-sm">
                      <span className="w-4 h-4 rounded-full bg-[#0D7A64] text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                      <span className={isDark ? "text-zinc-300" : "text-zinc-600"}>{pt}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/join-queue"
                  className={`inline-flex items-center px-4 py-2 rounded-full border text-xs font-semibold transition-colors ${
                    isDark
                      ? "border-zinc-700 text-zinc-200 hover:bg-zinc-800"
                      : "border-zinc-300 text-zinc-700 hover:border-[#0D7A64] hover:text-[#0D7A64]"
                  }`}
                >
                  Join Live Queue
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-20 mt-10">
              {/* Row 1: Image Left (tilted soft backdrop), Copy Right */}
              <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                <div className="lg:col-span-6 flex justify-center">
                  <div className="relative w-full max-w-[300px]">
                    <div
                      aria-hidden="true"
                      className={`absolute inset-0 -rotate-6 rounded-3xl ${
                        isDark ? "bg-emerald-950/30" : "bg-[#EFF5F3]"
                      }`}
                    />
                    <img
                      src={PHOTOS.doctorElena}
                      alt="Care specialist"
                      className="relative z-10 w-full aspect-square object-cover object-top rounded-2xl shadow-md"
                    />
                  </div>
                </div>
                <div className="lg:col-span-6 space-y-4">
                  <span className="text-[11px] font-semibold text-[#0D7A64] dark:text-emerald-400 block">
                    Health &amp; Queue Protection
                  </span>
                  <h3 className={`text-2xl sm:text-3xl font-semibold leading-tight ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                    Protection that
                    <br />
                    puts you first
                  </h3>
                  <ul className="space-y-2">
                    {[
                      "Comprehensive coverage — fully tracked",
                      "Safeguard your visit with the right plan",
                      "Seamless check-in — fewer waiting headaches",
                    ].map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-xs">
                        <span className="w-4 h-4 rounded-full bg-[#0D7A64] text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                        <span className={isDark ? "text-zinc-300" : "text-zinc-600"}>{pt}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/digital-waiting-room"
                    className={`inline-flex items-center px-4 py-1.5 rounded-full border text-[11px] font-semibold transition-colors ${
                      isDark
                        ? "border-zinc-700 text-zinc-200 hover:bg-zinc-800"
                        : "border-zinc-300 text-zinc-700 hover:border-[#0D7A64] hover:text-[#0D7A64]"
                    }`}
                  >
                    Open Waiting Room
                  </Link>
                </div>
              </div>

              {/* Row 2: Copy Left, Image Right (tilted soft backdrop) */}
              <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                <div className="lg:col-span-6 space-y-4 order-2 lg:order-1 lg:pl-8">
                  <span className="text-[11px] font-semibold text-[#0D7A64] dark:text-emerald-400 block">
                    Wellness + Prevention
                  </span>
                  <h3 className={`text-2xl sm:text-3xl font-semibold leading-tight ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                    Your well-being,
                    <br />
                    reimagined
                  </h3>
                  <ul className="space-y-2">
                    {[
                      "Mind-body sessions led by specialists",
                      "Preventive & routine support at your fingertips",
                      "Balance, heal, and thrive — every day",
                    ].map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-xs">
                        <span className="w-4 h-4 rounded-full bg-[#0D7A64] text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                        <span className={isDark ? "text-zinc-300" : "text-zinc-600"}>{pt}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/book-appointment"
                    className={`inline-flex items-center px-4 py-1.5 rounded-full border text-[11px] font-semibold transition-colors ${
                      isDark
                        ? "border-zinc-700 text-zinc-200 hover:bg-zinc-800"
                        : "border-zinc-300 text-zinc-700 hover:border-[#0D7A64] hover:text-[#0D7A64]"
                    }`}
                  >
                    Book an Appointment
                  </Link>
                </div>

                <div className="lg:col-span-6 flex justify-center order-1 lg:order-2">
                  <div className="relative w-full max-w-[300px]">
                    <div
                      aria-hidden="true"
                      className={`absolute inset-0 rotate-6 rounded-3xl ${
                        isDark ? "bg-emerald-950/30" : "bg-[#EFF5F3]"
                      }`}
                    />
                    <img
                      src={PHOTOS.doctorMarcus}
                      alt="Wellness specialist"
                      className="relative z-10 w-full aspect-square object-cover object-top rounded-2xl shadow-md"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── 6. Trusted by Members Across the Country (#reviews) ───────────── */}
      <section
        id="reviews"
        className={`scroll-mt-24 py-16 sm:py-20 px-4 sm:px-6 lg:px-8 ${
          isDark ? "bg-[#0C121E]" : "bg-[#F7FAF9]"
        }`}
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <span className="text-[11px] font-semibold text-[#0D7A64] dark:text-emerald-400 block mb-1.5">
              Real stories, real care, real impact.
            </span>
            <h2 className={`text-2xl sm:text-3xl font-semibold tracking-tight ${isDark ? "text-white" : "text-[#0F241F]"}`}>
              Trusted by members
              <br />
              across the country
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TESTIMONIALS.map((review, i) => (
              <motion.div
                key={review.name}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                custom={i}
                viewport={{ once: true }}
                className={`rounded-xl p-5 border flex flex-col justify-between shadow-2xs ${
                  isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E5EEEC]"
                }`}
              >
                <div>
                  <div className="flex gap-0.5 mb-2.5">
                    {[...Array(5)].map((_, s) => (
                      <Star key={s} className="w-3 h-3 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className={`text-xs leading-relaxed mb-5 ${isDark ? "text-zinc-300" : "text-zinc-600"}`}>
                    &ldquo;{review.quote}&rdquo;
                  </p>
                </div>
                <div className="flex items-center gap-2.5 pt-2.5 border-t border-zinc-100 dark:border-zinc-800">
                  <img
                    src={review.avatar}
                    alt={review.name}
                    className="w-7 h-7 rounded-full object-cover object-top"
                  />
                  <div>
                    <p className="text-[11px] font-bold">{review.name}</p>
                    <p className="text-[10px] text-zinc-400">{review.role}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 7. Meet Our Specialist (#doctors) ─────────────────────────────── */}
      <section id="doctors" className="scroll-mt-24 py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <span className="text-[11px] font-semibold text-[#0D7A64] dark:text-emerald-400 block mb-1.5">
              Trusted experts. Compassionate care.
            </span>
            <h2 className={`text-2xl sm:text-3xl font-semibold tracking-tight ${isDark ? "text-white" : "text-[#0F241F]"}`}>
              Meet our specialist
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {SPECIALISTS.map((doc, i) => (
              <motion.div
                key={doc.name}
                variants={fadeUp}
                initial="hidden"
                whileInView="visible"
                custom={i}
                viewport={{ once: true }}
                className="group"
              >
                <div className={`rounded-2xl overflow-hidden mb-3.5 aspect-[4/4.3] ${isDark ? "bg-zinc-900" : "bg-[#EEF3F2]"}`}>
                  <img
                    src={doc.image}
                    alt={doc.name}
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex gap-0.5 mb-1.5">
                  {[...Array(5)].map((_, s) => (
                    <Star key={s} className="w-3 h-3 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <h3 className={`text-base font-bold ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                  {doc.name}
                </h3>
                <p className={`text-[11px] mt-0.5 ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>
                  Specialty: {doc.specialty}
                </p>
                <p className={`text-[11px] mb-2.5 ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>
                  Rating: {doc.rating} ({doc.reviews} reviews)
                </p>
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1.5 text-zinc-500">
                    <span className="p-1 rounded bg-zinc-100 dark:bg-zinc-800">
                      <Globe className="w-3 h-3" />
                    </span>
                    <span className="p-1 rounded bg-zinc-100 dark:bg-zinc-800">
                      <Linkedin className="w-3 h-3" />
                    </span>
                  </div>
                  <Link
                    href="/book-appointment"
                    className="text-[11px] font-semibold text-[#0D7A64] dark:text-emerald-400 hover:underline"
                  >
                    Book →
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 8. Frequently Asked Questions ─────────────────────────────────── */}
      <section
        className={`py-16 sm:py-20 px-4 sm:px-6 lg:px-8 border-t ${
          isDark ? "bg-[#0C121E] border-zinc-800/80" : "bg-[#F7FAF9] border-[#E7EFED]"
        }`}
      >
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-9">
            <h2 className={`text-2xl sm:text-3xl font-semibold tracking-tight mb-1.5 ${isDark ? "text-white" : "text-[#0F241F]"}`}>
              Frequently asked questions
            </h2>
            <p className={`text-xs ${isDark ? "text-zinc-400" : "text-zinc-500"}`}>
              Answers to your most common questions about our platform.
            </p>
          </div>

          <div
            className={`rounded-xl border divide-y overflow-hidden shadow-2xs ${
              isDark
                ? "bg-zinc-900 border-zinc-800 divide-zinc-800"
                : "bg-white border-[#E4ECEA] divide-[#EDF3F1]"
            }`}
          >
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 px-5 py-3.5 text-left cursor-pointer"
                  >
                    <span className={`text-xs sm:text-sm font-semibold ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-[#0D7A64]" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className={`px-5 pb-4 text-xs leading-relaxed ${isDark ? "text-zinc-400" : "text-zinc-600"}`}>
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 9. Latest Insights ────────────────────────────────────────────── */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between gap-4 mb-8">
            <h2 className={`text-2xl sm:text-3xl font-semibold tracking-tight ${isDark ? "text-white" : "text-[#0F241F]"}`}>
              Latest Insights
            </h2>
            <Link
              href="/digital-waiting-room"
              className={`inline-flex items-center px-4 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                isDark
                  ? "border-zinc-700 text-zinc-200 hover:bg-zinc-800"
                  : "border-zinc-300 text-zinc-700 hover:border-[#0D7A64] hover:text-[#0D7A64]"
              }`}
            >
              Check out more
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {INSIGHTS.map((post) => (
              <Link
                key={post.title}
                href="/book-appointment"
                className={`group rounded-2xl border overflow-hidden transition-all hover:shadow-md ${
                  isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E5EEEC]"
                }`}
              >
                <div className="aspect-[16/10] overflow-hidden bg-zinc-100 dark:bg-zinc-800">
                  <img
                    src={post.image}
                    alt={post.title}
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between text-[10px] mb-1.5">
                    <span className="font-semibold text-[#0D7A64] dark:text-emerald-400">{post.tag}</span>
                    <span className="text-zinc-400">{post.date}</span>
                  </div>
                  <h3 className={`text-xs sm:text-sm font-bold leading-snug ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                    {post.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── 10. Footer (#contact) ─────────────────────────────────────────── */}
      <footer
        id="contact"
        className={`scroll-mt-24 py-14 px-4 sm:px-6 lg:px-8 border-t text-xs ${
          isDark
            ? "bg-[#090D16] border-zinc-800 text-zinc-400"
            : "bg-[#F7FAF9] border-[#E5EEEC] text-zinc-600"
        }`}
      >
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <span className="w-6 h-6 rounded-md bg-[#0D7A64] text-white flex items-center justify-center text-xs font-bold">
                  ✚
                </span>
                <span className={`font-bold text-sm ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                  MediQueue Pro
                </span>
              </div>
              <p className="leading-relaxed flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#0D7A64]" />
                +1 (555) 277-4580
              </p>
              <p className="leading-relaxed mt-1">support@mediqueue.org</p>
            </div>

            <div>
              <h4 className={`font-bold mb-2.5 uppercase tracking-wider text-[11px] ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                Patient Portal
              </h4>
              <div className="space-y-1.5 flex flex-col">
                <Link href="/book-appointment" className="hover:text-[#0D7A64]">Book Appointment</Link>
                <Link href="/join-queue" className="hover:text-[#0D7A64]">Join Live Queue</Link>
                <Link href="/digital-waiting-room" className="hover:text-[#0D7A64]">Digital Waiting Room</Link>
                <Link href="/emergency" className="text-red-600 dark:text-red-400 font-semibold hover:underline">Emergency Care</Link>
              </div>
            </div>

            <div>
              <h4 className={`font-bold mb-2.5 uppercase tracking-wider text-[11px] ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                Clinic Hours
              </h4>
              <p className="leading-relaxed">Mon – Fri: 8:30 AM – 8:00 PM</p>
              <p className="leading-relaxed">Sat: 9:00 AM – 2:00 PM</p>
              <p className="leading-relaxed mt-1 text-[#0D7A64] dark:text-emerald-400 font-semibold flex items-center gap-1">
                <Stethoscope className="w-3.5 h-3.5" />
                24/7 Emergency Intake
              </p>
            </div>

            <div>
              <h4 className={`font-bold mb-2.5 uppercase tracking-wider text-[11px] ${isDark ? "text-white" : "text-[#0F241F]"}`}>
                Navigation
              </h4>
              <div className="grid grid-cols-2 gap-1.5">
                <a href="#home" className="hover:text-[#0D7A64]">Home</a>
                <a href="#services" className="hover:text-[#0D7A64]">Services</a>
                <a href="#about" className="hover:text-[#0D7A64]">About</a>
                <a href="#doctors" className="hover:text-[#0D7A64]">Doctors</a>
                <a href="#reviews" className="hover:text-[#0D7A64]">Reviews</a>
                <Link href="/dashboard" className="hover:text-[#0D7A64]">Dashboard</Link>
              </div>
            </div>
          </div>

          <div
            className={`pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-4 ${
              isDark ? "border-zinc-800" : "border-[#E0ECE7]"
            }`}
          >
            <p>© 2026 MediQueue Pro. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 text-[#0D7A64] dark:text-emerald-400 font-medium">
                <Users className="w-3.5 h-3.5" />
                34+ Partner Clinics
              </span>
              <span className="flex items-center gap-1.5 text-[#0D7A64] dark:text-emerald-400 font-medium">
                <Shield className="w-3.5 h-3.5" />
                HIPAA Compliant &amp; Secure
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
