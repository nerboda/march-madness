import { CreateLeagueForm } from "@/components/league/create-league-form";

export default function NewLeaguePage() {
  return (
    <div className="flex flex-col items-center gap-8 pt-8">
      <h1 className="text-3xl font-bold">Create a League</h1>
      <CreateLeagueForm />
    </div>
  );
}
