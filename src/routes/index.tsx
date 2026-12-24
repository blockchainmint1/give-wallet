import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { captureGiveLink } from "@/lib/give/favorites";
import { ArrowRight, CalendarDays, Wallet, HelpCircle } from "lucide-react";
import { installedWalletLaunch } from "@/lib/installed-app-launch";
import { Button } from "@/components/ui/button";
import { BottomNav, BottomNavSpacer } from "@/components/bottom-nav";
import { SiteFooter } from "@/components/site-footer";
import { useWallet } from "@/lib/wallet/wallet-context";
import logo from "@/assets/cryptopop-logo.png";
import community from "@/assets/nectargive-community.jpg";
import shopLocal from "@/assets/nectargive-shop-local.webp.asset.json";
import sharedPurpose from "@/assets/nectargive-fundraiser-team.webp.asset.json";
import gatherings from "@/assets/nectargive-gatherings.webp.asset.json";
import { InstallButton } from "@/components/install-app-prompt";

let installedLaunchChecked = false;

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NectarGIVE — People, purpose, community" },
      {
        name: "description",
        content:
          "Discover local stores, connect with your community, and choose a cause you care about. Your NectarGIVE wallet is always close by.",
      },
      { property: "og:title", content: "NectarGIVE — People, purpose, community" },
      {
        property: "og:description",
        content:
          "Local stores. Shared purpose. A cause you care about. Welcome to the NectarGIVE community.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const { status } = useWallet();
  const navigate = useNavigate();

  // A "support this cause" link (/#churchname) opens the wallet, which asks before anything changes.
  useEffect(() => {
    if (captureGiveLink()) void navigate({ to: "/wallet" });
  }, [navigate]);

  useEffect(() => {
    if (installedLaunchChecked) return;
    installedLaunchChecked = true;
    const navigationEntry = window.performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const standalone = window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const target = installedWalletLaunch(window.location.href, navigationEntry?.name, standalone);
    if (target) void navigate({ to: target, replace: true });
  }, [navigate]);

  const walletLabel = status === "locked" ? "Unlock wallet" : status === "none" ? "Set up wallet" : "Open wallet";
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link to="/" aria-label="NectarGIVE home" className="flex items-center gap-2.5">
          <img src={logo} alt="" width={40} height={40} className="h-10 w-10 object-contain" />
          <span className="font-display text-lg font-bold">Nectar<span className="text-primary">GIVE</span></span>
        </Link>
        <div className="flex items-center gap-2">
          <InstallButton />
          <Button asChild variant="ghost" size="icon" className="hidden sm:inline-flex"><Link to="/help" aria-label="Help" title="Help"><HelpCircle /></Link></Button>
          <Button asChild variant="outline" size="sm"><Link to="/wallet"><Wallet /> My wallet</Link></Button>
        </div>
      </header>

      <main>
        <section className="give-home-hero relative isolate flex items-end overflow-hidden">
          <img src={community} alt="Neighbors sharing fresh food and flowers at a community gathering" width={1600} height={1008} fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover object-[62%_center]" />
          <div className="give-home-shade absolute inset-0 -z-10" />
          <div className="mx-auto w-full max-w-6xl px-5 pb-10 pt-24 sm:px-8 sm:pb-14">
            <p className="mb-3 text-xs font-semibold uppercase text-primary">People. Purpose. Community.</p>
            <h1 className="font-display text-5xl font-bold leading-tight sm:text-7xl">NectarGIVE</h1>
            <p className="mt-4 max-w-lg text-xl leading-snug sm:text-2xl">Everyday spending.<br />A cause you care about.</p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-foreground/85">Local stores, meaningful connections, and a little more generosity in everyday life.</p>
            <Button asChild size="lg" className="mt-6"><Link to="/merchants">Explore local stores <ArrowRight /></Link></Button>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-9 sm:px-8 sm:py-12">
          <p className="text-xs font-semibold uppercase text-primary">Life together</p>
          <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Your community, connected.</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
              <img src={shopLocal.url} alt="A neighborhood bakery owner handing fresh bread to a customer" width={960} height={540} loading="lazy" className="h-36 w-full object-cover object-[center_40%]" />
              <div className="flex flex-1 flex-col p-5"><p className="text-xs font-semibold uppercase text-primary">Shop local</p><h3 className="mt-2 text-2xl font-semibold">Keep it close.</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">Find NectarPay stores and discover the people behind your everyday purchases.</p><Button asChild variant="link" className="mt-4 justify-start px-0"><Link to="/merchants">Explore the directory <ArrowRight /></Link></Button></div>
            </article>
            <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
              <img src={sharedPurpose.url} alt="A youth baseball team raising money at a bake-sale table" width={960} height={540} loading="lazy" className="h-36 w-full object-cover object-[center_40%]" />
              <div className="flex flex-1 flex-col p-5"><p className="text-xs font-semibold uppercase text-neon-lime">Shared purpose</p><h3 className="mt-2 text-2xl font-semibold">Find your cause.</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">Explore churches and nonprofits to support through Give at participating stores.</p><Button asChild variant="link" className="mt-4 justify-start px-0"><Link to="/give">Browse causes <ArrowRight /></Link></Button></div>
            </article>
            <article className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
              <img src={gatherings.url} alt="Neighbors of different generations enjoying a park gathering" width={960} height={540} loading="lazy" className="h-36 w-full object-cover object-[center_40%]" />
              <div className="flex flex-1 flex-col p-5"><p className="text-xs font-semibold uppercase text-primary">Gatherings</p><h3 className="mt-2 text-2xl font-semibold">Come together.</h3><p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">Make room for connection. See what’s coming up in the community.</p><Button asChild variant="link" className="mt-4 justify-start px-0"><Link to="/events"><CalendarDays /> Explore events <ArrowRight /></Link></Button></div>
            </article>
          </div>
        </section>

        <section className="border-y border-border bg-card">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div className="flex items-start gap-4"><Wallet className="mt-1 h-7 w-7 shrink-0 text-primary" /><div><p className="text-xs font-semibold uppercase text-primary">Your wallet, when you need it</p><h2 className="mt-2 text-2xl font-semibold">A little generosity. A stronger community.</h2><p className="mt-2 text-sm text-muted-foreground">Your wallet stays yours. Your keys stay on your device.</p></div></div>
            <Button asChild size="lg" className="shrink-0"><Link to="/wallet">{walletLabel} <ArrowRight /></Link></Button>
          </div>
        </section>
      </main>

      <SiteFooter />

      <BottomNavSpacer />
      <BottomNav />
    </div>
  );
}
