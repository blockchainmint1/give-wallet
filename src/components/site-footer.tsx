import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { subscribeToHonestMoney } from "@/lib/hme-subscribe.functions";
import { subscribeInput } from "@/lib/hme-subscribe";
import { CONNECTION_MESSAGE, subscribeNote } from "@/lib/hme-subscribe-messages";

/**
 * The shared site footer: Honest Money Ecosystem credit, the ecosystem coins
 * and tools we build on, the mailing-list sign-up, and the legal pages.
 * Every public page renders this once, above the bottom navigation.
 */
export function SiteFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`border-t border-border/60 bg-background ${className}`}>
      <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">
        <div className="grid gap-8 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <p className="font-display text-xl uppercase tracking-wide">NectarGIVE</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Pay local stores, support a cause with every purchase, and earn POP for showing up.
              Your keys stay on your device. Part of the{" "}
              <Ext href="https://honest.money">Honest Money Ecosystem</Ext>.
            </p>
            <MailingListForm />
          </div>

          <FooterColumn title="Ecosystem coins">
            <Ext href="https://texitcoin.org">TEXITcoin · TXC</Ext>
            <Ext href="https://iskandercoin.com">Iskander · ISK</Ext>
            <Ext href="https://zerochill.com">Zero Chill · ZCU</Ext>
            <Ext href="https://tsd.honest.money">Texas Stable Dollar · TSD</Ext>
          </FooterColumn>

          <FooterColumn title="Family of tools">
            <Ext href="https://honest.money">honest.money</Ext>
            <Ext href="https://nectar-pay.com">NectarPay</Ext>
            <Ext href="https://seeds.honest.money">Seeds P2P</Ext>
            <Ext href="https://minetxc.com">mineTXC</Ext>
            <Ext href="https://cryptopop.org">CryptoPOP</Ext>
            <Link to="/help" className="hover:text-foreground">Help &amp; how-to</Link>
          </FooterColumn>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 pt-4 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          <Ext href="https://honest.money">Part of the honest.money ecosystem</Ext>
          <Link to="/terms" className="hover:text-foreground">Terms</Link>
          <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
          <Link to="/manifesto" className="hover:text-foreground">Manifesto</Link>
          <span className="ml-auto normal-case tracking-normal">© {new Date().getFullYear()} NectarPay LLC</span>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <nav aria-label={title} className="text-sm">
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{title}</p>
      <div className="mt-3 flex flex-col gap-2 text-muted-foreground">{children}</div>
    </nav>
  );
}

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-foreground hover:underline">
      {children}
    </a>
  );
}


/** Opt-in only: the member types an address and taps Subscribe; nothing is sent otherwise. */
function MailingListForm() {
  const subscribe = useServerFn(subscribeToHonestMoney);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    // Same schema the server enforces, run here first: a known input problem
    // (for example "a@b", which the browser's own check lets through) gets
    // input guidance and never looks like a connection failure.
    const checked = subscribeInput.safeParse({ email });
    if (!checked.success) {
      setNote(subscribeNote({ ok: false, reason: "invalid_email" }));
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      const res = await subscribe({ data: checked.data });
      if (res.ok) setEmail("");
      setNote(subscribeNote(res));
    } catch {
      // The input already passed the shared schema, so a call with no
      // structured result means the wallet could not be reached. The address
      // stays in the field and the button re-enables for another attempt.
      setNote({ tone: "error", text: CONNECTION_MESSAGE });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-4" aria-label="Honest Money mailing list">
      <label htmlFor="footer-subscribe-email" className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        Stay in the loop
      </label>
      <div className="mt-2 flex max-w-sm gap-2">
        <Input
          id="footer-subscribe-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          maxLength={254}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-10"
        />
        <Button type="submit" disabled={busy || !email} className="h-10 shrink-0">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Subscribe"}
        </Button>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        Ecosystem news and what we're building next. When you tap Subscribe we send Honest Money your
        email address, the wallet site you signed up from, and the Honest Money and TEXITcoin newsletter
        topics. Unsubscribe any time. See our <Link to="/privacy" className="underline">privacy policy</Link>.
      </p>
      {note ? (
        <p role="status" className={`mt-2 text-xs ${note.tone === "ok" ? "text-primary" : "text-destructive"}`}>{note.text}</p>
      ) : null}
    </form>
  );
}
