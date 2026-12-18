import { Avatar, Check, Container, Heading, Lead, OWNER_COLORS } from "./ui";

const owners = [
  { name: "Ama", share: 50 },
  { name: "Tomas", share: 30 },
  { name: "Lin", share: 20 },
];

function MockCard({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div role="img" aria-label={label} className="rounded-[18px] border border-black/[0.06] bg-white p-4 shadow-[0_18px_40px_-28px_rgba(30,30,90,0.35)]">
      {children}
    </div>
  );
}

function OwnershipMock() {
  return (
    <MockCard label="Three owners with shares of 50, 30 and 20 percent">
      <p className="text-xs font-medium text-black/45">Who owns Maple Court</p>
      <div className="mt-3 flex h-2 overflow-hidden rounded-full" aria-hidden="true">
        {owners.map((o, i) => (
          <span key={o.name} style={{ width: `${o.share}%`, backgroundColor: OWNER_COLORS[i] }} />
        ))}
      </div>
      <ul className="mt-2">
        {owners.map((o, i) => (
          <li key={o.name} className="flex items-center gap-3 border-b border-black/[0.06] py-2.5 last:border-b-0">
            <Avatar name={o.name} color={OWNER_COLORS[i]} size={28} />
            <span className="flex-1 text-sm font-medium">{o.name}</span>
            <span className="text-sm text-black/55">{o.share}%</span>
          </li>
        ))}
      </ul>
    </MockCard>
  );
}

/** A small square of blocks that suggests a payment code. */
const BLOCKS = "1110111 1001001 1010101 0001000 1101011 0100101 1011101".split(" ");

function PaymentMock() {
  return (
    <MockCard label="A rent payment request for 12 coins that is waiting to be paid">
      <div className="flex items-center gap-4">
        <div className="grid grid-cols-7 gap-[3px] rounded-xl bg-[#f5f6f8] p-2.5" aria-hidden="true">
          {BLOCKS.flatMap((row, r) => row.split("").map((c, i) => <span key={`${r}-${i}`} className={`h-[9px] w-[9px] rounded-[2px] ${c === "1" ? "bg-black" : "bg-transparent"}`} />))}
        </div>
        <div>
          <p className="font-display text-[34px] font-medium leading-none tracking-[-0.03em]">12.00</p>
          <p className="mt-1 text-xs text-black/45">Rent due · Unit 2A</p>
        </div>
      </div>
      <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#fff4e0] px-3 py-1.5 text-xs font-medium text-[#8a5a00]">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#f5a524]" aria-hidden="true" />
        Waiting for payment
      </p>
    </MockCard>
  );
}

function PaidMock() {
  const rows = [
    { name: "Ama", amount: "6.00" },
    { name: "Tomas", amount: "3.60" },
    { name: "Lin", amount: "2.40" },
  ];
  return (
    <MockCard label="Three owners paid their shares of 12 coins of rent in 0.4 seconds">
      <ul className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <li key={r.name} className="flex items-center gap-3 rounded-xl bg-[#f5f6f8] px-3 py-2.5">
            <Avatar name={r.name} color={OWNER_COLORS[i]} size={26} />
            <span className="flex-1 text-sm font-medium">{r.name}</span>
            <span className="text-sm font-semibold tabular-nums">+{r.amount}</span>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#34c77b] text-white" aria-hidden="true">
              <Check />
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-black/50">All paid in 0.4 s</p>
    </MockCard>
  );
}

const steps = [
  { title: "Write down who owns what", body: "Add each owner and their share once. It takes a minute.", mock: <OwnershipMock /> },
  { title: "Money comes in", body: "Rent, a sale or a booking. A payment request is made and your tenant or customer pays it.", mock: <PaymentMock /> },
  { title: "Everyone is paid, instantly", body: "The moment it’s paid, every owner gets their share, in about a second.", mock: <PaidMock /> },
];

export default function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-24 py-20 md:py-28">
      <Container>
        <Heading>How Clue works</Heading>
        <Lead className="mt-4 max-w-[520px]">Three steps. After the first one, the rest repeats on its own.</Lead>
        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="flex flex-col rounded-[24px] bg-[#f5f6f8] p-5">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black text-xs font-medium text-white">{i + 1}</span>
              <div className="mt-5">{s.mock}</div>
              <h3 className="mt-6 font-display text-[22px] font-medium tracking-[-0.02em]">{s.title}</h3>
              <p className="mt-1.5 text-[15px] leading-6 text-black/60">{s.body}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
