import { JoinLeagueForm } from "@/components/league/join-league-form";

export default function JoinLeaguePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  return (
    <div className="flex flex-col items-center gap-8 pt-8">
      <h1 className="text-3xl font-bold">Join a League</h1>
      <JoinLeagueForm searchParamsPromise={searchParams} />
    </div>
  );
}
