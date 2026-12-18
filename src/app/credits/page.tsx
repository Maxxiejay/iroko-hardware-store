import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Eyebrow } from "@/components/ui";

export const metadata: Metadata = {
  title: "Photo credits",
  description: "Pexels stock photographs used on the Iroko Supply Co. demo storefront.",
};

const PHOTO_GROUPS: Array<{ group: string; photos: Array<{ label: string; id: string }> }> = [
  {
    group: "Hero and departments",
    photos: [
      { label: "Workbench with hand tools (hero)", id: "40264854" },
      { label: "Workshop tool wall", id: "4480461" },
      { label: "Hammers on a workshop wall", id: "5845891" },
      { label: "Valves and pipework", id: "4494653" },
      { label: "Coils of cable on a wall", id: "41253527" },
      { label: "Engineer in safety gear", id: "8486920" },
      { label: "Open paint pails", id: "1887946" },
    ],
  },
  {
    group: "Products",
    photos: [
      { label: "Cordless hammer drill", id: "1660952" },
      { label: "Angle grinder in use", id: "162534" },
      { label: "Top-handle jigsaw in use", id: "20433513" },
      { label: "Bench drill press", id: "5974042" },
      { label: "Claw hammer", id: "4919430" },
      { label: "Combination spanners", id: "5853941" },
      { label: "Tape measure", id: "3143085" },
      { label: "Pliers set", id: "5583099" },
      { label: "Socket and bit set", id: "4480534" },
      { label: "Precision screwdrivers", id: "40193125" },
      { label: "uPVC pipes", id: "29301874" },
      { label: "Gate valve", id: "13726337" },
      { label: "Brass pillar tap", id: "2339722" },
      { label: "Outdoor tap and hose", id: "41253553" },
      { label: "Stripped copper cable", id: "28286039" },
      { label: "Universal wall socket", id: "8101107" },
      { label: "LED bulbs", id: "3946250" },
      { label: "Extension lead", id: "5691500" },
      { label: "Safety helmet", id: "41616513" },
      { label: "Safety goggles", id: "978808" },
      { label: "Work gloves", id: "9754819" },
      { label: "Work boots", id: "30156647" },
      { label: "White emulsion paint", id: "6474197" },
      { label: "Paint brush", id: "6764260" },
      { label: "Paint roller and tray", id: "9222200" },
    ],
  },
];

export default function CreditsPage() {
  return (
    <>
      <div className="border-b border-line bg-paper">
        <div className="mx-auto w-full max-w-[1320px] px-5 pb-9 pt-6 sm:px-8 sm:pb-11 sm:pt-7 lg:px-12">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-muted">
            <Link href="/" className="text-muted no-underline transition-colors hover:text-oxide">
              Home
            </Link>
            <ChevronRight className="size-3.5" aria-hidden="true" />
            <span aria-current="page" className="font-semibold text-ink">
              Photo credits
            </span>
          </nav>
          <Eyebrow className="mt-6 text-oxide">Credits</Eyebrow>
          <h1 className="mt-4 font-display text-[clamp(2.4rem,5vw,4rem)] font-extrabold leading-[0.96] tracking-[-0.04em]">
            Photo credits.
          </h1>
          <p className="mt-4 max-w-[56ch] text-[16px] leading-relaxed text-muted">
            Product and editorial photographs on this demo storefront are stock images from{" "}
            <a
              href="https://www.pexels.com/license/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-ink underline decoration-ink/25 underline-offset-4 hover:text-oxide"
            >
              Pexels
            </a>{" "}
            under the Pexels license. Each link opens the original photo page.
          </p>
        </div>
      </div>

      <section className="bg-cream py-12 sm:py-16">
        <div className="mx-auto grid w-full max-w-[1320px] gap-10 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:px-12">
          {PHOTO_GROUPS.map((group) => (
            <div key={group.group}>
              <h2 className="font-display text-[26px] font-extrabold leading-none tracking-[-0.03em]">
                {group.group}
              </h2>
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {group.photos.map((photo) => (
                  <li key={photo.id} className="flex items-center justify-between gap-4 py-3">
                    <span className="text-[15px] text-ink">{photo.label}</span>
                    <a
                      href={`https://www.pexels.com/photo/${photo.id}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono shrink-0 text-xs font-medium text-muted underline decoration-line underline-offset-4 transition-colors hover:text-oxide"
                    >
                      Pexels #{photo.id}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
