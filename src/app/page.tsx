import Watchlist from "@/components/Watchlist";

export default function Home() {
  return (
    <main className="mx-auto max-w-screen-sm p-4">
      <Watchlist>
        <h1 className="text-2xl font-semibold">Live Watchlist</h1>
      </Watchlist>
    </main>
  );
}
