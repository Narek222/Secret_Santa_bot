import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

function getBotLink(): string | null {
  try {
    return `https://t.me/${env.getTelegramBotUsername()}`;
  } catch {
    return null;
  }
}

const STEPS = [
  {
    icon: "🎅",
    title: "Ստեղծեք խաղը",
    text: "Բացեք բոտը, սեղմեք «Ստեղծել նոր խաղ» և նշեք նվերի բյուջեն ու Ձեր ցանկությունները։",
  },
  {
    icon: "🔗",
    title: "Հրավիրեք ընկերներին",
    text: "Կիսվեք ստացված հղումով։ Յուրաքանչյուր ընկեր բացում է այն, միանում խաղին և գրում իր ցանկությունը։",
  },
  {
    icon: "🎁",
    title: "Բաժանեք զույգերին",
    text: "Երբ բոլորը միանան, սեղմեք «Բաժանել զույգերին»։ Բոտը գաղտնի կուղարկի յուրաքանչյուրին իր զույգի տվյալները։",
  },
];

export default function HomePage() {
  const botLink = getBotLink();

  return (
    <main className="page">
      <section className="hero">
        <span className="hero__badge">🎄 Գաղտնի նվերների փոխանակում Telegram-ում</span>
        <h1 className="hero__title">
          Գաղտնի Ձմեռ պապիկ
          <span>Secret Santa Bot</span>
        </h1>
        <p className="hero__lead">
          Կազմակերպեք գաղտնի նվերների փոխանակում ընկերների կամ գործընկերների հետ մեկ րոպեում։
          Բոտը գաղտնի բաշխում է զույգերին, և ոչ ոք չի իմանում, թե ումից է նվեր ստանում։
        </p>
        <div className="hero__actions">
          {botLink ? (
            <a className="button" href={botLink} rel="noopener noreferrer">
              🎅 Բացել բոտը Telegram-ում
            </a>
          ) : null}
          <a className="button button--ghost" href="#how-it-works">
            Ինչպե՞ս է աշխատում
          </a>
        </div>
      </section>

      <section id="how-it-works" className="steps" aria-label="Ինչպես է աշխատում խաղը">
        {STEPS.map((step) => (
          <article key={step.title} className="card">
            <span className="card__icon" aria-hidden="true">
              {step.icon}
            </span>
            <h2>{step.title}</h2>
            <p>{step.text}</p>
          </article>
        ))}
      </section>

      <footer className="footer">
        <span>🎁 Ուրախ խաղ և տոնական տրամադրություն</span>
        <span>Next.js · Supabase · Telegram Webhooks</span>
      </footer>
    </main>
  );
}
