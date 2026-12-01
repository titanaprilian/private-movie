import { useState } from 'react';
import {
  Monitor,
  Smartphone,
  Tablet,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/modules/navigation';
import { ChunkyCard, ChunkyCardList } from '@/components/ui/chunky-card';
import { cn } from '@/lib/utils';

interface PlatformGuide {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  recommendations: Array<{
    name: string;
    description: string;
    steps?: string[];
    link?: { label: string; url: string };
  }>;
}

const GUIDES: PlatformGuide[] = [
  {
    id: 'desktop',
    title: 'Desktop',
    icon: Monitor,
    description:
      'Setup instructions for Google Chrome, Mozilla Firefox, Microsoft Edge, and Brave Browser.',
    recommendations: [
      {
        name: 'uBlock Origin (Recommended)',
        description:
          'The premier open-source wide-spectrum content blocker. Highly efficient with minimal memory footprint.',
        steps: [
          'Install uBlock Origin from your browser’s extension web store (Chrome Web Store, Firefox Add-ons, or Edge Add-ons).',
          'Once installed, the shield icon will appear in your browser toolbar.',
          'Keep default filter lists active for comprehensive ad and popup blocking.',
        ],
        link: {
          label: 'Visit uBlock Origin project',
          url: 'https://ublockorigin.com/',
        },
      },
      {
        name: 'Brave Browser',
        description:
          'Brave comes with built-in Brave Shields that automatically block trackers and aggressive video popups out-of-the-box.',
        steps: [
          'Download and launch Brave Browser.',
          'Brave Shields are enabled by default (Standard or Aggressive blocking mode).',
        ],
        link: {
          label: 'Download Brave',
          url: 'https://brave.com/',
        },
      },
      {
        name: 'Firefox / Chrome / Edge Setup',
        description:
          'For Google Chrome, Mozilla Firefox, and Microsoft Edge, simply install uBlock Origin from the respective extension store.',
      },
    ],
  },
  {
    id: 'android',
    title: 'Android',
    icon: Smartphone,
    description:
      'Recommendations for Android devices including mobile browsers and system-wide private DNS.',
    recommendations: [
      {
        name: 'Brave Browser for Android',
        description:
          'The simplest approach: built-in Shields block video popups and redirects without installing any extensions.',
        steps: [
          'Install Brave from Google Play Store.',
          'Open the app and browse directly with Shields enabled.',
        ],
      },
      {
        name: 'Firefox for Android + uBlock Origin',
        description:
          'Firefox Mobile supports full desktop-class browser extensions on Android.',
        steps: [
          'Install Firefox from Google Play Store.',
          'Open Firefox Settings -> Add-ons Manager.',
          'Tap the "+" icon next to uBlock Origin to install it.',
        ],
      },
      {
        name: 'AdGuard Private DNS (System-wide)',
        description:
          'Blocks ads and malicious redirect domains at the network level across all browsers and apps without installing third-party software.',
        steps: [
          'Go to Android Settings -> Network & Internet (or Connections) -> More Connection Settings.',
          'Select Private DNS -> Private DNS provider hostname.',
          'Enter dns.adguard-dns.com and tap Save.',
        ],
      },
    ],
  },
  {
    id: 'ios',
    title: 'iOS & iPadOS',
    icon: Tablet,
    description:
      'Recommendations for iPhone and iPad devices using Safari or dedicated privacy browsers.',
    recommendations: [
      {
        name: 'Brave Browser for iOS',
        description:
          'Built-in tracker and popup blocking engine that works effortlessly on iOS.',
        steps: [
          'Install Brave from the Apple App Store.',
          'Browse directly with Shields active.',
        ],
      },
      {
        name: 'Safari Content Blockers (AdGuard / 1Blocker)',
        description:
          'Integrate native content blocking directly into Apple Safari.',
        steps: [
          'Install AdGuard for Safari or 1Blocker from the App Store.',
          'Open iOS Settings -> Safari -> Extensions (or Content Blockers).',
          'Toggle ON all enabled filter lists for your chosen ad blocker.',
        ],
      },
    ],
  },
];

export function AdblockGuideView() {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    desktop: false,
    android: false,
    ios: false,
  });

  const toggleSection = (id: string) => {
    setExpanded((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <PublicNavbar />
      <main className="flex-1 px-4 md:px-8 py-8 pt-24">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header */}
          <ChunkyCard className="p-6">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl border-2 border-b-4 border-[var(--green-dark)] bg-[var(--green)] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink)]">
                Adblock Setup Guide
              </h1>
            </div>
            <p className="text-sm font-semibold text-[var(--muted)] mt-3 leading-relaxed">
              Third-party video mirrors and embed providers often attempt to
              open intrusive popup windows or redirect your browser during
              playback. Setting up an ad blocker eliminates these disruptions
              and provides a clean, continuous streaming experience.
            </p>
          </ChunkyCard>

          {/* Platform Cards */}
          <ChunkyCardList className="gap-4">
            {GUIDES.map((guide) => {
              const isExpanded = !!expanded[guide.id];
              const Icon = guide.icon;

              return (
                <ChunkyCard key={guide.id} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleSection(guide.id)}
                    aria-expanded={isExpanded}
                    className={cn(
                      'w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors hover:bg-[var(--surface-raised)]/60 cursor-pointer',
                      isExpanded && 'border-b-2 border-[var(--border)]'
                    )}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl border-2 border-b-4 border-[var(--border)] bg-[var(--surface-raised)] text-[var(--green)] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="font-display text-base font-extrabold text-[var(--ink)]">
                          {guide.title}
                        </h2>
                        <p className="text-xs font-semibold text-[var(--muted)] mt-0.5">
                          {guide.description}
                        </p>
                      </div>
                    </div>
                    <div className="text-[var(--muted)] p-1 shrink-0">
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="p-4 md:p-5 space-y-4">
                      {guide.recommendations.map((rec) => (
                        <ChunkyCard
                          key={rec.name}
                          className="bg-[var(--surface-raised)] p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-sm font-extrabold text-[var(--ink)] flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-[var(--green)] shrink-0" />
                              <span>{rec.name}</span>
                            </h3>
                            {rec.link && (
                              <a
                                href={rec.link.url}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-flex items-center gap-1 text-xs font-bold text-[var(--blue)] hover:underline shrink-0"
                              >
                                <span>{rec.link.label}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>

                          <p className="text-xs font-semibold text-[var(--muted)] leading-relaxed">
                            {rec.description}
                          </p>

                          {rec.steps && rec.steps.length > 0 && (
                            <div className="pt-3 border-t-2 border-[var(--border)]">
                              <p className="text-[11px] font-sans font-extrabold uppercase text-[var(--muted)] mb-2 tracking-wider">
                                Steps to configure:
                              </p>
                              <ol className="space-y-1.5 pl-4 list-decimal text-xs font-semibold text-[var(--muted)]">
                                {rec.steps.map((step, idx) => (
                                  <li key={idx} className="leading-relaxed">
                                    {step}
                                  </li>
                                ))}
                              </ol>
                            </div>
                          )}
                        </ChunkyCard>
                      ))}
                    </div>
                  )}
                </ChunkyCard>
              );
            })}
          </ChunkyCardList>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
