import "./App.css";
import Hero from "./components/Hero.jsx";
import Scanner from "./components/Scanner.jsx";

export default function App() {
  return (
    <div className="snap-y snap-mandatory overflow-y-scroll no-scrollbar h-screen">
      <Hero />
      <Scanner />
      <footer className="snap-start py-10 text-center text-neutral-500">© {new Date().getFullYear()} TAPEL BALI — Teknologi Pengenalan dan Pelestarian Topeng BaliTopengAI</footer>
    </div>
  );
}
