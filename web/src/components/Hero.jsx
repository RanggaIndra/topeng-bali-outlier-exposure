import logoUrl from "../assets/logo.png";

export default function Hero() {
  return (
    <section id="hero" className="min-h-screen grid place-items-center snap-start scroll-mt-16">
      <div className="max-w-3xl text-center px-6">
        <div className="mb-6 flex justify-center">
          <img src={logoUrl} alt="TAPEL BALI Logo" className="h-20 md:h-[150px] w-auto object-contain mix-blend-multiply select-none pointer-events-none" draggable={false} />
        </div>

        <h1 className="text-4xl md:text-6xl font-bold leading-tight">
          TAPEL BALI - <span className="text-orange-400">Teknologi Pengenalan dan Pelestarian Topeng Bali</span>
        </h1>
        <p className="mt-6 text-lg text-neutral-400">Unggah atau scan topeng, dan biarkan AI kami mendeteksi apakah termasuk kategori Topeng Bali (in-distribution) atau bukan (out-of-distribution).</p>
        <p className="mt-2 text-sm text-neutral-300">Geser / scroll ke bawah untuk mulai memindai.</p>
      </div>
    </section>
  );
}
