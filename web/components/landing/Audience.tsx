import { BuildingIcon, HomeIcon, KeyIcon, UsersIcon } from "@/components/icons";
import { Container, Heading } from "./ui";

const audiences = [
  { icon: <HomeIcon />, title: "Family-owned property", body: "Rent shared between siblings and relatives" },
  { icon: <KeyIcon />, title: "Friends who bought together", body: "Each owner paid what they’re owed" },
  { icon: <BuildingIcon />, title: "Small landlords with partners", body: "Several owners, one building" },
  { icon: <UsersIcon />, title: "Creator and band collectives", body: "Shared income, shared the same day" },
];

export default function Audience() {
  return (
    <section className="py-12 md:py-16">
      <Container>
        <Heading className="max-w-[680px]">Made for businesses with more than one owner</Heading>
        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {audiences.map((a) => (
            <li key={a.title} className="flex flex-col gap-6 rounded-[22px] border border-black/[0.08] p-5">
              {a.icon}
              <div>
                <p className="font-display text-xl font-medium tracking-[-0.02em]">{a.title}</p>
                <p className="mt-1 text-sm leading-5 text-black/55">{a.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
